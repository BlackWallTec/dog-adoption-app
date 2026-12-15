// Archivo generado para el rediseño Qariño Animal. Ver CONTRATO.md.
package com.app.android.presentation.designsystem.organisms

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QFilterChipGroup
import com.app.android.presentation.designsystem.molecules.QLabeledSelectField
import com.app.android.presentation.designsystem.molecules.QSectionHeader
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Bloque "Filtrar Programa": encabezado de seccion, selectores de fecha (inicio/limite) y hora (inicio/fin)
 * en filas de 2 columnas iguales, botones Limpiar y Aplicar filtros del mismo ancho y mensaje de error
 * opcional. Los selectores solo avisan con su onClick; quien lo usa abre los pickers.
 *
 * Si se pasan dateOptions, la fecha se elige con badges (por ejemplo Hoy, Mañana, 7 dias, 14 dias, Otra…).
 * Ningun badge seleccionado = sin filtro de fecha. Los selectores de fecha siempre se ven, pero solo se
 * pueden usar cuando dateRangeEnabled es true (por ejemplo, al elegir "Otra…").
 *
 * Cada selector puede mostrar su propio error (fromDateError, toDateError, fromTimeError, toTimeError).
 * errorText queda como error general, debajo de los botones.
 *
 * Dueño: P3 (Organismos).
 * Usa (obligatorio): QSectionHeader, QText, QFilterChipGroup, QLabeledSelectField, QButton, QErrorMessage.
 * Reemplaza a: FiltrosProgramasPanel, FilterActionBar.
 */
@Composable
fun QDateTimeFilterPanel(
    fromDate: String?,
    toDate: String?,
    fromTime: String?,
    toTime: String?,
    onFromDateClick: () -> Unit,
    onToDateClick: () -> Unit,
    onFromTimeClick: () -> Unit,
    onToTimeClick: () -> Unit,
    onClear: () -> Unit,
    onApply: () -> Unit,
    modifier: Modifier = Modifier,
    title: String = "Filtrar Programa",
    description: String = "Selecciona las fechas y el horario de tu preferencia.",
    errorText: String? = null,
    fromDateError: String? = null,
    toDateError: String? = null,
    fromTimeError: String? = null,
    toTimeError: String? = null,
    dateOptions: List<String> = emptyList(),
    selectedDateOption: Int? = null,
    onDateOptionClick: (Int) -> Unit = {},
    dateRangeEnabled: Boolean = true,
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(QSpacing.m),
    ) {
        QSectionHeader(
            title = title,
            subtitle = description,
        )
        Column(verticalArrangement = Arrangement.spacedBy(QSpacing.s)) {
            if (dateOptions.isNotEmpty()) {
                QText(text = "Fecha (opcional):", style = QTextStyle.BodyStrong)
                QFilterChipGroup(
                    options = dateOptions,
                    selectedIndices = setOfNotNull(selectedDateOption),
                    onToggle = onDateOptionClick,
                )
            } else {
                QText(text = "Día:", style = QTextStyle.BodyStrong)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(QSpacing.s)) {
                QLabeledSelectField(
                    label = "Fecha de inicio",
                    value = fromDate,
                    onClick = onFromDateClick,
                    modifier = Modifier.weight(1f),
                    errorText = fromDateError,
                    enabled = dateRangeEnabled,
                )
                QLabeledSelectField(
                    label = "Fecha límite",
                    value = toDate,
                    onClick = onToDateClick,
                    modifier = Modifier.weight(1f),
                    errorText = toDateError,
                    enabled = dateRangeEnabled,
                )
            }
            QText(text = "Hora:", style = QTextStyle.BodyStrong)
            Row(horizontalArrangement = Arrangement.spacedBy(QSpacing.s)) {
                QLabeledSelectField(
                    label = "Hora de inicio",
                    value = fromTime,
                    onClick = onFromTimeClick,
                    modifier = Modifier.weight(1f),
                    errorText = fromTimeError,
                )
                QLabeledSelectField(
                    label = "Hora de fin",
                    value = toTime,
                    onClick = onToTimeClick,
                    modifier = Modifier.weight(1f),
                    errorText = toTimeError,
                )
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(QSpacing.s)) {
            QButton(
                text = "Limpiar",
                onClick = onClear,
                fillMaxWidth = true,
                modifier = Modifier.weight(1f),
            )
            QButton(
                text = "Aplicar filtros",
                onClick = onApply,
                fillMaxWidth = true,
                modifier = Modifier.weight(1f),
            )
        }
        if (errorText != null) {
            QErrorMessage(text = errorText)
        }
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFF3EEDF, name = "QDateTimeFilterPanel - estados")
@Composable
private fun QDateTimeFilterPanelPreview() {
    QarinoTheme {
        Column(
            modifier = Modifier.fillMaxWidth().padding(QSpacing.l),
            verticalArrangement = Arrangement.spacedBy(QSpacing.xxl),
        ) {
            QDateTimeFilterPanel(
                fromDate = null,
                toDate = null,
                fromTime = null,
                toTime = null,
                onFromDateClick = {},
                onToDateClick = {},
                onFromTimeClick = {},
                onToTimeClick = {},
                onClear = {},
                onApply = {},
            )
            QDateTimeFilterPanel(
                fromDate = null,
                toDate = null,
                fromTime = null,
                toTime = null,
                onFromDateClick = {},
                onToDateClick = {},
                onFromTimeClick = {},
                onToTimeClick = {},
                onClear = {},
                onApply = {},
                dateOptions = listOf("Hoy", "Mañana", "7 días", "14 días", "Otra…"),
                selectedDateOption = 2,
                dateRangeEnabled = false,
            )
            QDateTimeFilterPanel(
                fromDate = "Dom. 15 nov. 2026",
                toDate = "Dom. 22 nov. 2026",
                fromTime = "09:00",
                toTime = "14:00",
                onFromDateClick = {},
                onToDateClick = {},
                onFromTimeClick = {},
                onToTimeClick = {},
                onClear = {},
                onApply = {},
                errorText = "La fecha final debe ser posterior a la inicial.",
            )
            QDateTimeFilterPanel(
                fromDate = "22/11/2026",
                toDate = null,
                fromTime = null,
                toTime = "08:00",
                onFromDateClick = {},
                onToDateClick = {},
                onFromTimeClick = {},
                onToTimeClick = {},
                onClear = {},
                onApply = {},
                toDateError = "Elige una fecha final.",
                fromTimeError = "Elige una hora inicial.",
            )
        }
    }
}