package com.app.android.perfiles

import com.app.android.data.TokenProvider
import com.app.android.data.dataSource.dataSourcesPerfiles.UsuarioAPIservice
import com.app.android.data.dtos.dtosPerfiles.CodigoCorreoRequest
import com.app.android.data.dtos.dtosPerfiles.CodigosPostalesResponseDTO
import com.app.android.data.dtos.dtosPerfiles.EliminarCuentaDTO
import com.app.android.data.dtos.dtosPerfiles.EliminarCuentaResponseDTO
import com.app.android.data.dtos.dtosPerfiles.LoginRequestDTO
import com.app.android.data.dtos.dtosPerfiles.RegisterRequestDTO
import com.app.android.data.repoImp.repoImpPerfiles.UsuarioRepositoryImpl
import com.app.android.domain.entities.entitiesPerfiles.ErrorApi
import com.app.android.domain.entities.entitiesPerfiles.Perfil
import com.app.android.domain.entities.entitiesPerfiles.Sesion
import com.app.android.domain.entities.entitiesPerfiles.Usuario
import com.app.android.domain.repoInterface.repoIntPerfiles.DispositivoRepositoryInt
import com.app.android.domain.repoInterface.repoIntPerfiles.PerfilesRepositoryInt
import com.app.android.domain.useCases.useCasesPerfiles.CerrarSesionUseCase
import com.app.android.domain.useCases.useCasesPerfiles.EliminarCuentaUseCase
import com.app.android.domain.useCases.useCasesPerfiles.ObtenerPerfilUseCase
import com.app.android.domain.useCases.useCasesPerfiles.RestaurarSesionUseCase
import com.app.android.presentation.viewmodel.viewModelPerfiles.SesionViewModel
import com.google.gson.Gson
import com.google.gson.JsonSyntaxException
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.HTTP

// Testcases generados con IA, surgen a partir de la lógica de la HU69
@OptIn(ExperimentalCoroutinesApi::class)
class DeleteAccTest {
    // Los dobles viven en memoria y las respuestas HTTP están simuladas.
    // Las pruebas ejercitan el borrado nativo sin usar una cuenta real.
    private val dispatcher = StandardTestDispatcher()

