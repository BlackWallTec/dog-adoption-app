package com.app.android.donativos

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.app.android.domain.entities.entitiesDonativos.Donativo
import com.app.android.presentation.designsystem.pages.QMisDonativosPage
import com.app.android.presentation.designsystem.theme.QarinoTheme
import org.junit.Rule
import org.junit.Test

// HU48: en Mis donativos, un donativo rechazado dice "Rechazado" y el motivo
class DonativoRechazadoPantallaTest {
    @get:Rule
    val composeRule = createComposeRule()

    private fun mostrar(donativo: Donativo) {
        composeRule.setContent {
            QarinoTheme {
                QMisDonativosPage(
                    isLoading = false,
                    errorMessage = null,
                    donations = listOf(donativo),
                    onBack = {},
                    onRetry = {},
                    onRequestCfdi = {},
                    onTabSelected = {},
                )
            }
        }
    }

    @Test
    fun rechazado_muestra_el_estado_y_el_motivo() {
        mostrar(
            Donativo(
                id = "don-1",
                monto = 300.0,
                fecha = "2026-11-30",
                estado = "Rechazado",
                cfdiSolicitado = false,
                comentarioAdmin = "No encontramos la transferencia.",
            ),
        )
        composeRule.onNodeWithText("Rechazado").assertIsDisplayed()
        composeRule.onNodeWithText("Motivo: No encontramos la transferencia.").assertIsDisplayed()
        composeRule.onNodeWithText("Pedir comprobante deducible").assertDoesNotExist()
    }

    @Test
    fun rechazado_sin_motivo_muestra_un_texto_general() {
        mostrar(Donativo(id = "don-2", monto = 300.0, fecha = "2026-11-30", estado = "Rechazado", cfdiSolicitado = false))
        composeRule.onNodeWithText("El refugio no pudo validar este donativo.").assertIsDisplayed()
    }

    @Test
    fun validado_no_muestra_motivo() {
        mostrar(Donativo(id = "don-3", monto = 300.0, fecha = "2026-11-30", estado = "Validado", cfdiSolicitado = false))
        composeRule.onNodeWithText("El refugio no pudo validar este donativo.").assertDoesNotExist()
        composeRule.onNodeWithText("Pedir comprobante deducible").assertIsDisplayed()
    }
}
