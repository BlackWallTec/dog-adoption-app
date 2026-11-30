package com.app.android.presentation.designsystem.pages

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QLoadingIndicator
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.atoms.QTextLink
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.templates.QCenteredTemplate
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Arranque: mientras [isChecking] muestra el logo y "Comprobando tu sesión…". Si falla, muestra el error
 * con Reintentar y la opción de explorar sin cuenta.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QCenteredTemplate, QLoadingIndicator, QErrorMessage, QButton, QTextLink.
 * Reemplaza a: InicioSesionScreen.
 */
@Composable
fun QSesionPage(
    isChecking: Boolean,
    errorMessage: String?,
    onRetry: () -> Unit,
    onExploreWithoutAccount: () -> Unit,
    modifier: Modifier = Modifier,
) {
    QCenteredTemplate(modifier = modifier) {
        if (isChecking) {
            QLoadingIndicator(contentDescription = "Comprobando tu sesión")
            QText(text = "Comprobando tu sesión…", color = QTheme.colors.textSecondary)
        } else {
            if (errorMessage != null) {
                QErrorMessage(text = errorMessage)
            }
            QButton(
                text = "Reintentar",
                onClick = onRetry,
                modifier = Modifier.testTag("sesion_reintentar"),
                fillMaxWidth = true,
            )
            QTextLink(text = "Explorar sin cuenta", onClick = onExploreWithoutAccount)
        }
    }
}

@Preview(showBackground = true, heightDp = 640, name = "QSesionPage - comprobando")
@Composable
private fun QSesionPageCheckingPreview() {
    QarinoTheme {
        QSesionPage(isChecking = true, errorMessage = null, onRetry = {}, onExploreWithoutAccount = {})
    }
}

@Preview(showBackground = true, heightDp = 640, name = "QSesionPage - error")
@Composable
private fun QSesionPageErrorPreview() {
    QarinoTheme {
        QSesionPage(
            isChecking = false,
            errorMessage = "No pudimos conectar con el servidor.",
            onRetry = {},
            onExploreWithoutAccount = {},
        )
    }
}