    @Before
    fun prepararDispatcher() {
        // El ViewModel usa el hilo principal. En un test de JVM controlamos cuándo avanza.
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun restaurarDispatcher() {
        Dispatchers.resetMain()
    }

    @Test
    fun `solo acepta ok verdadero y envia la confirmacion`() = runBlocking {
        // Rango completo de un booleano nullable: true, false y null. Un campo ausente
        // también llega como null al DTO, por eso probamos ambas formas de JSON.
        val casos = listOf(
            """{"ok":true}""" to true,
            """{"ok":false}""" to false,
            """{"ok":null}""" to false,
            "{}" to false,
        )

        for ((json, debeTenerExito) in casos) {
            val entorno = EntornoApi()
            entorno.api.responderBorrado = {
                Gson().fromJson(json, EliminarCuentaResponseDTO::class.java)
            }

            val resultado = entorno.eliminar()

            assertEquals(json, debeTenerExito, resultado.isSuccess)
            assertEquals(json, listOf(EliminarCuentaDTO(confirmar = true)), entorno.api.solicitudes)
            if (!debeTenerExito) {
                assertEquals(
                    "No pudimos confirmar la eliminación de tu cuenta.",
                    resultado.exceptionOrNull()?.message,
                )
            }
        }
    }

    @Test
    fun `distingue los codigos HTTP limite y las causas de sesion expirada`() = runBlocking {
        // 400 y 402 están justo antes y después de 401. El caso 403 demuestra que
        // UNAUTHENTICATED también invalida la sesión aunque el estado HTTP sea distinto.
        // 499 y 500 separan los rangos 4xx y 5xx. Probamos cuerpos vacío y malformado.
        val casos = listOf(
            CasoHttp(400, """{"error":"Confirma la eliminación","fields":{"confirmar":"Requerido"}}""",
                mensaje = "Confirma la eliminación", campos = mapOf("confirmar" to "Requerido")),
            CasoHttp(401, """{"error":"La sesión expiró"}""", expira = true, mensaje = "La sesión expiró"),
            CasoHttp(402, """{"error":"  "}"""),
            CasoHttp(403, """{"code":"UNAUTHENTICATED"}""", expira = true, codigo = "UNAUTHENTICATED"),
            CasoHttp(499, ""),
            CasoHttp(500, "{"),
            CasoHttp(599, "null"),
        )

        for (caso in casos) {
            val entorno = EntornoApi()
            entorno.api.responderBorrado = { throw errorHttp(caso.estado, caso.cuerpo) }

            val error = entorno.eliminar().exceptionOrNull() as ErrorApi

            assertEquals(caso.expira, error.sesionExpirada)
            assertEquals(
                caso.mensaje ?: "El servidor no pudo completar la solicitud (HTTP ${caso.estado}).",
                error.message,
            )
            assertEquals(caso.campos, error.campos)
            assertEquals(caso.codigo, error.codigo)
            assertEquals(if (caso.expira) null else TOKEN, entorno.tokens.token())
            assertEquals(if (caso.expira) 1 else 0, entorno.tokens.intentosDeLimpieza)
        }
    }

    @Test
    fun `reporta si falla la limpieza del token tras un 401`() = runBlocking {
        val entorno = EntornoApi()
        entorno.tokens.fallaAlLimpiar = true
        entorno.api.responderBorrado = { throw errorHttp(401, "{}") }

        val resultado = entorno.eliminar()

        // El almacenamiento también puede fallar. Comprobamos que se intentó limpiar
        // y que el repositorio informa ese problema sin afirmar que la sesión se borró.
        assertEquals("No pudimos borrar la sesión guardada. Inténtalo de nuevo.", resultado.exceptionOrNull()?.message)
        assertEquals(1, entorno.tokens.intentosDeLimpieza)
        assertEquals(TOKEN, entorno.tokens.token())
    }

    @Test
    fun `convierte fallos de red de formato y del dispositivo en errores distintos`() = runBlocking {
        val casos = listOf(
            IOException() to "No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.",
            JsonSyntaxException("JSON inválido") to "No pudimos interpretar la respuesta del servidor.",
            IllegalStateException() to "No pudimos completar la operación en el dispositivo. Inténtalo de nuevo.",
        )

        for ((fallo, mensaje) in casos) {
            val entorno = EntornoApi()
            entorno.api.responderBorrado = { throw fallo }

            val resultado = entorno.eliminar()

            assertEquals(mensaje, resultado.exceptionOrNull()?.message)
            assertEquals(TOKEN, entorno.tokens.token())
            assertEquals(0, entorno.tokens.intentosDeLimpieza)
        }
    }

    @Test
    fun `propaga la cancelacion de la operacion`() = runBlocking {
        val entorno = EntornoApi()
        entorno.api.responderBorrado = { throw CancellationException("Se canceló la operación") }

        // runCatching se usa aquí para observar lo que lanza el caso de uso.
        val error = runCatching { entorno.eliminar() }.exceptionOrNull()

        assertTrue(error is CancellationException)
        assertEquals(0, entorno.tokens.intentosDeLimpieza)
    }

    @Test
    fun `rechaza borrar sin sesion con otro rol o durante el cierre de sesion`() = runTest(dispatcher) {
        val repo = RepositorioDeVista()
        val vista = vistaCon(repo)
        runCurrent()

        // Activamos una condición de la guarda a la vez. La primera también prueba
        // la ausencia de sesión y la segunda comprueba un rol distinto de Cliente.
        vista.eliminarCuenta()
        runCurrent()
        assertEquals(0, repo.intentosDeBorrado)

        vista.autenticado(Sesion(Usuario("admin-de-prueba", "Administrador"), TOKEN))
        vista.eliminarCuenta()
        runCurrent()
        assertEquals(0, repo.intentosDeBorrado)

        val cierrePendiente = CompletableDeferred<Result<Unit>>()
        repo.responderCierre = { cierrePendiente.await() }
        vista.autenticado(SESION_CLIENTE)
        vista.salir()
        runCurrent()
        assertTrue(vista.state.value.cerrando)
        vista.eliminarCuenta()
        runCurrent()
        assertEquals(0, repo.intentosDeBorrado)
        cierrePendiente.complete(Result.success(Unit))
        runCurrent()
    }

    @Test
    fun `una eliminacion pendiente admite una sola solicitud aunque se repita la accion`() = runTest(dispatcher) {
        val repo = RepositorioDeVista()
        val borradoPendiente = CompletableDeferred<Result<Unit>>()
        repo.responderBorrado = { borradoPendiente.await() }
        val dispositivo = DispositivoDePrueba()
        val vista = vistaCon(repo, dispositivo)
        vista.autenticado(SESION_CLIENTE)
        runCurrent()

        // Límites de pulsación: cero, una y dos. Después repetimos 99 veces más para
        // comprobar que una ráfaga no dispara eliminaciones adicionales.
        assertEquals(0, repo.intentosDeBorrado)
        vista.eliminarCuenta()
        runCurrent()
        assertTrue(vista.state.value.eliminando)
        assertEquals(1, repo.intentosDeBorrado)

        vista.eliminarCuenta()
        runCurrent()
        assertEquals(1, repo.intentosDeBorrado)
        repeat(99) { vista.eliminarCuenta() }
        runCurrent()
        assertEquals(1, repo.intentosDeBorrado)

        borradoPendiente.complete(Result.success(Unit))
        runCurrent()
        assertEquals(1, repo.intentosDeCierre)
        assertEquals(0, dispositivo.intentosDeBaja)
        assertNull(vista.state.value.sesion)
        assertFalse(vista.state.value.eliminando)
        assertEquals("Tu cuenta se eliminó correctamente.", vista.state.value.avisoCuenta)
        vista.limpiarAvisoCuenta()
        assertNull(vista.state.value.avisoCuenta)
    }

    @Test
    fun `avisa que la cuenta se elimino aun si falla el cierre local`() = runTest(dispatcher) {
        val repo = RepositorioDeVista().apply {
            responderCierre = { Result.failure(IllegalStateException()) }
        }
        val vista = vistaCon(repo)
        vista.autenticado(SESION_CLIENTE)

        // Son dos operaciones distintas. El borrado remoto puede terminar bien
        // aunque el dispositivo no logre limpiar su almacenamiento.
        vista.eliminarCuenta()
        runCurrent()

        assertEquals(1, repo.intentosDeCierre)
        assertNull(vista.state.value.sesion)
        assertFalse(vista.state.value.eliminando)
        assertEquals("Tu cuenta se eliminó. No pudimos borrar la sesión guardada.", vista.state.value.avisoCuenta)
    }

    @Test
    fun `una sesion expirada durante el borrado devuelve al acceso`() = runTest(dispatcher) {
        val repo = RepositorioDeVista().apply {
            responderBorrado = { Result.failure(ErrorApi("Sesión inválida", sesionExpirada = true)) }
        }
        val vista = vistaCon(repo)
        vista.autenticado(SESION_CLIENTE)

        vista.eliminarCuenta()
        runCurrent()

        assertEquals(0, repo.intentosDeCierre)
        assertNull(vista.state.value.sesion)
        assertFalse(vista.state.value.eliminando)
        assertEquals("Tu sesión expiró. Inicia sesión de nuevo.", vista.state.value.avisoCuenta)
    }

    @Test
    fun `un fallo de borrado conserva la sesion y elige el mensaje disponible`() = runTest(dispatcher) {
        // Probamos la condición de sesión expirada en falso y el caso vacío del
        // mensaje. Si falta texto en la excepción, la vista usa el mensaje genérico.
        val casos = listOf(
            ErrorApi("Inténtalo más tarde") to "Inténtalo más tarde",
            IllegalStateException() to "No pudimos confirmar la eliminación.",
        )

        for ((fallo, mensaje) in casos) {
            val repo = RepositorioDeVista().apply { responderBorrado = { Result.failure(fallo) } }
            val dispositivo = DispositivoDePrueba()
            val vista = vistaCon(repo, dispositivo)
            vista.autenticado(SESION_CLIENTE)
            runCurrent()

            vista.eliminarCuenta()
            runCurrent()

            assertEquals(SESION_CLIENTE, vista.state.value.sesion)
            assertEquals(0, repo.intentosDeCierre)
            assertFalse(vista.state.value.eliminando)
            assertNull(vista.state.value.avisoCuenta)
            assertEquals(mensaje, vista.state.value.error)
            // Un registro que ya terminó no se repite tras un fallo.
            assertEquals(1, dispositivo.intentosDeRegistro)
        }
    }

    @Test
    fun `Retrofit declara el DELETE de cuenta con cuerpo`() {
        // Retrofit lee estas anotaciones para construir la solicitud. Revisarlas
        // aquí permite comprobar el método y la ruta sin inicializar Android.
        val operacion = UsuarioAPIservice::class.java.methods.single { it.name == "eliminarCuenta" }
        val ruta = checkNotNull(operacion.getAnnotation(HTTP::class.java))

        assertEquals("DELETE", ruta.method)
        assertEquals("api/perfiles/cuenta", ruta.path)
        assertTrue(ruta.hasBody)
        assertTrue(operacion.parameterAnnotations.first().any { it is Body })
    }

    @Test
    fun `si falla el borrado reanuda solo el registro de notificaciones pendiente`() = runTest(dispatcher) {
        val repo = RepositorioDeVista().apply {
            responderBorrado = { Result.failure(ErrorApi("Inténtalo más tarde")) }
        }
        val dispositivo = DispositivoDePrueba()
        var registroCancelado = false
        dispositivo.responderRegistro = {
            if (dispositivo.intentosDeRegistro == 1) {
                try {
                    awaitCancellation()
                } finally {
                    registroCancelado = true
                }
            }
            Result.success(Unit)
        }
        val vista = vistaCon(repo, dispositivo)
        vista.autenticado(SESION_CLIENTE)
        runCurrent()
        assertEquals(1, dispositivo.intentosDeRegistro)

        // El primer registro sigue pendiente. Si falla el borrado y la sesión
        // todavía es válida, el ViewModel debe reiniciarlo una sola vez.
        vista.eliminarCuenta()
        runCurrent()

        assertTrue(registroCancelado)
        assertEquals(2, dispositivo.intentosDeRegistro)
        assertEquals(0, dispositivo.intentosDeBaja)
        assertEquals(1, repo.intentosDeBorrado)
        assertEquals(SESION_CLIENTE, vista.state.value.sesion)
        assertEquals("Inténtalo más tarde", vista.state.value.error)
    }

    private fun vistaCon(
        repo: PerfilesRepositoryInt,
        dispositivo: DispositivoDePrueba = DispositivoDePrueba(),
    ) = SesionViewModel(
        restaurarSesion = RestaurarSesionUseCase(repo),
        obtenerPerfil = ObtenerPerfilUseCase(repo),
        cerrarSesion = CerrarSesionUseCase(repo),
        dispositivoRepository = dispositivo,
        eliminarCuentaUseCase = EliminarCuentaUseCase(repo),
    )

    private fun errorHttp(estado: Int, cuerpo: String) =
        HttpException(Response.error<Unit>(estado, cuerpo.toResponseBody()))

    private data class CasoHttp(
        val estado: Int,
        val cuerpo: String,
        val expira: Boolean = false,
        val mensaje: String? = null,
        val codigo: String? = null,
        val campos: Map<String, String> = emptyMap(),
    )

    private class EntornoApi {
        val api = ApiDePrueba()
        val tokens = TokensDePrueba()
        val repo = UsuarioRepositoryImpl(api, tokens, Gson())
        val eliminar = EliminarCuentaUseCase(repo)
    }

    private class ApiDePrueba : UsuarioAPIservice {
        // Esta API vive en memoria. Responde lo que configura cada test y registra
        // las peticiones para que podamos comprobar sus argumentos y su cantidad.
        var responderBorrado: () -> EliminarCuentaResponseDTO = { EliminarCuentaResponseDTO(ok = true) }
        val solicitudes = mutableListOf<EliminarCuentaDTO>()

        override suspend fun eliminarCuenta(body: EliminarCuentaDTO): EliminarCuentaResponseDTO {
            solicitudes.add(body)
            return responderBorrado()
        }

        override suspend fun me() = inesperada()
        override suspend fun login(body: LoginRequestDTO) = inesperada()
        override suspend fun register(body: RegisterRequestDTO) = inesperada()
        override suspend fun profile() = inesperada()
        override suspend fun reenviarCodigo(body: CodigoCorreoRequest) = inesperada()
        override suspend fun recuperarCodigo(body: CodigoCorreoRequest) = inesperada()
        override suspend fun confirmarCodigo(body: CodigoCorreoRequest) = inesperada()
        override suspend fun restablecerCodigo(body: CodigoCorreoRequest) = inesperada()
        override suspend fun codigosPostales(cp: String): CodigosPostalesResponseDTO = inesperada()

        private fun inesperada(): Nothing = throw AssertionError("Llamada inesperada en este test")
    }

    private class TokensDePrueba : TokenProvider {
        private var valor: String? = TOKEN
        var intentosDeLimpieza = 0
            private set
        var fallaAlLimpiar = false

        override fun token() = valor
        override fun save(token: String): Boolean {
            valor = token
            return true
        }

        override fun clear() {
            intentosDeLimpieza++
            check(!fallaAlLimpiar)
            valor = null
        }
    }

    // El ViewModel recibe resultados programados. Así se puede pausar el borrado
    // durante un test y comprobar el estado exacto antes de que responda.
    private class RepositorioDeVista : PerfilesRepositoryInt by EntornoApi().repo {
        var responderBorrado: suspend () -> Result<Unit> = { Result.success(Unit) }
        var responderCierre: suspend () -> Result<Unit> = { Result.success(Unit) }
        var intentosDeBorrado = 0
            private set
        var intentosDeCierre = 0
            private set

        override suspend fun sesionActual(): Result<Sesion?> = Result.success(null)
        override suspend fun profile(): Result<Perfil> = Result.success(Perfil())

        override suspend fun eliminarCuenta(): Result<Unit> {
            intentosDeBorrado++
            return responderBorrado()
        }

        override suspend fun logout(): Result<Unit> {
            intentosDeCierre++
            return responderCierre()
        }
    }

    private class DispositivoDePrueba : DispositivoRepositoryInt {
        var responderRegistro: suspend () -> Result<Unit> = { Result.success(Unit) }
        var intentosDeRegistro = 0
            private set
        var intentosDeBaja = 0
            private set

        override suspend fun registrar(): Result<Unit> {
            intentosDeRegistro++
            return responderRegistro()
        }

        override suspend fun eliminar(): Result<Unit> {
            intentosDeBaja++
            return Result.success(Unit)
        }
    }

    private companion object {
        const val TOKEN = "token-de-prueba"
        val SESION_CLIENTE = Sesion(Usuario("cliente-de-prueba", "Cliente"), TOKEN)
    }
}
