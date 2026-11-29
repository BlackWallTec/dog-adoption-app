package com.app.android.presentation.view.viewsSolicitudes

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.presentation.designsystem.pages.QConfirmarSolicitudPage
import com.app.android.presentation.viewmodel.viewModelSolicitudes.ConfirmarSolicitudViewModel
import com.app.android.presentation.viewmodel.viewModelSolicitudes.SeccionSolicitud

// ROUTE: conecta ConfirmarSolicitudViewModel con la página QConfirmarSolicitudPage
@Composable
fun ConfirmarRoute(
    onBack: () -> Unit,
    onEditarSeccion: (SeccionSolicitud) -> Unit,
    onEnviarExitoso: (String) -> Unit = {},
    onUnauthorized: () -> Unit = {},
    viewModel: ConfirmarSolicitudViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val errorMessage by viewModel.errorMessage.collectAsStateWithLifecycle()

    // La casilla de términos ya vive en la página.
    // El error se queda visible; enviarSolicitud lo limpia al reintentar.
    QConfirmarSolicitudPage(
        state = uiState,
        onBack = onBack,
        onEditSection = onEditarSeccion,
        onSubmit = {
            viewModel.enviarSolicitud(
                onSuccess = onEnviarExitoso,
                onUnauthorized = onUnauthorized,
            )
        },
        errorMessage = errorMessage,
    )
}