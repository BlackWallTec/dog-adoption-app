// Archivo generado para el rediseño Qariño Animal. Ver CONTRATO.md.
package com.app.android.presentation.designsystem.organisms

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QButtonVariant
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QIconButton
import com.app.android.presentation.designsystem.atoms.QTag
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.molecules.QCapacity
import com.app.android.presentation.designsystem.molecules.QIconLabel
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.ui.graphics.Color

/**
 * Tarjeta de programa de voluntariado: QTag(tipo) + chevron arriba; título (Title); fecha, hora y lugar con
 * QIconLabel; cupo con QCapacity. Toda la tarjeta llama onClick: desde la tarjeta NO se puede inscribir, para
 * hacerlo hay que entrar al detalle. Si el programa ya comenzó (started) muestra el reloj con "Ya comenzó" en
 * rojo. Solo si el usuario está inscrito (enrolled) y puede cancelar (onCancel != null) aparece el botón de
 * cancelar inscripción; su texto y estado se pueden cambiar (cancelText, cancelEnabled) para "Cancelando…".
 *
 * Dueño: P3 (Organismos).
 * Usa (obligatorio): QCard, QTag, QIconButton, QText, QIconLabel, QCapacity, QButton.
 * Reemplaza a: TarjetaVoluntariado, TarjetaFechaLugar.
 */
@Composable
fun QProgramCard(
    type: String,
    title: String,
    date: String,
    time: String,
    location: String,
    capacityText: String,
    capacityProgress: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    isFull: Boolean = false,
    started: Boolean = false,
    enrolled: Boolean = false,
    onCancel: (() -> Unit)? = null,
    cancelText: String = "Cancelar inscripción",
    cancelEnabled: Boolean = true,
) {
    val colors = QTheme.colors
    QCard(
        modifier = modifier.fillMaxWidth(),
        onClick = onClick,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(QSpacing.s)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(modifier = Modifier.weight(1f)){
                    QTag(text = type)
                }
                QIconButton(
                    icon = QIcons.ChevronRight,
                    contentDescription = "Ver detalles del programa",
                    onClick = onClick,
                )
            }
            QText(
                text = title,
                style = QTextStyle.Title,
                maxLines = 3,
                modifier = Modifier.semantics { heading() },
            )
            Column(verticalArrangement = Arrangement.spacedBy(QSpacing.xs)) {
                QIconLabel(
                    icon = QIcons.Calendar,
                    text = date,
                    iconTint = colors.textSecondary,
                )
                QIconLabel(
                    icon = QIcons.Clock,
                    text = if (started) time + " (Ya comenzó)" else time,
                    iconTint = if (started) colors.error else colors.textSecondary,
                    textColor = if (started) colors.error else Color.Unspecified,
                )
            }
            QCapacity(
                text = capacityText,
                progress = capacityProgress,
                isFull = isFull,
            )
            if (enrolled && onCancel != null) {
                QButton(
                    text = cancelText,
                    onClick = onCancel,
                    variant = QButtonVariant.Destructive,
                    enabled = cancelEnabled,
                    fillMaxWidth = true,
                )
            }
        }
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFF3EEDF, name = "QProgramCard - estados")
@Composable
private fun QProgramCardPreview() {
    QarinoTheme {
        Column(
            modifier = Modifier.fillMaxWidth().padding(QSpacing.l),
            verticalArrangement = Arrangement.spacedBy(QSpacing.m),
        ) {
            QProgramCard(
                type = "Voluntariado",
                title = "Paseos y socialización de fin de semana",
                date = "Dom. 15 nov. 2026",
                time = "09:00 – 14:00 h",
                location = "Refugio Qariño · Querétaro",
                capacityText = "25 lugares disponibles",
                capacityProgress = 0f,
                onClick = {},
            )
            QProgramCard(
                type = "Paseo",
                title = "Limpieza de instalaciones",
                date = "Sáb. 21 nov. 2026",
                time = "10:00 – 12:00 h",
                location = "Refugio Principal",
                capacityText = "0 lugares disponibles",
                capacityProgress = 1f,
                isFull = true,
                onClick = {},
            )
            QProgramCard(
                type = "Voluntariado",
                title = "Programa que ya comenzó",
                date = "Dom. 15 nov. 2026",
                time = "09:00 – 11:00 h",
                location = "Refugio Principal",
                capacityText = "20 lugares disponibles",
                capacityProgress = 0.2f,
                started = true,
                onClick = {},
            )
            QProgramCard(
                type = "Voluntariado",
                title = "Ya estás inscrito",
                date = "Dom. 22 nov. 2026",
                time = "09:00 – 11:00 h",
                location = "Refugio Principal",
                capacityText = "13 lugares disponibles",
                capacityProgress = 0.48f,
                enrolled = true,
                onClick = {},
                onCancel = {},
            )
            QProgramCard(
                type = "Voluntariado",
                title = "Cancelando inscripción",
                date = "Dom. 22 nov. 2026",
                time = "09:00 – 11:00 h",
                location = "Refugio Principal",
                capacityText = "13 lugares disponibles",
                capacityProgress = 0.48f,
                enrolled = true,
                onClick = {},
                onCancel = {},
                cancelText = "Cancelando…",
                cancelEnabled = false,
            )
        }
    }
}
