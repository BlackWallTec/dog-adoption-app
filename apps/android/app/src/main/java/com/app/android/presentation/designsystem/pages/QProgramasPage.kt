package com.app.android.presentation.designsystem.pages

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Context
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.domain.entities.entitiesVoluntariado.ErroresFiltrosProgramas
import com.app.android.domain.entities.entitiesVoluntariado.FiltrosProgramas
import com.app.android.presentation.designsystem.atoms.QFloatingButton
import com.app.android.presentation.designsystem.molecules.QInfoMessage
import com.app.android.presentation.designsystem.organisms.QConfirmDialog
import com.app.android.presentation.designsystem.organisms.QDateTimeFilterPanel
import com.app.android.presentation.designsystem.organisms.QProgramCard
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QMainTabTemplate
import com.app.android.presentation.designsystem.templates.QStateContent
import com.app.android.presentation.designsystem.theme.QarinoTheme
import com.app.android.presentation.viewmodel.viewModelVoluntariado.AccionPrograma
import com.app.android.presentation.viewmodel.viewModelVoluntariado.FiltrosProgramasUiState
import com.app.android.presentation.viewmodel.viewModelVoluntariado.ProgramaUi
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

//imports de fixes
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.saveable.rememberSaveable
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QShapes
import com.app.android.presentation.designsystem.theme.QSize
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTheme


private val DATE_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy")
private val TIME_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")
private val ZONA_REFUGIO: ZoneId = ZoneId.of("America/Mexico_City")
private const val DEFAULT_PICKER_HOUR = 9

// Opciones rapidas de filtro de fecha.
private enum class DatePreset(
    val label: String,
) {
    Today("Hoy"),
    Tomorrow("Mañana"),
    Next7Days("7 días"),
    Next14Days("14 días"),
    Custom("Otra…"),
}

// Rango (desde, hasta) de cada opcion; "Otra…" no tiene rango fijo, lo eligen los usuarios.
private fun DatePreset.range(today: LocalDate): Pair<LocalDate, LocalDate>? =
    when (this) {
        DatePreset.Today -> today to today
        DatePreset.Tomorrow -> today.plusDays(1) to today.plusDays(1)
        DatePreset.Next7Days -> today to today.plusDays(6)
        DatePreset.Next14Days -> today to today.plusDays(13)
        DatePreset.Custom -> null
    }

// Que opcion corresponde a las fechas ya elegidas (null = sin filtro de fecha).
private fun FiltrosProgramas.datePreset(today: LocalDate): DatePreset? {
    if (fechaDesde == null && fechaHasta == null) return null
    return DatePreset.entries.firstOrNull { preset ->
        preset.range(today) == (fechaDesde to fechaHasta)
    } ?: DatePreset.Custom
}

