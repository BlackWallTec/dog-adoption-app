package com.app.android.perfiles

import androidx.lifecycle.SavedStateHandle
import com.app.android.domain.entities.entitiesPerfiles.CodigoPostal
import com.app.android.domain.entities.entitiesPerfiles.ErrorApi
import com.app.android.domain.entities.entitiesPerfiles.Perfil
import com.app.android.domain.entities.entitiesPerfiles.Registro
import com.app.android.domain.entities.entitiesPerfiles.ResultadoRegistro
import com.app.android.domain.entities.entitiesPerfiles.Sesion
import com.app.android.domain.entities.entitiesPerfiles.Usuario
import com.app.android.domain.repoInterface.repoIntPerfiles.PerfilesRepositoryInt
import com.app.android.domain.useCases.useCasesPerfiles.CorreoUseCase
import com.app.android.presentation.viewmodel.viewModelPerfiles.CorreoViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// HU63: pantalla de código de correo (confirmar cuenta y recuperar contraseña).
@OptIn(ExperimentalCoroutinesApi::class)
class CorreoViewModelTest {
    private class RepositorioCorreo : PerfilesRepositoryInt {
        val llamadas = mutableListOf<String>()
        var fallo: Throwable? = null


        private fun responder(llamada: String): Result<Unit> {
            llamadas += llamada
            return fallo?.let { Result.failure(it) } ?: Result.success(Unit)
        }

        override suspend fun solicitarCodigo(correo: String, recuperar: Boolean) =
            responder("solicitar:$correo:$recuperar")
        override suspend fun confirmarCorreo(correo: String, codigo: String) =
            responder("confirmar:$correo:$codigo")
        override suspend fun restablecerContrasena(correo: String, codigo: String, contrasena: String, repetida: String) =
            responder("restablecer:$correo:$codigo:$contrasena:$repetida")

        override suspend fun login(correo: String, contrasena: String): Result<Sesion> = error("No usado")
        override suspend fun register(registro: Registro): Result<ResultadoRegistro> = error("No usado")
        override suspend fun profile(): Result<Perfil> = error("No usado")
        override suspend fun me(): Result<Usuario> = error("No usado")
        override suspend fun codigosPostales(cp: String): Result<List<CodigoPostal>> = error("No usado")
        override suspend fun logout(): Result<Unit> = error("No usado")
        override suspend fun sesionActual(): Result<Sesion?> = error("No usado")
        override suspend fun eliminarCuenta(): Result<Unit> = error("No usado")
    }

    private val dispatcher = StandardTestDispatcher()
    private lateinit var repo: RepositorioCorreo

    @Before fun preparar() {
        Dispatchers.setMain(dispatcher)
        repo = RepositorioCorreo()
    }

    @After fun limpiar() = Dispatchers.resetMain()

    private fun crear(correo: String = "ana@gmail.com", recuperar: Boolean = false) =
        CorreoViewModel(
            CorreoUseCase(repo),
            SavedStateHandle(mapOf("correo" to correo, "recuperar" to recuperar)),
        )

    private fun prueba(bloque: suspend TestScope.() -> Unit) = runTest(dispatcher) { bloque() }

    @Test fun `al venir del registro ya espera el codigo de confirmacion`() {
        val estado = crear().state.value
        assertEquals("ana@gmail.com", estado.correo)
        assertFalse(estado.recuperar)
        assertTrue(estado.codigoSolicitado)
    }

    @Test fun `en recuperar primero hay que pedir el codigo`() {
        val estado = crear(recuperar = true).state.value
        assertTrue(estado.recuperar)
        assertFalse(estado.codigoSolicitado)
    }

    @Test fun `el codigo solo acepta 6 digitos`() {
        val vm = crear()
        vm.codigo("12a3-45 678")
        assertEquals("123456", vm.state.value.codigo)
    }

    @Test fun `solicitar codigo muestra mensaje generico y normaliza el correo`() = prueba {
        val vm = crear(correo = " Ana@Gmail.COM ", recuperar = true)
        vm.solicitar()
        runCurrent()

        val estado = vm.state.value
        assertEquals(listOf("solicitar:ana@gmail.com:true"), repo.llamadas)
        assertTrue(estado.codigoSolicitado)
        assertFalse(estado.cargando)
        assertTrue(estado.mensaje!!.startsWith("Si la cuenta corresponde"))
        assertNull(estado.error)
    }

