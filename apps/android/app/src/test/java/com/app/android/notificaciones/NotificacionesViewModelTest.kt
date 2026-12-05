package com.app.android.notificaciones

import com.app.android.domain.entities.entitiesNotificaciones.Notificacion
import com.app.android.domain.repoInterface.repoIntNotificaciones.NotificacionesRepositoryInt
import com.app.android.domain.useCases.useCasesNotificaciones.GetNotificacionesUseCase
import com.app.android.domain.useCases.useCasesNotificaciones.MarcarNotificacionLeidaUseCase
import com.app.android.presentation.viewmodel.viewModelNotificaciones.NotificacionesViewModel
import com.app.android.presentation.viewmodel.viewModelNotificaciones.formatearFecha
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.IOException
import java.time.ZoneId

@OptIn(ExperimentalCoroutinesApi::class)
class NotificacionesViewModelTest {
    // Repositorio falso: `fallaCarga` y `fallaMarcar` simulan que el servidor no responde
    private class RepositorioFalso(
        var avisos: List<Notificacion> = listOf(aviso("1", leida = false), aviso("2", leida = true)),
        var fallaCarga: Exception? = null,
        var fallaMarcar: Exception? = null,
    ) : NotificacionesRepositoryInt {
        val marcadas = mutableListOf<String>()

        override suspend fun getNotificaciones(): List<Notificacion> {
            fallaCarga?.let { throw it }
            return avisos
        }

        override suspend fun marcarLeida(idNotificacion: String) {
            marcadas.add(idNotificacion)
            fallaMarcar?.let { throw it }
        }

        override suspend fun contarNoLeidas(): Int = avisos.count { !it.leida }
    }

    @Before
    fun instalarHiloPrincipalDePrueba() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun quitarHiloPrincipalDePrueba() {
        Dispatchers.resetMain()
    }

    private fun crearViewModel(repo: RepositorioFalso) =
        NotificacionesViewModel(GetNotificacionesUseCase(repo), MarcarNotificacionLeidaUseCase(repo))

    @Test
    fun `al abrir la pantalla carga los avisos`() {
        val vm = crearViewModel(RepositorioFalso())

        val estado = vm.uiState.value
        assertFalse(estado.cargando)
        assertNull(estado.error)
        assertEquals(listOf("1", "2"), estado.notificaciones.map { it.id })
    }

    @Test
    fun `si el servidor falla muestra el error`() {
        val vm = crearViewModel(RepositorioFalso(fallaCarga = IOException("sin red")))

        val estado = vm.uiState.value
        assertFalse(estado.cargando)
        assertEquals("No pudimos cargar tus avisos.", estado.error)
        assertTrue(estado.notificaciones.isEmpty())
    }

    @Test
    fun `reintentar despues de un error carga los avisos`() {
        val repo = RepositorioFalso(fallaCarga = IOException("sin red"))
        val vm = crearViewModel(repo)

        repo.fallaCarga = null
        vm.cargar()

        assertNull(vm.uiState.value.error)
        assertEquals(2, vm.uiState.value.notificaciones.size)
    }

    @Test
    fun `abrir un aviso no leido lo marca como leido`() {
        val repo = RepositorioFalso()
        val vm = crearViewModel(repo)

        vm.onAbrir("1")

        assertTrue(
            vm.uiState.value.notificaciones
                .first { it.id == "1" }
                .leida,
        )
        assertEquals(listOf("1"), repo.marcadas)
    }

    @Test
    fun `abrir un aviso ya leido no llama al servidor`() {
        val repo = RepositorioFalso()
        val vm = crearViewModel(repo)

        vm.onAbrir("2")

        assertTrue(repo.marcadas.isEmpty())
    }

    @Test
    fun `si falla marcar como leido vuelve a quedar no leido`() {
        val repo = RepositorioFalso(fallaMarcar = IOException("sin red"))
        val vm = crearViewModel(repo)

        vm.onAbrir("1")

        assertFalse(
            vm.uiState.value.notificaciones
                .first { it.id == "1" }
                .leida,
        )
    }

    @Test
    fun `la fecha de UTC se muestra en la hora local`() {
        val fecha = formatearFecha("2026-11-30T21:20:00.123", ZoneId.of("America/Mexico_City"))

        assertTrue(fecha, fecha.contains("15:20"))
        assertTrue(fecha, fecha.startsWith("30 "))
    }

    @Test
    fun `una fecha que no se puede leer se deja como llego`() {
        assertEquals("ayer", formatearFecha("ayer", ZoneId.of("America/Mexico_City")))
    }

    private companion object {
        fun aviso(
            id: String,
            leida: Boolean,
        ) = Notificacion(
            id = id,
            titulo = "Qariño Animal",
            texto = "Actualización de tu solicitud",
            tipo = "solicitud",
            fechaEnvio = "2026-11-30T21:20:00",
            leida = leida,
        )
    }
}
