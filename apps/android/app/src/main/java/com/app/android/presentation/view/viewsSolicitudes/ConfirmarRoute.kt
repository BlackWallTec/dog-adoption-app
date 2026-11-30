package com.app.android.presentation.view.viewsSolicitudes

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.presentation.designsystem.pages.QConfirmarSolicitudPage
import com.app.android.presentation.viewmodel.viewModelSolicitudes.ConfirmarSolicitudViewModel
import com.app.android.presentation.viewmodel.viewModelSolicitudes.SeccionSolicitud

// ROUTE: conecta ConfirmarSolicitudViewModel con la página QConfirmarSolicitudPage
@Composable
fun ConfirmarRoute(
    onBack: () -> Unit,
    onEditarSeccion: (SeccionSolicitud, Boolean) -> Unit, // (sección, modoEdicion)
    onEnviarExitoso: (String) -> Unit = {},
    onUnauthorized: () -> Unit = {},
    onNoEditable: () -> Unit = {},
    viewModel: ConfirmarSolicitudViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val errorMessage by viewModel.errorMessage.collectAsStateWithLifecycle()
    val noEditable by viewModel.noEditable.collectAsStateWithLifecycle()
    val context = LocalContext.current

    // La solicitud que se estaba corrigiendo ya no se puede editar: avisamos y salimos
    LaunchedEffect(noEditable) {
        if (noEditable) {
            Toast.makeText(context, "Esta solicitud ya no se puede editar.", Toast.LENGTH_LONG).show()
            onNoEditable()
        }
    }

    // La casilla de términos ya vive en la página.
    // El error se queda visible; enviarSolicitud lo limpia al reintentar.
    QConfirmarSolicitudPage(
        state = uiState,
        onBack = onBack,
        onEditSection = { seccion -> onEditarSeccion(seccion, uiState.modoEdicion) },
        onSubmit = {
            viewModel.enviarSolicitud(
                onSuccess = onEnviarExitoso,
                onUnauthorized = onUnauthorized,
            )
        },
        errorMessage = errorMessage,
    )
}