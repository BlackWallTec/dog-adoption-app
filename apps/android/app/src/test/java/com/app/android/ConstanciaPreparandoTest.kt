package com.app.android

import com.app.android.domain.entities.entitiesDonativos.ConstanciaArchivo
import com.app.android.domain.entities.entitiesDonativos.DatosFiscales
import com.app.android.domain.repoInterface.repoIntDonativos.DatosFiscalesRepositoryInt
import com.app.android.domain.useCases.useCasesDonativos.GetDatosFiscalesUseCase
import com.app.android.domain.useCases.useCasesDonativos.GuardarDatosFiscalesUseCase
import com.app.android.presentation.viewmodel.viewModelDonativos.DatosFiscalesUiState
import com.app.android.presentation.viewmodel.viewModelDonativos.DatosFiscalesViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

// Fix 30-nov: mientras se comprime la CSF nueva, "Guardar" ya no puede subir la que se había escogido antes
@OptIn(ExperimentalCoroutinesApi::class)
class ConstanciaPreparandoTest {
    private class RepoFake : DatosFiscalesRepositoryInt {
        override suspend fun getDatosFiscales() = DatosFiscales()

        override suspend fun guardarDatosFiscales(datos: DatosFiscales) = Unit

        override suspend fun subirConstancia(archivo: ConstanciaArchivo) = "usuario1/constancia.pdf"
    }

    private lateinit var viewModel: DatosFiscalesViewModel

    private fun estado() = viewModel.uiState.value as DatosFiscalesUiState.Success

    @Before
    fun preparar() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        val repo = RepoFake()
        viewModel = DatosFiscalesViewModel(GetDatosFiscalesUseCase(repo), GuardarDatosFiscalesUseCase(repo))
        viewModel.onLoadDatosFiscales()
    }

    @After
    fun limpiar() = Dispatchers.resetMain()

    @Test
    fun al_escoger_otro_archivo_se_suelta_la_constancia_anterior() {
        viewModel.onConstanciaSeleccionada(ConstanciaArchivo("vieja.pdf", "application/pdf", byteArrayOf(1)), "0.1 MB · Lista para guardar")
        assertEquals("vieja.pdf", estado().constanciaNueva?.nombre)

        viewModel.onConstanciaPreparando()

        assertNull(estado().constanciaNueva)
        assertEquals("", estado().infoConstancia)
        assertNull(estado().errores.constancia)
    }

    @Test
    fun al_terminar_de_leer_queda_la_nueva() {
        viewModel.onConstanciaPreparando()
        viewModel.onConstanciaSeleccionada(ConstanciaArchivo("nueva.jpg", "image/jpeg", byteArrayOf(2)), "1.8 MB · Lista para guardar")

        assertEquals("nueva.jpg", estado().constanciaNueva?.nombre)
    }
}
