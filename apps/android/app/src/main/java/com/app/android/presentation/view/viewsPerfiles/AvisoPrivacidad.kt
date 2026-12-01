package com.app.android.presentation.view.viewsPerfiles

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.presentation.designsystem.pages.QAvisoPrivacidadPage
import com.app.android.presentation.viewmodel.viewModelPerfiles.AceptarAvisoViewModel

/** ROUTE de lectura: se abre desde el registro y desde "Mi cuenta". */
@Composable
fun AvisoPrivacidadScreen(onBack: () -> Unit) {
    QAvisoPrivacidadPage(onBack = onBack)
}

/**
 * ROUTE de aceptación: aparece tras iniciar sesión cuando el servidor indica requiere_aviso.
 * Aceptar guarda la versión y continúa. Rechazar (o el botón atrás) cierra la sesión.
 */
@Composable
fun AceptarAvisoScreen(
    onAceptado: () -> Unit,
    onRechazado: () -> Unit,
    viewModel: AceptarAvisoViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(state.aceptado) {
        if (state.aceptado) {
            viewModel.consumirAceptado()
            onAceptado()
        }
    }

    // No se puede entrar a la app sin aceptar: atrás equivale a no aceptar.
    BackHandler(onBack = onRechazado)

    QAvisoPrivacidadPage(
        onBack = onRechazado,
        onAccept = viewModel::aceptar,
        onReject = onRechazado,
        isLoading = state.isLoading,
        errorMessage = state.error,
    )
}
