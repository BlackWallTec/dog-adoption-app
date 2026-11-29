package com.app.android.presentation.view.viewsPerfiles

import androidx.compose.runtime.Composable
import com.app.android.presentation.designsystem.pages.QCuentaPage
import com.app.android.presentation.designsystem.pages.QSesionPage
import com.app.android.presentation.viewmodel.viewModelPerfiles.SesionUiState

// ROUTE: muestra la cuenta con QCuentaPage; mientras se comprueba la sesión, usa QSesionPage.
@Composable
fun CuentaScreen(
    state: SesionUiState,
    onRetry: () -> Unit,
    onCatalog: () -> Unit,
    onLogout: () -> Unit,
    onLogin: () -> Unit,
) {
    // Mientras se revisa la sesión todavía no se muestran datos de la cuenta.
    if (state.comprobando) {
        InicioSesionScreen(state, onRetry, onCatalog)
        return
    }

    val sesion = state.sesion
    QCuentaPage(
        hasSession = sesion != null,
        accountType = sesion?.usuario?.rol.orEmpty(),
        // Sin sesión no se muestran datos anteriores.
        profile = if (sesion != null) state.perfil else null,
        isLoadingProfile = state.cargandoPerfil,
        isLoggingOut = state.cerrando,
        errorMessage = state.error,
        onRetry = onRetry,
        onCatalog = onCatalog,
        onLogout = onLogout,
        onLogin = onLogin,
    )
}

// Arranque de la app: "Comprobando tu sesión…" o error con Reintentar / Explorar sin cuenta.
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
