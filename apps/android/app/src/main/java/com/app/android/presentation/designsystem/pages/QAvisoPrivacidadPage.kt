package com.app.android.presentation.designsystem.pages

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QButtonVariant
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QSection
import com.app.android.presentation.designsystem.organisms.QTopBar
import com.app.android.presentation.designsystem.templates.QScreenScaffold
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Aviso de privacidad integral.
 * - Modo lectura (onAccept == null): solo muestra el texto; la flecha atrás regresa.
 * - Modo aceptación (onAccept != null): se usa tras iniciar sesión cuando falta aceptar la
 *   versión vigente. Muestra "Acepto" y "No acepto" (cierra la sesión).
 */
@Composable
fun QAvisoPrivacidadPage(
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    onAccept: (() -> Unit)? = null,
    onReject: (() -> Unit)? = null,
    isLoading: Boolean = false,
    errorMessage: String? = null,
) {
    QScreenScaffold(
        topBar = {
            QTopBar(
                title = "Aviso de privacidad",
                subtitle = "Cómo cuidamos tus datos",
                onBack = if (onAccept == null) onBack else null,
            )
        },
        modifier = modifier,
        stickyAction =
            if (onAccept != null) {
                {
                    QButton(
                        text = "Acepto el aviso de privacidad",
                        onClick = onAccept,
                        modifier = Modifier.testTag("aviso_aceptar"),
                        isLoading = isLoading,
                        fillMaxWidth = true,
                    )
                }
            } else {
                null
            },
    ) {
        QText(text = AvisoPrivacidadTexto.ENCABEZADO, style = QTextStyle.Caption)

        AvisoPrivacidadTexto.INTEGRAL.forEach { seccion ->
            QSection(title = seccion.titulo) {
                seccion.parrafos.forEach { parrafo -> QText(text = parrafo) }
            }
        }

        if (errorMessage != null) QErrorMessage(text = errorMessage)

        if (onAccept != null && onReject != null) {
            QButton(
                text = "No acepto (cerrar sesión)",
                onClick = onReject,
                modifier = Modifier.testTag("aviso_rechazar"),
                variant = QButtonVariant.Destructive,
                enabled = !isLoading,
                fillMaxWidth = true,
            )
        }
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QAvisoPrivacidadPage - lectura")
@Composable
private fun QAvisoPrivacidadPagePreview() {
    QarinoTheme { QAvisoPrivacidadPage(onBack = {}) }
}

@Preview(showBackground = true, heightDp = 800, name = "QAvisoPrivacidadPage - aceptación")
@Composable
private fun QAvisoPrivacidadPageAceptarPreview() {
    QarinoTheme { QAvisoPrivacidadPage(onBack = {}, onAccept = {}, onReject = {}) }
}
