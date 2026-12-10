package com.app.android.donativos

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performScrollTo
import com.app.android.domain.entities.entitiesDonativos.ContactoEntrega
import com.app.android.domain.entities.entitiesDonativos.NecesidadEspecie
import com.app.android.presentation.designsystem.pages.QDonarEspeciePage
import com.app.android.presentation.designsystem.theme.QarinoTheme
import org.junit.Rule
import org.junit.Test

// HU43: la pantalla de donar en especie enseña la lista y solo los botones con número
class DonarEspeciePantallaTest {
    @get:Rule
    val composeRule = createComposeRule()

    private fun mostrar(
        necesidades: List<NecesidadEspecie>,
        contacto: ContactoEntrega,
    ) {
        composeRule.setContent {
            QarinoTheme {
                QDonarEspeciePage(
                    isLoading = false,
                    errorMessage = null,
                    needs = necesidades,
                    contact = contacto,
                    onBack = {},
                    onRetry = {},
                    onCallClick = {},
                    onWhatsAppClick = {},
                    onOpenMapClick = {},
                    onTabSelected = {},
                )
            }
        }
    }

    @Test
    fun muestra_los_articulos() {
        mostrar(
            listOf(
                NecesidadEspecie(id = "1", nombre = "Croquetas", descripcion = "Costal de 20 kg", categoria = "Alimento"),
                NecesidadEspecie(id = "2", nombre = "Cobijas", categoria = "Cobijas"),
            ),
            ContactoEntrega(telefono = "8112345678"),
        )
        composeRule.onNodeWithText("Croquetas").assertIsDisplayed()
        composeRule.onNodeWithText("Costal de 20 kg").assertIsDisplayed()
        composeRule.onNodeWithText("Cobijas").assertIsDisplayed()
        composeRule.onNodeWithText("El refugio todavía no publica su lista de necesidades.").assertDoesNotExist()
    }

    @Test
    fun sin_whatsapp_no_sale_su_boton() {
        mostrar(emptyList(), ContactoEntrega(telefono = "8112345678"))
        composeRule.onNodeWithText("Llamar").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("WhatsApp").assertDoesNotExist()
    }

    @Test
    fun sin_telefono_no_sale_llamar() {
        mostrar(emptyList(), ContactoEntrega(whatsapp = "8112345678"))
        composeRule.onNodeWithText("WhatsApp").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Llamar").assertDoesNotExist()
    }

    @Test
    fun lista_vacia_muestra_el_mensaje() {
        mostrar(emptyList(), ContactoEntrega())
        composeRule.onNodeWithText("El refugio todavía no publica su lista de necesidades.").assertIsDisplayed()
        composeRule.onNodeWithText("El refugio todavía no publica sus datos de contacto.").performScrollTo().assertIsDisplayed()
    }
}
