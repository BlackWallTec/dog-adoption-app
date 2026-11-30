package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.atoms.QTextLink
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QInfoMessage
import com.app.android.presentation.designsystem.molecules.QLabeledTextField
import com.app.android.presentation.designsystem.organisms.QTopBar
import com.app.android.presentation.designsystem.templates.QScreenScaffold
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Confirmar correo o recuperar contraseña (misma pantalla, cambia con [isRecovery]). Primero se pide el
 * código al correo; cuando [codeRequested] es true aparece el campo del código (y, al recuperar, la nueva
 * contraseña dos veces).
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QScreenScaffold, QTopBar, QCard, QLabeledTextField, QButton, QTextLink.
 * Reemplaza a: CorreoContent (CorreoScreen).
 */
@Composable
fun QCorreoPage(
    isRecovery: Boolean,
    email: String,
    code: String,
    newPassword: String,
    repeatPassword: String,
    codeRequested: Boolean,
    isLoading: Boolean,
    infoMessage: String?,
    errorMessage: String?,
    onEmailChange: (String) -> Unit,
    onCodeChange: (String) -> Unit,
    onNewPasswordChange: (String) -> Unit,
    onRepeatPasswordChange: (String) -> Unit,
    onRequestCode: () -> Unit,
    onConfirm: () -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val focus = LocalFocusManager.current
    val enabled = !isLoading

    QScreenScaffold(
        topBar = {
            QTopBar(
                title = if (isRecovery) "Recuperar contraseña" else "Confirmar correo",
                subtitle = if (isRecovery) "Te enviaremos un código a tu correo." else "Último paso para activar tu cuenta.",
                onBack = onCancel,
            )
        },
        modifier = modifier,
    ) {
        QText(
            text =
                if (isRecovery) {
                    "Solicita un código para elegir una nueva contraseña."
                } else {
                    "Escribe el código de seis dígitos que recibiste. Si no llegó, solicita otro."
                },
        )

        QCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(QSpacing.l)) {
                QLabeledTextField(
                    label = "Correo",
                    value = email,
                    onValueChange = onEmailChange,
                    placeholder = "tu@correo.com",
                    modifier = Modifier.fillMaxWidth().testTag("correo_email"),
                    leadingIcon = QIcons.Email,
                    enabled = enabled,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                )
                if (codeRequested) {
                    QLabeledTextField(
                        label = "Código",
                        value = code,
                        onValueChange = onCodeChange,
                        placeholder = "Seis dígitos",
                        modifier = Modifier.fillMaxWidth().testTag("correo_codigo"),
                        leadingIcon = QIcons.Hash,
                        enabled = enabled,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Next),
                    )
                    if (isRecovery) {
                        QLabeledTextField(
                            label = "Nueva contraseña",
                            value = newPassword,
                            onValueChange = onNewPasswordChange,
                            placeholder = "Tu nueva contraseña",
                            modifier = Modifier.fillMaxWidth().testTag("correo_password"),
                            leadingIcon = QIcons.Lock,
                            enabled = enabled,
                            isPassword = true,
                            keyboardOptions =
                                KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Next),
                        )
                        QLabeledTextField(
                            label = "Repetir contraseña",
                            value = repeatPassword,
                            onValueChange = onRepeatPasswordChange,
                            placeholder = "Repite tu nueva contraseña",
                            modifier = Modifier.fillMaxWidth().testTag("correo_repetida"),
                            leadingIcon = QIcons.Lock,
                            enabled = enabled,
                            isPassword = true,
                            keyboardOptions =
                                KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                        )
                    }
                }
            }
        }

        if (infoMessage != null) {
            QInfoMessage(text = infoMessage, icon = QIcons.Email)
        }
        if (errorMessage != null) {
            QErrorMessage(text = errorMessage)
        }

        if (codeRequested) {
            QButton(
                text = if (isRecovery) "Cambiar contraseña" else "Confirmar correo",
                onClick = {
                    focus.clearFocus()
                    onConfirm()
                },
                modifier = Modifier.testTag("correo_confirmar"),
                isLoading = isLoading,
                fillMaxWidth = true,
            )
            QTextLink(
                text = "Solicitar otro código",
                onClick = onRequestCode,
                modifier = Modifier.align(Alignment.CenterHorizontally).testTag("correo_enviar"),
                enabled = enabled,
            )
        } else {
            QButton(
                text = "Enviar código",
                onClick = {
                    focus.clearFocus()
                    onRequestCode()
                },
                modifier = Modifier.testTag("correo_enviar"),
                isLoading = isLoading,
                fillMaxWidth = true,
            )
        }

        // Cancelar siempre está disponible: también detiene lo que esté pendiente.
        QTextLink(
            text = "Cancelar y volver al login",
            onClick = onCancel,
            modifier = Modifier.align(Alignment.CenterHorizontally).testTag("correo_cancelar"),
        )
    }
}

@Composable
private fun PreviewCorreo(
    isRecovery: Boolean,
    codeRequested: Boolean,
    infoMessage: String? = null,
    errorMessage: String? = null,
) {
    QarinoTheme {
        QCorreoPage(
            isRecovery = isRecovery,
            email = "tu@correo.com",
            code = "",
            newPassword = "",
            repeatPassword = "",
            codeRequested = codeRequested,
            isLoading = false,
            infoMessage = infoMessage,
            errorMessage = errorMessage,
            onEmailChange = {},
            onCodeChange = {},
            onNewPasswordChange = {},
            onRepeatPasswordChange = {},
            onRequestCode = {},
            onConfirm = {},
            onCancel = {},
        )
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QCorreoPage - confirmar correo")
@Composable
private fun QCorreoPageConfirmPreview() =
    PreviewCorreo(isRecovery = false, codeRequested = true, infoMessage = "Te enviamos un código a tu correo.")

@Preview(showBackground = true, heightDp = 800, name = "QCorreoPage - recuperar (pedir código)")
@Composable
private fun QCorreoPageRecoverRequestPreview() = PreviewCorreo(isRecovery = true, codeRequested = false)

@Preview(showBackground = true, heightDp = 900, name = "QCorreoPage - recuperar (nueva contraseña)")
@Composable
private fun QCorreoPageRecoverPreview() =
    PreviewCorreo(isRecovery = true, codeRequested = true, errorMessage = "El código no es válido.")
