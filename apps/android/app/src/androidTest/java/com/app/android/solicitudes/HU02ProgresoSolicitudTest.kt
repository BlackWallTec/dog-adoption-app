package com.app.android.solicitudes

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.app.android.domain.entities.entitiesSolicitudes.DatosGenerales
import com.app.android.presentation.designsystem.molecules.QStepIndicator
import com.app.android.presentation.designsystem.pages.QDatosGeneralesPage
import com.app.android.presentation.designsystem.pages.QRequisitosPage
import com.app.android.presentation.designsystem.theme.QarinoTheme
import org.junit.Rule
import org.junit.Test

// HU02: Como adoptante quiero ver en qué paso de la solicitud voy
class HU02ProgresoSolicitudTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun el_indicador_muestra_el_paso_y_su_nombre() {
        composeRule.setContent {
            QarinoTheme { QStepIndicator(currentStep = 3, totalSteps = 6) }
        }
        composeRule.onNodeWithText("Paso 3 de 6").assertExists()
    }

    @Test
    fun un_paso_fuera_de_rango_se_queda_en_el_ultimo() {
        composeRule.setContent {
            QarinoTheme { QStepIndicator(currentStep = 10, totalSteps = 6) }
        }
        composeRule.onNodeWithText("Paso 6 de 6").assertExists()
    }

    @Test
    fun requisitos_es_el_paso_1() {
        composeRule.setContent {
            QarinoTheme {
                QRequisitosPage(
                    accepted = false,
                    onAcceptedChange = {},
                    isLoading = false,
                    errorMessage = null,
                    onBack = {},
                    onContinue = {},
                )
            }
        }
        composeRule.onNodeWithText("Paso 1 de 6").assertExists()
        composeRule.onNodeWithText("Requisitos").assertExists()
    }

    @Test
    fun datos_generales_es_el_paso_2() {
        composeRule.setContent {
            QarinoTheme {
                QDatosGeneralesPage(
                    isLoading = false,
                    loadError = null,
                    data = datosDePrueba,
                    age = 31,
                    occupationError = null,
                    onOccupationChange = {},
                    isSaving = false,
                    saveError = null,
                    onRetry = {},
                    onBack = {},
                    onContinue = {},
                )
            }
        }
        composeRule.onNodeWithText("Paso 2 de 6").assertExists()
        composeRule.onNodeWithText("Datos generales").assertExists()
    }

    private val datosDePrueba =
        DatosGenerales(
            nombreCompleto = "Sofía García López",
            fechaNacimiento = "1995-03-15",
            ocupacion = "",
            domicilio = "Calle Roble 24, Col. Álamos, Querétaro",
            municipio = "Querétaro",
            telefono = "442 123 4567",
            correo = "sofia@correo.com",
        )
}