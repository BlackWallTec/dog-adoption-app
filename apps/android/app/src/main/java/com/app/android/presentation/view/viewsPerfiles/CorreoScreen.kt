package com.app.android.presentation.view.viewsPerfiles

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.presentation.designsystem.pages.QCorreoPage
import com.app.android.presentation.viewmodel.viewModelPerfiles.CorreoViewModel

// ROUTE: conecta CorreoViewModel con la página QCorreoPage (confirmar correo / recuperar contraseña).
@Composable
fun CorreoScreen(
    onCancel: () -> Unit,
    onFinished: (Boolean) -> Unit,
    viewModel: CorreoViewModel = hiltViewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val cancelar = {
        viewModel.cancelar()
        onCancel()
    }
    BackHandler(onBack = cancelar)

    LaunchedEffect(state.completado) {
        if (state.completado) {
            viewModel.consumirExito()
            onFinished(state.recuperar)
        }
    }

    QCorreoPage(
        isRecovery = state.recuperar,
        email = state.correo,
        code = state.codigo,
        newPassword = state.contrasena,
        repeatPassword = state.repetida,
        codeRequested = state.codigoSolicitado,
        isLoading = state.cargando,
        infoMessage = state.mensaje,
        errorMessage = state.error,
        onEmailChange = viewModel::correo,
        onCodeChange = viewModel::codigo,
        onNewPasswordChange = viewModel::contrasena,
        onRepeatPasswordChange = viewModel::repetida,
        onRequestCode = viewModel::solicitar,
        onConfirm = viewModel::confirmar,
        onCancel = cancelar,
    )
}