/**
 * Catálogo de programas de voluntariado (pestaña Ayudar): muestra una lista de programas. panel para filtrar por
 * fecha y hora (chips de fecha rapida Hoy, Mañana, 7 dias, 14 dias y Otra…; con Otra… se habilitan los
 * selectores nativos de fecha, y la hora siempre usa su selector) y la lista de QProgramCard. El panel solo se
 * muestra cuando la lista ya cargó. Si los filtros no encuentran nada, ofrece limpiarlos. Las tarjetas ya no
 * permiten inscribirse: para eso se entra al detalle (onProgramClick). Cancelar una inscripción (solo si ya
 * estás inscrito) pide confirmación en un diálogo antes de llamar a onCancel. `message` muestra un aviso
 * (por ejemplo "Inscripción cancelada") arriba de la lista.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QMainTabTemplate, QDateTimeFilterPanel, QProgramCard, QStateContent.
 * Reemplaza a: ProgramasPage (ProgramasScreen).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QProgramasPage(
    isLoading: Boolean,
    errorMessage: String?,
    programs: List<ProgramaUi>,
    filters: FiltrosProgramasUiState,
    onFiltersChange: (FiltrosProgramas) -> Unit,
    onApplyFilters: () -> Boolean,
    onClearFilters: () -> Unit,
    onRetry: () -> Unit,
    onProgramClick: (programId: String) -> Unit,
    onCancel: (programId: String) -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
    message: String? = null,
) {
    val context = LocalContext.current
    val selected = filters.seleccionados
    val noMatches = filters.sinCoincidencias
    val errors = filters.errores
    var filtersVisible by rememberSaveable { mutableStateOf(false) }
    // true cuando el usuario eligio "Otra…": habilita los selectores aunque aun no haya fechas.
    var customDateSelected by rememberSaveable { mutableStateOf(false) }
    val today = LocalDate.now(ZONA_REFUGIO)
    val selectedPreset = if (customDateSelected) DatePreset.Custom else selected.datePreset(today)
    // Programa que espera confirmación para cancelar (null = diálogo cerrado).
    var programToCancel by remember { mutableStateOf<ProgramaUi?>(null) }

    QMainTabTemplate(
        title = "Programas",
        subtitle = "Elige un programa de voluntariado para ayudar a los perritos de Qariño.",
        selectedTab = QTab.Ayudar,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
        // El scroll lo maneja el Box de abajo para poder poner el botón de filtros flotando encima.
        scrollable = false,
    ) {
        val showFilterButton = !isLoading && errorMessage == null
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    // Espacio extra abajo para que el botón flotante no tape la última tarjeta.
                    .then(
                        if (showFilterButton) Modifier.padding(bottom = QSize.buttonHeight + QSpacing.xxl) else Modifier,
                    ),
            verticalArrangement = Arrangement.spacedBy(QSpacing.l),
        ) {
        if (message != null) {
            QInfoMessage(text = message)
        }

        QStateContent(
            isLoading = isLoading,
            errorMessage = errorMessage,
            onRetry = onRetry,
            isEmpty = programs.isEmpty() || noMatches,
            emptyMessage =
                if (noMatches) "No hay programas en esas fechas u horario." else "No hay programas disponibles por ahora.",
            emptyActionText = if (noMatches) "Limpiar filtros" else null,
            onEmptyAction = if (noMatches) onClearFilters else null,
        ) {
            programs.forEach { program ->
                ProgramItem(
                    program = program,
                    onClick = { onProgramClick(program.id) },
                    onCancel = { programToCancel = program },
                )
            }
        }
        }

        // Flotante a la derecha; solo cuando la lista ya cargó y no hubo error.
        if (showFilterButton) {
            QFloatingButton(
                text = if (filters.aplicados == FiltrosProgramas()) "Filtrar" else "Editar filtros",
                icon = QIcons.Filter,
                onClick = {
                    onFiltersChange(filters.aplicados)
                    customDateSelected = filters.aplicados.datePreset(today) == DatePreset.Custom
                    filtersVisible = true
                },
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(bottom = QSpacing.l),
            )
        }
        }
    }
    if (filtersVisible && !isLoading && errorMessage == null){
        ModalBottomSheet(
            onDismissRequest = {
                onFiltersChange(filters.aplicados)
                customDateSelected = filters.aplicados.datePreset(today) == DatePreset.Custom
                filtersVisible = false
            },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            shape = QShapes.large,
            containerColor = QTheme.colors.surface,
        ){
            QDateTimeFilterPanel(
                fromDate = selected.fechaDesde?.format(DATE_FORMAT),
                toDate = selected.fechaHasta?.format(DATE_FORMAT),
                fromTime = selected.horaDesde?.format(TIME_FORMAT),
                toTime = selected.horaHasta?.format(TIME_FORMAT),
                onFromDateClick = {
                    pickDate(context, selected.fechaDesde){
                        onFiltersChange(selected.copy(fechaDesde = it))
                    }
                },
                onToDateClick = {
                    pickDate(context, selected.fechaHasta){
                        onFiltersChange(selected.copy(fechaHasta = it))
                    }
                },
                onFromTimeClick = {
                    pickTime(context, selected.horaDesde){
                        onFiltersChange(selected.copy(horaDesde = it))
                    }
                },
                onToTimeClick = {
                    pickTime(context, selected.horaHasta){
                        onFiltersChange(selected.copy(horaHasta = it))
                    }
                },
                onClear = {
                    customDateSelected = false
                    onClearFilters()
                },
                dateOptions = DatePreset.entries.map { it.label },
                selectedDateOption = selectedPreset?.ordinal,
                onDateOptionClick = { index ->
                    val preset = DatePreset.entries[index]
                    when {
                        // Tocar la opcion ya elegida la quita: sin filtro de fecha.
                        preset == selectedPreset -> {
                            customDateSelected = false
                            onFiltersChange(selected.copy(fechaDesde = null, fechaHasta = null))
                        }

                        // "Otra…" habilita los selectores de fecha y conserva las fechas que ya hubiera.
                        preset == DatePreset.Custom -> {
                            customDateSelected = true
                        }

                        else -> {
                            customDateSelected = false
                            preset.range(today)?.let { (from, to) ->
                                onFiltersChange(selected.copy(fechaDesde = from, fechaHasta = to))
                            }
                        }
                    }
                },
                // Los selectores de fecha siempre se ven (con el rango del badge elegido), pero solo se editan con "Otra…".
                dateRangeEnabled = selectedPreset == DatePreset.Custom,
                description = "Las fechas y el horario son opcionales.",
                onApply = {
                    if (onApplyFilters()) {
                        filtersVisible=false
                    }
                },
                modifier= Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = QSpacing.screenHorizontal)
                    .padding(bottom=QSpacing.xl),
                fromDateError=errors.fechaDesde,
                toDateError=errors.fechaHasta,
                fromTimeError=errors.horaDesde,
                toTimeError=errors.horaHasta,
            )
        }
    }

    programToCancel?.let { program ->
        QConfirmDialog(
            title = "¿Cancelar tu inscripción?",
            description = "Si cancelas, liberarás tu lugar en ${program.titulo}. ¿Quieres continuar?",
            confirmText = "Sí, cancelar",
            onConfirm = {
                onCancel(program.id)
                programToCancel = null
            },
            onDismiss = { programToCancel = null },
            destructive = true,
        )
    }
}

// Traduce lo que decidió el ViewModel a QProgramCard. No hay botón de inscribirse (se hace en el detalle);
// solo "Cancelar inscripción" si ya está inscrito, y el aviso rojo "Ya comenzó" si ya empezó.
@Composable
private fun ProgramItem(
    program: ProgramaUi,
    onClick: () -> Unit,
    onCancel: () -> Unit,
) {
    val canCancel = program.accion == AccionPrograma.CANCELAR
    QProgramCard(
        type = program.tipo,
        title = program.titulo,
        date = program.fecha,
        time = program.horario,
        location = program.ubicacion,
        capacityText = program.textoCupo,
        capacityProgress = program.progresoCupo,
        onClick = onClick,
        isFull = program.progresoCupo >= 1f,
        started = program.yaComenzo,
        enrolled = canCancel,
        onCancel = if (canCancel) onCancel else null,
        // Cancelar solo cambia de texto mientras se procesa ("Cancelando…"); si no, usa el texto normal.
        cancelText = if (program.botonHabilitado) "Cancelar inscripción" else program.textoBoton,
        cancelEnabled = program.botonHabilitado,
    )
}

private fun pickDate(
    context: Context,
    current: LocalDate?,
    onPicked: (LocalDate) -> Unit,
) {
    val initial = current ?: LocalDate.now(ZONA_REFUGIO)
    DatePickerDialog(
        context,
        { _, year, month, day -> onPicked(LocalDate.of(year, month + 1, day)) },
        initial.year,
        initial.monthValue - 1,
        initial.dayOfMonth,
    ).show()
}

private fun pickTime(
    context: Context,
    current: LocalTime?,
    onPicked: (LocalTime) -> Unit,
) {
    val initial = current ?: LocalTime.of(DEFAULT_PICKER_HOUR, 0)
    TimePickerDialog(
        context,
        { _, hour, minute -> onPicked(LocalTime.of(hour, minute)) },
        initial.hour,
        initial.minute,
        true,
    ).show()
}

private fun previewProgram(
    id: String,
    title: String,
    capacityText: String,
    progress: Float,
    buttonText: String = "Inscribirme",
    enabled: Boolean = true,
    action: AccionPrograma = AccionPrograma.INSCRIBIRSE,
    started: Boolean = false,
) = ProgramaUi(
    id = id,
    tipo = "Voluntariado",
    titulo = title,
    fecha = "Dom. 15 nov. 2026",
    horario = "09:00 – 14:00 h",
    ubicacion = "Refugio Qariño · Querétaro",
    textoCupo = capacityText,
    progresoCupo = progress,
    textoBoton = buttonText,
    botonHabilitado = enabled,
    accion = action,
    yaComenzo = started,
)

private val previewPrograms =
    listOf(
        previewProgram("1", "Paseos y socialización de fin de semana", "17 lugares disponibles", 8f / 25f),
        previewProgram("2", "Jornada de limpieza", "0 lugares disponibles", 1f, "Sin lugares", enabled = false),
        previewProgram("3", "Taller de adiestramiento", "10 lugares disponibles", 1f / 3f, "Ya comenzó", enabled = false, started = true),
        previewProgram(
            id = "4",
            title = "Bazar de donativos",
            capacityText = "12 lugares disponibles",
            progress = 0.2f,
            buttonText = "Cancelar",
            action = AccionPrograma.CANCELAR,
        ),
    )

@Composable
private fun PreviewProgramas(
    isLoading: Boolean = false,
    errorMessage: String? = null,
    programs: List<ProgramaUi> = previewPrograms,
    filters: FiltrosProgramasUiState = FiltrosProgramasUiState(),
    message: String? = null,
) {
    QarinoTheme {
        QProgramasPage(
            isLoading = isLoading,
            errorMessage = errorMessage,
            programs = programs,
            filters = filters,
            onFiltersChange = {},
            onApplyFilters = { true },
            onClearFilters = {},
            onRetry = {},
            onProgramClick = {},
            onCancel = {},
            onTabSelected = {},
            message = message,
        )
    }
}

@Preview(showBackground = true, heightDp = 1800, name = "QProgramasPage - lista")
@Composable
private fun QProgramasPagePreview() {
    PreviewProgramas(message = "Inscripción cancelada.")
}

@Preview(showBackground = true, heightDp = 800, name = "QProgramasPage - cargando")
@Composable
private fun QProgramasPageLoadingPreview() {
    PreviewProgramas(isLoading = true)
}

@Preview(showBackground = true, heightDp = 900, name = "QProgramasPage - sin coincidencias")
@Composable
private fun QProgramasPageNoMatchesPreview() {
    PreviewProgramas(
        programs = emptyList(),
        filters =
            FiltrosProgramasUiState(
                seleccionados = FiltrosProgramas(fechaDesde = LocalDate.of(2026, 12, 1)),
                errores = ErroresFiltrosProgramas(fechaHasta = "Elige una fecha final."),
                sinCoincidencias = true,
            ),
    )
}

@Preview(showBackground = true, heightDp = 800, name = "QProgramasPage - error")
@Composable
private fun QProgramasPageErrorPreview() {
    PreviewProgramas(errorMessage = "No se pudieron cargar los programas")
}
