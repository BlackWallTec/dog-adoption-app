package com.app.android.presentation.designsystem.templates

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.R
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.theme.QSize
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Pantalla completa sin top bar ni nav bar, con el contenido centrado y el logo de Qariño arriba.
 * Sirve para estados de arranque: comprobando la sesión, error al restaurarla o permisos previos.
 *
 * Dueño: P4 (Templates).
 */
@Composable
fun QCenteredTemplate(
    modifier: Modifier = Modifier,
    showBrand: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier =
            modifier
                .fillMaxSize()
                .background(QTheme.colors.background)
                .safeDrawingPadding()
                .padding(horizontal = QSpacing.screenHorizontal, vertical = QSpacing.xxl),
        verticalArrangement = Arrangement.spacedBy(QSpacing.l, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (showBrand) {
            QBrandMark()
        }
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(QSpacing.l),
            horizontalAlignment = Alignment.CenterHorizontally,
            content = content,
        )
    }
}

/** Logo "qariño animal a.c. · labor con amor". Decorativo junto a un título, por eso con descripción corta. */
@Composable
fun QBrandMark(modifier: Modifier = Modifier) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        QText(text = "qariño animal a.c.", style = QTextStyle.Caption, color = QTheme.colors.textSecondary)
        Image(
            painter = painterResource(R.drawable.perfiles_brand_mark),
            contentDescription = "Qariño Animal, labor con amor",
            modifier = Modifier.height(QSize.buttonHeight),
        )
        QText(text = "labor con amor", style = QTextStyle.Caption, color = QTheme.colors.textSecondary)
    }
}

@Preview(showBackground = true, heightDp = 640, name = "QCenteredTemplate")
@Composable
private fun QCenteredTemplatePreview() {
    QarinoTheme {
        QCenteredTemplate {
            QText(text = "Conectar con el refugio", style = QTextStyle.SectionTitle)
            QText(text = "Texto de ejemplo para revisar el centrado.")
            QButton(text = "Continuar", onClick = {}, fillMaxWidth = true)
        }
    }
}
