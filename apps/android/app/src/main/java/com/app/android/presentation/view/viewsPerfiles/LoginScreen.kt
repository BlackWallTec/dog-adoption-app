package com.app.android.presentation.view.viewsPerfiles

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.domain.entities.entitiesPerfiles.Sesion
import com.app.android.presentation.designsystem.pages.QLoginPage
import com.app.android.presentation.viewmodel.viewModelPerfiles.LoginViewModel

// ROUTE: conecta LoginViewModel con la página QLoginPage.
@Composable
fun LoginScreen(
    onBackToCatalog: () -> Unit,
    onExploreWithoutAccount: () -> Unit,
    onRegister: () -> Unit,
    onAuthenticated: (Sesion) -> Unit,
    onRecoverPassword: (String) -> Unit = {},
    onConfirmEmail: (String) -> Unit = {},
    viewModel: LoginViewModel = hiltViewModel(),
) {
    // Observa el estado solo mientras la pantalla está activa.
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    // Cuando llega la sesión, se consume (para no navegar dos veces) y se avisa a la navegación.
    LaunchedEffect(state.sesionLista) {
        state.sesionLista?.let { sesion ->
            viewModel.consumirSesion()
            onAuthenticated(sesion)
        }
    }

    // Toda salida de la pantalla cancela primero el login pendiente.
    val salir: (() -> Unit) -> Unit = { destino ->
        viewModel.cancelLogin()
        destino()
    }

    BackHandler { salir(onBackToCatalog) }

    QLoginPage(
        email = state.email,
        password = state.password,
        emailError = state.emailError,
        passwordError = state.passwordError,
        errorMessage = state.error,
        showPendingConfirmation = state.correoPendiente,
        isLoading = state.isLoading,
        onEmailChange = viewModel::onEmailChange,
        onPasswordChange = viewModel::onPasswordChange,
        onLogin = viewModel::login,
        onBack = { salir(onBackToCatalog) },
        onRegister = { salir(onRegister) },
        onRecoverPassword = { salir { onRecoverPassword(state.email) } },
        onConfirmEmail = { salir { onConfirmEmail(state.email) } },
        onExploreWithoutAccount = { salir(onExploreWithoutAccount) },
    )
}
