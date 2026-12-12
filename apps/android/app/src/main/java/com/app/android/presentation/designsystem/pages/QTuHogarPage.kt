package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.domain.entities.entitiesSolicitudes.HouseType
import com.app.android.domain.entities.entitiesSolicitudes.TuHogar
import com.app.android.domain.entities.entitiesSolicitudes.conPersonas
import com.app.android.domain.useCases.useCasesSolicitudes.TuHogarErrors
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.molecules.QCounter
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QLabeledRadioButton
import com.app.android.presentation.designsystem.molecules.QLabeledTextField
import com.app.android.presentation.designsystem.templates.QFormStepTemplate
import com.app.android.presentation.designsystem.templates.RevealFirstError
import com.app.android.presentation.designsystem.templates.qFormField
import com.app.android.presentation.designsystem.templates.rememberQFormFocus
import com.app.android.presentation.designsystem.templates.QStateContent
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QarinoTheme

private const val TOTAL_STEPS = 6
private const val SHORT_ANSWER_MAX_LENGTH = 50
private const val ANSWER_MAX_LENGTH = 100
private const val LONG_ANSWER_MAX_LENGTH = 250
private const val ANSWER_MIN_LINES = 3
private const val MIN_PEOPLE = 1

// Claves de campo para el foco al primer error (ver QFormFocus). Van en el orden en que aparecen en pantalla.
private const val KEY_HAD_PET = "hadPet"
private const val KEY_OTHER_PETS = "otherPets"
private const val KEY_WHY_ADOPT = "whyAdopt"
private const val KEY_WHERE_LIVE = "whereLive"
private const val KEY_PEOPLE = "peopleInHouse"
private const val KEY_ALL_AGREE = "allAgree"
private const val KEY_HOUSE_TYPE = "houseType"
private const val KEY_HAS_GARDEN = "hasGarden"
private const val KEY_PET_ACCEPT = "petAccept"
private const val KEY_ABOUT_PETS = "aboutPets"

// Los campos de texto reciben el foco (teclado); las preguntas de opciones solo se muestran en pantalla.
private val TEXT_FIELD_KEYS = setOf(KEY_WHY_ADOPT, KEY_WHERE_LIVE, KEY_HAS_GARDEN, KEY_ABOUT_PETS)

private fun TuHogarErrors.firstErrorKey(): String? =
    listOf(
        KEY_HAD_PET to hadPet,
        KEY_OTHER_PETS to otherPets,
        KEY_WHY_ADOPT to whyAdopt,
        KEY_WHERE_LIVE to whereLive,
        KEY_PEOPLE to peopleInHouse,
        KEY_ALL_AGREE to allAgree,
        KEY_HOUSE_TYPE to houseType,
        KEY_HAS_GARDEN to hasGarden,
        KEY_PET_ACCEPT to petAccept,
        KEY_ABOUT_PETS to aboutPets,
    ).firstOrNull { it.second != null }?.first

/**
 * Paso 3 de 6: preguntas sobre el hogar (mascotas, por qué adopta, dónde vivirá, personas en casa, tipo de
 * vivienda, patio, casero). Las preguntas Sí/No empiezan sin respuesta, salvo "¿Todos están de acuerdo?", que
 * queda en Sí si vive una sola persona. Cada campo muestra su error debajo y, al pulsar Continuar, la pantalla
 * baja hasta el primer campo que falta (y le da el foco si es de texto).
 * Dueño: P5 (Páginas)
 */
