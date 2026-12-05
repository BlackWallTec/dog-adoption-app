package com.app.android.presentation.designsystem.atoms

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.theme.QElevation
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QShapes
import com.app.android.presentation.designsystem.theme.QSize
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Botón flotante con ícono y texto.
 *
 * Dueño: P1 (Átomos).
 * Usa (obligatorio): QIcon, QText.
 */
@Composable
fun QFloatingButton(
    text: String,
    icon: ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = QTheme.colors
    ExtendedFloatingActionButton(
        onClick = onClick,
        modifier = modifier,
        shape = QShapes.pill,
        containerColor = colors.action,
        contentColor = colors.onAction,
        elevation = FloatingActionButtonDefaults.elevation(defaultElevation = QElevation.bar),
    ) {
        QIcon(icon = icon, contentDescription = null, tint = colors.onAction, size = QSize.iconSmall)
        Spacer(modifier = Modifier.width(QSpacing.s))
        QText(text = text, style = QTextStyle.Button, color = colors.onAction, maxLines = 1)
    }
}

@Preview(showBackground = true, name = "QFloatingButton")
@Composable
private fun QFloatingButtonPreview() {
    QarinoTheme {
        QFloatingButton(
            text = "Filtrar",
            icon = QIcons.Filter,
            onClick = {},
            modifier = Modifier.padding(QSpacing.l),
        )
    }
}