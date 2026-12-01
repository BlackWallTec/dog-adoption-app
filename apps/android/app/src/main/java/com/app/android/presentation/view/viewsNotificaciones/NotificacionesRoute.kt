package com.app.android.presentation.view.viewsNotificaciones

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.presentation.designsystem.pages.QNotificacionesPage
import com.app.android.presentation.viewmodel.viewModelNotificaciones.NotificacionesViewModel

// ROUTE: conecta NotificacionesViewModel con la página de avisos (bloque 13).
// La ruta y la campana las conecta el bloque 9 en AppNavigationManager.
@Composable
fun NotificacionesRoute(
    onBack: () -> Unit,
    viewModel: NotificacionesViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()

    QNotificacionesPage(
        isLoading = uiState.cargando,
        errorMessage = uiState.error,
        notifications = uiState.notificaciones,
        onBack = onBack,
        onRetry = viewModel::cargar,
        onOpen = viewModel::onAbrir,
    )
}