@Composable
fun QTuHogarPage(
    isLoading: Boolean,
    loadError: String?,
    data: TuHogar?,
    errors: TuHogarErrors?,
    onDataChange: (TuHogar) -> Unit,
    isSaving: Boolean,
    saveError: String?,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    onContinue: () -> Unit,
    modifier: Modifier = Modifier,
    petName: String = "tu nueva mascota",
) {
    val focus = rememberQFormFocus()
    val firstErrorKey = errors?.firstErrorKey()
    focus.RevealFirstError(firstErrorKey = firstErrorKey, requestFocus = firstErrorKey in TEXT_FIELD_KEYS)

    QFormStepTemplate(
        title = "Solicitud de adopción",
        subtitle = "Tu hogar",
        currentStep = 3,
        totalSteps = TOTAL_STEPS,
        onBack = onBack,
        primaryActionText = "Continuar a Compromiso",
        onPrimaryAction = {
            focus.onContinue()
            onContinue()
        },
        modifier = modifier,
        primaryActionEnabled = data != null && !isLoading && loadError == null,
        isLoading = isSaving,
    ) {
        QStateContent(
            isLoading = isLoading,
            errorMessage = loadError,
            onRetry = onRetry,
            isEmpty = data == null,
        ) {
            if (data != null) {
                QText(text = "Cuéntanos dónde vivirá $petName y quiénes serán su nueva familia.")

                YesNoQuestion(
                    question = "¿Has tenido mascotas antes?",
                    answer = data.hadPet,
                    onAnswer = { onDataChange(data.copy(hadPet = it)) },
                    error = errors?.hadPet,
                    modifier = Modifier.qFormField(focus, KEY_HAD_PET),
                )
                YesNoQuestion(
                    question = "¿Tienes otros animales en casa?",
                    answer = data.otherPets,
                    onAnswer = { onDataChange(data.copy(otherPets = it)) },
                    error = errors?.otherPets,
                    modifier = Modifier.qFormField(focus, KEY_OTHER_PETS),
                )
                AnswerField(
                    label = "¿Por qué deseas adoptar?",
                    value = data.whyAdopt,
                    onValueChange = { onDataChange(data.copy(whyAdopt = it)) },
                    maxLength = ANSWER_MAX_LENGTH,
                    error = errors?.whyAdopt,
                    modifier = Modifier.qFormField(focus, KEY_WHY_ADOPT),
                )
                AnswerField(
                    label = "¿Dónde vivirá y dormirá el perrito?",
                    value = data.whereLive,
                    onValueChange = { onDataChange(data.copy(whereLive = it)) },
                    maxLength = ANSWER_MAX_LENGTH,
                    error = errors?.whereLive,
                    modifier = Modifier.qFormField(focus, KEY_WHERE_LIVE),
                )

                Column(
                    modifier = Modifier.qFormField(focus, KEY_PEOPLE),
                    verticalArrangement = Arrangement.spacedBy(QSpacing.s),
                ) {
                    QText(text = "¿Cuántas personas viven en tu hogar, contándote a ti?", style = QTextStyle.BodyStrong)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        QText(text = "Personas en total (contigo incluido)", modifier = Modifier.weight(1f))
                        QCounter(
                            value = data.peopleInHouse,
                            onDecrease = { onDataChange(data.conPersonas(data.peopleInHouse - 1)) },
                            onIncrease = { onDataChange(data.conPersonas(data.peopleInHouse + 1)) },
                            min = MIN_PEOPLE,
                        )
                    }
                    errors?.peopleInHouse?.let { QErrorMessage(text = it) }
                }

                YesNoQuestion(
                    question = "¿Todos están de acuerdo?",
                    answer = data.allAgree,
                    onAnswer = { onDataChange(data.copy(allAgree = it)) },
                    error = errors?.allAgree,
                    modifier = Modifier.qFormField(focus, KEY_ALL_AGREE),
                )

                OptionsQuestion(
                    question = "Casa o departamento",
                    options = HouseType.entries.map { it.label() },
                    selectedIndex = data.houseType.ordinal,
                    onSelect = { onDataChange(data.copy(houseType = HouseType.entries[it])) },
                    error = errors?.houseType,
                    modifier = Modifier.qFormField(focus, KEY_HOUSE_TYPE),
                )

                AnswerField(
                    label = "¿Tienes jardín o patio?",
                    value = data.hasGarden,
                    onValueChange = { onDataChange(data.copy(hasGarden = it)) },
                    maxLength = SHORT_ANSWER_MAX_LENGTH,
                    error = errors?.hasGarden,
                    modifier = Modifier.qFormField(focus, KEY_HAS_GARDEN),
                )
                YesNoQuestion(
                    question = "Si rentas, ¿tu casero acepta mascotas?",
                    answer = data.petAccept,
                    onAnswer = { onDataChange(data.copy(petAccept = it)) },
                    error = errors?.petAccept,
                    modifier = Modifier.qFormField(focus, KEY_PET_ACCEPT),
                )
                AnswerField(
                    label = "Cuéntanos sobre tus mascotas",
                    value = data.aboutPets,
                    onValueChange = { onDataChange(data.copy(aboutPets = it)) },
                    maxLength = LONG_ANSWER_MAX_LENGTH,
                    error = errors?.aboutPets,
                    modifier = Modifier.qFormField(focus, KEY_ABOUT_PETS),
                )

                if (saveError != null) {
                    QErrorMessage(text = saveError)
                }
            }
        }
    }
}

