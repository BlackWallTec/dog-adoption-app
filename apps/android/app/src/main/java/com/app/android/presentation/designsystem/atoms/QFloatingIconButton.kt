package com.app.android.presentation.designsystem.atoms

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.unit.dp
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QShapes
import com.app.android.presentation.designsystem.theme.QSize
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Botón flotante squircle (cuadrado de esquinas suaves, QShapes.squircle), sin sombra, solo con ícono (sin texto), verde (positive / onPositive). Mide lo mismo que un
 * QButton regular (QSize.buttonHeight) para alinearse con él. [contentDescription] es obligatorio porque
 * no tiene texto visible.
 *
 * Dueño: P1 (Átomos).
 * Usa (obligatorio): QIcon.
 */
@Composable
fun QFloatingIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = QTheme.colors
    FloatingActionButton(
        onClick = onClick,
        modifier = modifier.size(QSize.buttonHeight).semantics { this.contentDescription = contentDescription },
        shape = QShapes.squircle,
        containerColor = colors.positive,
        contentColor = colors.onPositive,
        // Sin sombra: plano, solo el color verde.
        elevation =
            FloatingActionButtonDefaults.elevation(
                defaultElevation = 0.dp,
                pressedElevation = 0.dp,
                focusedElevation = 0.dp,
                hoveredElevation = 0.dp,
            ),
    ) {
        QIcon(icon = icon, contentDescription = null, tint = colors.onPositive, size = QSize.icon)
    }
}

@Preview(showBackground = true, name = "QFloatingIconButton")
@Composable
private fun QFloatingIconButtonPreview() {
    QarinoTheme {
        QFloatingIconButton(
            icon = QIcons.Share,
            contentDescription = "Compartir",
            onClick = {},
            modifier = Modifier.padding(QSpacing.l),
        )
    }
}
