package com.app.android.notificaciones

import com.app.android.domain.entities.entitiesNotificaciones.Notificacion
import com.app.android.domain.repoInterface.repoIntNotificaciones.NotificacionesRepositoryInt
import com.app.android.domain.useCases.useCasesNotificaciones.ContarNoLeidasUseCase
import com.app.android.presentation.viewmodel.viewModelNotificaciones.ConteoNotificacionesViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import java.io.IOException

@OptIn(ExperimentalCoroutinesApi::class)
class ConteoNotificacionesViewModelTest {
    private class ConteoFalso(
        var total: Int = 3,
        var falla: Exception? = null,
    ) : NotificacionesRepositoryInt {
        override suspend fun getNotificaciones(): List<Notificacion> = emptyList()

        override suspend fun marcarLeida(idNotificacion: String) = Unit

        override suspend fun contarNoLeidas(): Int {
            falla?.let { throw it }
            return total
        }
    }

    @Before
    fun instalarHiloPrincipalDePrueba() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
    }

    @After
    fun quitarHiloPrincipalDePrueba() {
        Dispatchers.resetMain()
    }

    @Test
    fun `empieza en cero`() {
        val vm = ConteoNotificacionesViewModel(ContarNoLeidasUseCase(ConteoFalso()))

        assertEquals(0, vm.noLeidas.value)
    }

    @Test
    fun `refrescar trae el numero de no leidas`() {
        val vm = ConteoNotificacionesViewModel(ContarNoLeidasUseCase(ConteoFalso(total = 3)))

        vm.refrescar()

        assertEquals(3, vm.noLeidas.value)
    }

    @Test
    fun `si falla se queda el ultimo numero`() {
        val repo = ConteoFalso(total = 2)
        val vm = ConteoNotificacionesViewModel(ContarNoLeidasUseCase(repo))
        vm.refrescar()

        repo.falla = IOException("sin red")
        vm.refrescar()

        assertEquals(2, vm.noLeidas.value)
    }

    @Test
    fun `limpiar regresa a cero`() {
        val vm = ConteoNotificacionesViewModel(ContarNoLeidasUseCase(ConteoFalso(total = 5)))
        vm.refrescar()

        vm.limpiar()

        assertEquals(0, vm.noLeidas.value)
    }
}
