package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QDivider
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.atoms.QTextLink
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QInfoMessage
import com.app.android.presentation.designsystem.molecules.QLabeledTextField
import com.app.android.presentation.designsystem.organisms.QTopBar
import com.app.android.presentation.designsystem.templates.QBrandMark
import com.app.android.presentation.designsystem.templates.QScreenScaffold
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Iniciar sesión: correo y contraseña, acceso a recuperar contraseña, a continuar la confirmación de un
 * correo pendiente, a crear cuenta y a explorar el catálogo sin cuenta.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QScreenScaffold, QTopBar, QCard, QLabeledTextField, QButton, QTextLink.
 * Reemplaza a: LoginContent (LoginScreen).
 */
@Composable
fun QLoginPage(
    email: String,
    password: String,
    emailError: String?,
    passwordError: String?,
    errorMessage: String?,
    showPendingConfirmation: Boolean,
    isLoading: Boolean,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onLogin: () -> Unit,
    onBack: () -> Unit,
    onRegister: () -> Unit,
    onRecoverPassword: () -> Unit,
    onConfirmEmail: () -> Unit,
    onExploreWithoutAccount: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val focus = LocalFocusManager.current
    val submit = {
        focus.clearFocus()
        onLogin()
    }

    QScreenScaffold(
        topBar = {
            QTopBar(
                title = "Iniciar sesión",
                subtitle = "Tu próxima historia de cariño empieza aquí.",
                onBack = onBack,
            )
        },
        modifier = modifier,
    ) {
        QBrandMark(modifier = Modifier.align(Alignment.CenterHorizontally))

        QText(text = "¡Bienvenido!", style = QTextStyle.SectionTitle)

        QCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(QSpacing.l)) {
                QLabeledTextField(
                    label = "Correo",
                    value = email,
                    onValueChange = onEmailChange,
                    placeholder = "tu@correo.com",
                    modifier = Modifier.fillMaxWidth().testTag("login_email"),
                    leadingIcon = QIcons.Email,
                    errorText = emailError,
                    enabled = !isLoading,
                    keyboardOptions =
                        KeyboardOptions(
                            keyboardType = KeyboardType.Email,
                            imeAction = ImeAction.Next,
                            autoCorrectEnabled = false,
                        ),
                )
                QLabeledTextField(
                    label = "Contraseña",
                    value = password,
                    onValueChange = onPasswordChange,
                    placeholder = "Tu contraseña",
                    modifier = Modifier.fillMaxWidth().testTag("login_password"),
                    leadingIcon = QIcons.Lock,
                    errorText = passwordError,
                    enabled = !isLoading,
                    isPassword = true,
                    keyboardOptions =
                        KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            imeAction = ImeAction.Done,
                            autoCorrectEnabled = false,
                        ),
                )
            }
            QTextLink(
                text = "¿Olvidaste tu contraseña?",
                onClick = onRecoverPassword,
                modifier = Modifier.align(Alignment.End).testTag("login_recuperar"),
                enabled = !isLoading,
            )
        }

        if (errorMessage != null) {
            QErrorMessage(text = errorMessage)
        }

        // El registro inicia la confirmación; este acceso solo permite retomar una cuenta pendiente.
        if (showPendingConfirmation) {
            QInfoMessage(
                text = "Tu cuenta ya está creada. Completa la confirmación de tu correo.",
                icon = QIcons.Email,
            )
            QTextLink(
                text = "Continuar confirmación",
                onClick = onConfirmEmail,
                modifier = Modifier.align(Alignment.CenterHorizontally).testTag("login_confirmar_correo"),
                trailingIcon = QIcons.ChevronRight,
                enabled = !isLoading,
            )
        }

        QButton(
            text = "Iniciar sesión",
            onClick = submit,
            modifier = Modifier.testTag("login_submit"),
            isLoading = isLoading,
            fillMaxWidth = true,
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            QText(text = "¿Aún no tienes cuenta?", color = QTheme.colors.textSecondary)
            QTextLink(text = "Regístrate", onClick = onRegister, enabled = !isLoading)
        }

        QDivider()

        QTextLink(
            text = "Explorar sin cuenta",
            onClick = onExploreWithoutAccount,
            modifier = Modifier.align(Alignment.CenterHorizontally).testTag("login_guest"),
            trailingIcon = QIcons.Paw,
        )
        QText(
            text = "Conoce a nuestros peludos sin registrarte.",
            modifier = Modifier.fillMaxWidth(),
            style = QTextStyle.Caption,
            color = QTheme.colors.textSecondary,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
private fun PreviewLogin(
    emailError: String? = null,
    errorMessage: String? = null,
    pending: Boolean = false,
    isLoading: Boolean = false,
) {
    QarinoTheme {
        QLoginPage(
            email = "tu@correo.com",
            password = "secreto",
            emailError = emailError,
            passwordError = null,
            errorMessage = errorMessage,
            showPendingConfirmation = pending,
            isLoading = isLoading,
            onEmailChange = {},
            onPasswordChange = {},
            onLogin = {},
            onBack = {},
            onRegister = {},
            onRecoverPassword = {},
            onConfirmEmail = {},
            onExploreWithoutAccount = {},
        )
    }
}

@Preview(showBackground = true, heightDp = 900, name = "QLoginPage")
@Composable
private fun QLoginPagePreview() = PreviewLogin()

@Preview(showBackground = true, heightDp = 900, name = "QLoginPage - errores y correo pendiente")
@Composable
private fun QLoginPageErrorPreview() =
    PreviewLogin(
        emailError = "Ingresa un correo válido.",
        errorMessage = "Correo o contraseña incorrectos.",
        pending = true,
    )

@Preview(showBackground = true, heightDp = 900, name = "QLoginPage - cargando")
@Composable
private fun QLoginPageLoadingPreview() = PreviewLogin(isLoading = true)