    @Test fun `confirmar con codigo correcto completa y limpia el codigo`() = prueba {
        val vm = crear()
        vm.codigo("123456")
        vm.confirmar()
        runCurrent()

        assertEquals(listOf("confirmar:ana@gmail.com:123456"), repo.llamadas)
        assertTrue(vm.state.value.completado)
        assertEquals("", vm.state.value.codigo)
    }

    @Test fun `recuperar cambia la contrasena y borra los datos sensibles del estado`() = prueba {
        val vm = crear(recuperar = true)
        vm.codigo("123456")
        vm.contrasena("Nueva1234")
        vm.repetida("Nueva1234")
        vm.confirmar()
        runCurrent()

        assertEquals(listOf("restablecer:ana@gmail.com:123456:Nueva1234:Nueva1234"), repo.llamadas)
        val estado = vm.state.value
        assertTrue(estado.completado)
        assertEquals("", estado.codigo)
        assertEquals("", estado.contrasena)
        assertEquals("", estado.repetida)
    }

    @Test fun `un codigo invalido muestra el error de la API y permite reintentar`() = prueba {
        repo.fallo = ErrorApi("El código no es válido o venció. Solicita uno nuevo.")
        val vm = crear()
        vm.codigo("000000")
        vm.confirmar()
        runCurrent()

        val estado = vm.state.value
        assertEquals("El código no es válido o venció. Solicita uno nuevo.", estado.error)
        assertFalse(estado.cargando)
        assertFalse(estado.completado)

        repo.fallo = null
        vm.codigo("123456")
        assertNull(vm.state.value.error)
        vm.confirmar()
        runCurrent()
        assertTrue(vm.state.value.completado)
    }

    @Test fun `codigo incompleto o contrasenas distintas no llegan al servidor`() = prueba {
        val vm = crear(recuperar = true)
        vm.codigo("123")
        vm.confirmar()
        runCurrent()
        assertNotNull(vm.state.value.error)

        vm.codigo("123456")
        vm.contrasena("Nueva1234")
        vm.repetida("Distinta1234")
        vm.confirmar()
        runCurrent()
        assertNotNull(vm.state.value.error)

        assertTrue(repo.llamadas.isEmpty())
    }

    @Test fun `correo de dominio no permitido no llega al servidor`() = prueba {
        val vm = crear(correo = "ana@tec.mx", recuperar = true)
        vm.solicitar()
        runCurrent()

        assertNotNull(vm.state.value.error)
        assertTrue(repo.llamadas.isEmpty())
    }

    @Test fun `doble toque mientras carga solo hace una peticion`() = prueba {
        val vm = crear()
        vm.codigo("123456")
        vm.confirmar()
        vm.confirmar()
        assertTrue(vm.state.value.cargando)
        vm.codigo("999999")
        assertEquals("123456", vm.state.value.codigo)
        runCurrent()

        assertEquals(1, repo.llamadas.size)
    }

    @Test fun `despues de completar no repite la operacion hasta consumir el exito`() = prueba {
        val vm = crear()
        vm.codigo("123456")
        vm.confirmar()
        runCurrent()
        vm.confirmar()
        runCurrent()
        assertEquals(1, repo.llamadas.size)

        vm.consumirExito()
        assertFalse(vm.state.value.completado)
    }

    @Test fun `cancelar conserva el correo pero borra codigo y contrasenas`() = prueba {
        val vm = crear(recuperar = true)
        vm.codigo("123456")
        vm.contrasena("Nueva1234")
        vm.repetida("Nueva1234")
        vm.confirmar()
        vm.cancelar()
        runCurrent()

        val estado = vm.state.value
        assertEquals("ana@gmail.com", estado.correo)
        assertEquals("", estado.codigo)
        assertEquals("", estado.contrasena)
        assertEquals("", estado.repetida)
        assertFalse(estado.cargando)
        assertFalse(estado.completado)
    }
}
