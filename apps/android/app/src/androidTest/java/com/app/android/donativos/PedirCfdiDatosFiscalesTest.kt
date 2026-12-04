package com.app.android.donativos

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.app.android.domain.entities.entitiesDonativos.Donativo
import com.app.android.presentation.designsystem.pages.QMisDonativosPage
import com.app.android.presentation.designsystem.theme.QarinoTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test

// HU49: sin datos fiscales completos no se pide el CFDI, primero se mandan a llenarlos
class PedirCfdiDatosFiscalesTest {
    @get:Rule
    val composeRule = createComposeRule()

    private val validado =
        Donativo(id = "don-1", monto = 500.0, fecha = "2026-11-20", estado = "Validado", cfdiSolicitado = false)

    private var pedido: String? = null
    private var vecesDatosFiscales = 0

    private fun mostrar(faltanDatos: Boolean) {
        composeRule.setContent {
            QarinoTheme {
                QMisDonativosPage(
                    isLoading = false,
                    errorMessage = null,
                    donations = listOf(validado),
                    onBack = {},
                    onRetry = {},
                    onRequestCfdi = { pedido = it },
                    onTabSelected = {},
                    missingFiscalData = faltanDatos,
                    onCompleteFiscalData = { vecesDatosFiscales++ },
                )
            }
        }
    }

    @Test
    fun sin_datos_fiscales_sale_el_aviso() {
        mostrar(faltanDatos = true)
        composeRule.onNodeWithText("Completa tus datos fiscales").assertIsDisplayed()
        composeRule.onNodeWithText("Completar datos fiscales").performClick()
        assertEquals(1, vecesDatosFiscales)
    }

    @Test
    fun sin_datos_fiscales_pedir_cfdi_lo_manda_a_llenarlos() {
        mostrar(faltanDatos = true)
        composeRule.onNodeWithText("Pedir comprobante deducible").performClick()
        assertEquals(1, vecesDatosFiscales)
        assertNull(pedido)
    }

    @Test
    fun con_datos_fiscales_pide_el_cfdi_normal() {
        mostrar(faltanDatos = false)
        composeRule.onNodeWithText("Completa tus datos fiscales").assertDoesNotExist()
        composeRule.onNodeWithText("Pedir comprobante deducible").performClick()
        assertEquals("don-1", pedido)
        assertEquals(0, vecesDatosFiscales)
    }
}
