package com.app.android.presentation.view.viewsPerfiles

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.presentation.designsystem.pages.QRegistroPage
import com.app.android.presentation.viewmodel.viewModelPerfiles.RegistroViewModel

/**
 * ROUTE: conecta RegistroViewModel con la página QRegistroPage.
 * Al recibir registroExitoso, consume la señal y avisa a la navegación mediante onRegistered.
 * Cancelar detiene el trabajo del formulario y notifica la salida mediante onCancel.
 */
@Composable
fun RegistroScreen(
    onCancel: () -> Unit,
    onRegistered: (String, Boolean, Boolean) -> Unit,
    onVerAviso: () -> Unit,
    viewModel: RegistroViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    // Consumir el éxito evita repetir la navegación al recomponer.
    LaunchedEffect(state.registroExitoso) {
        if (state.registroExitoso) {
            viewModel.consumirRegistro()
            onRegistered(state.datos.correo.trim(), state.requiereConfirmacion, state.correoEnviado)
        }
    }

    val cancelar = {
        viewModel.cancelar()
        onCancel()
    }
    // El botón/gesto de atrás del teléfono también cancela el trabajo pendiente.
    BackHandler(onBack = cancelar)

    QRegistroPage(
        data = state.datos,
        postalCode = state.codigoPostal,
        neighborhoods = state.colonias,
        isLoadingNeighborhoods = state.cargandoColonias,
        neighborhoodError = state.errorColonias,
        fieldErrors = state.campos,
        errorMessage = state.error,
        isLoading = state.isLoading,
        onFieldChange = viewModel::actualizar,
        onNeighborhoodSelected = viewModel::seleccionarColonia,
        onPrivacyChange = viewModel::privacidad,
        onVerAviso = onVerAviso,
        onRegister = viewModel::registrar,
        onCancel = cancelar,
    )
}
