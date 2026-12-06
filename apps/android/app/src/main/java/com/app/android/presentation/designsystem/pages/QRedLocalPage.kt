package com.app.android.presentation.designsystem.pages

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.templates.QCenteredTemplate
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Solo en debug con Android 17+: pide el permiso de red local para hablar con el backend de desarrollo.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QCenteredTemplate, QText, QButton.
 * Reemplaza a: la pantalla dentro de LocalBackendAccess.
 */
@Composable
fun QRedLocalPage(
    onAllow: () -> Unit,
    modifier: Modifier = Modifier,
) {
    QCenteredTemplate(modifier = modifier) {
        QText(text = "Conectar con el refugio", style = QTextStyle.SectionTitle, textAlign = TextAlign.Center)
        QText(
            text = "Para esta prueba necesitamos conectarnos al servidor del refugio en tu red local.",
            textAlign = TextAlign.Center,
        )
        QButton(text = "Permitir conexión", onClick = onAllow, fillMaxWidth = true)
    }
}

@Preview(showBackground = true, heightDp = 640, name = "QRedLocalPage")
@Composable
private fun QRedLocalPagePreview() {
    QarinoTheme {
        QRedLocalPage(onAllow = {})
    }
}