// Pregunta Sí/No. null = todavía sin responder (ninguna opción marcada).
@Composable
private fun YesNoQuestion(
    question: String,
    answer: Boolean?,
    onAnswer: (Boolean) -> Unit,
    error: String?,
    modifier: Modifier = Modifier,
) {
    OptionsQuestion(
        question = question,
        options = listOf("Sí", "No"),
        selectedIndex =
            when (answer) {
                true -> 0
                false -> 1
                null -> -1
            },
        onSelect = { onAnswer(it == 0) },
        error = error,
        modifier = modifier,
    )
}

// Pregunta de opción única con radios en fila. Si no caben en una línea, bajan a la siguiente.
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun OptionsQuestion(
    question: String,
    options: List<String>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    error: String?,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(QSpacing.xs)) {
        QText(text = question, style = QTextStyle.BodyStrong)
        FlowRow(
            modifier = Modifier.selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(QSpacing.l),
        ) {
            options.forEachIndexed { index, option ->
                QLabeledRadioButton(
                    text = option,
                    selected = index == selectedIndex,
                    onClick = { onSelect(index) },
                )
            }
        }
        error?.let { QErrorMessage(text = it) }
    }
}

// Respuesta abierta de varias líneas con límite de caracteres.
@Composable
private fun AnswerField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    maxLength: Int,
    error: String?,
    modifier: Modifier = Modifier,
) {
    QLabeledTextField(
        label = label,
        value = value,
        onValueChange = { if (it.length <= maxLength) onValueChange(it) },
        placeholder = "Escribe tu respuesta...",
        modifier = modifier.fillMaxWidth(),
        helperText = "${value.length}/$maxLength",
        errorText = error,
        singleLine = false,
        minLines = ANSWER_MIN_LINES,
    )
}

private fun HouseType.label(): String =
    when (this) {
        HouseType.CASA -> "Casa"
        HouseType.DEPARTAMENTO -> "Departamento"
        HouseType.OTRO -> "Otro"
    }

@Composable
private fun PreviewTuHogar(
    isLoading: Boolean = false,
    loadError: String? = null,
    errors: TuHogarErrors? = null,
) {
    QarinoTheme {
        QTuHogarPage(
            isLoading = isLoading,
            loadError = loadError,
            data = TuHogar(hadPet = true, whyAdopt = "Queremos darle un hogar a un perrito rescatado.", peopleInHouse = 3),
            errors = errors,
            onDataChange = {},
            isSaving = false,
            saveError = null,
            onRetry = {},
            onBack = {},
            onContinue = {},
            petName = "Firulais",
        )
    }
}

@Preview(showBackground = true, heightDp = 1700, name = "QTuHogarPage - normal")
@Composable
private fun QTuHogarPagePreview() {
    PreviewTuHogar()
}

@Preview(showBackground = true, heightDp = 1800, name = "QTuHogarPage - errores")
@Composable
private fun QTuHogarPageErrorsPreview() {
    PreviewTuHogar(errors = TuHogarErrors(otherPets = "Responde esta pregunta.", whereLive = "Cuéntanos dónde vivirá."))
}

@Preview(showBackground = true, heightDp = 800, name = "QTuHogarPage - cargando")
@Composable
private fun QTuHogarPageLoadingPreview() {
    PreviewTuHogar(isLoading = true)
}
