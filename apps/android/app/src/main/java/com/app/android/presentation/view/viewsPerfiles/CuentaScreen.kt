package com.app.android.presentation.view.viewsPerfiles

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.app.android.presentation.designsystem.organisms.QConfirmDialog
import com.app.android.presentation.designsystem.pages.QCuentaPage
import com.app.android.presentation.designsystem.pages.QSesionPage
import com.app.android.presentation.viewmodel.viewModelPerfiles.SesionUiState
import androidx.compose.ui.platform.LocalUriHandler
import com.app.android.presentation.util.EnlacesLegales

@Composable
fun CuentaScreen(
    state: SesionUiState,
    onRetry: () -> Unit,
    onCatalog: () -> Unit,
    onLogout: () -> Unit,
    onLogin: () -> Unit,
    onDelete: () -> Unit,
    onNavSelect: (Int) -> Unit = {},
    onBack: (() -> Unit)? = null,
) {
    if (state.comprobando) {
        InicioSesionScreen(state, onRetry, onCatalog)
        return
    }

    val sesion = state.sesion
    val uriHandler = LocalUriHandler.current
    var mostrarConfirmacion by remember(sesion?.usuario?.id) { mutableStateOf(false) }
    val puedeEliminar =
        sesion?.usuario?.rol == "Cliente" && !state.cerrando && !state.eliminando

    QCuentaPage(
        hasSession = sesion != null,
        accountType = sesion?.usuario?.rol.orEmpty(),
        profile = if (sesion != null) state.perfil else null,
        isLoadingProfile = state.cargandoPerfil,
        isLoggingOut = state.cerrando,
        errorMessage = state.error,
        onRetry = onRetry,
        onCatalog = onCatalog,
        onLogout = onLogout,
        onLogin = onLogin,
        isDeletingAccount = state.eliminando,
        onDeleteAccount = { mostrarConfirmacion = true },
        onBack = onBack,
        onTabSelected = { onNavSelect(it.ordinal) },
        onPrivacyClick = { uriHandler.openUri(EnlacesLegales.AVISO_PRIVACIDAD) }
    )

    if (mostrarConfirmacion && puedeEliminar) {
        QConfirmDialog(
            title = "¿Eliminar tu cuenta?",
            description = "Se borrarán tus datos, solicitudes y documentos. Si ya tienes una factura (CFDI), " + "conservamos solo ese registro fiscal, sin tus datos de contacto. " + "Esta acción es PERMANENTE.",
            confirmText = "Eliminar",
            dismissText = "Cancelar",
            destructive = true,
            onConfirm = {
                mostrarConfirmacion = false
                onDelete()
            },
            onDismiss = { mostrarConfirmacion = false },
        )
    }
}

@Composable
fun InicioSesionScreen(
    state: SesionUiState,
    onRetry: () -> Unit,
    onGuest: () -> Unit,
) {
    QSesionPage(
        isChecking = state.comprobando,
        errorMessage = state.error,
        onRetry = onRetry,
        onExploreWithoutAccount = onGuest,
    )
}
