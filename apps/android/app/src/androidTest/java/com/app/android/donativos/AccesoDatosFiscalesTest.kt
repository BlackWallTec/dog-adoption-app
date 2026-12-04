package com.app.android.donativos

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.app.android.presentation.designsystem.theme.QarinoTheme
import com.app.android.presentation.view.viewsConfiguracion.ConfiguracionScreen
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

// HU45: el donante entra a sus datos fiscales (y a sus donativos) desde Configuración
class AccesoDatosFiscalesTest {
    @get:Rule
    val composeRule = createComposeRule()

    private fun mostrarConfiguracion(
        onDatosFiscales: () -> Unit = {},
        onMiCuenta: () -> Unit = {},
        onMisDonativos: () -> Unit = {},
    ) {
        composeRule.setContent {
            QarinoTheme {
                ConfiguracionScreen(
                    onNavSelect = {},
                    onMiCuenta = onMiCuenta,
                    onMisSolicitudes = {},
                    onMisProgramas = {},
                    onDatosFiscales = onDatosFiscales,
                    onMisDonativos = onMisDonativos,
                )
            }
        }
    }

    @Test
    fun muestra_el_acceso_a_datos_fiscales() {
        mostrarConfiguracion()
        composeRule.onNodeWithText("Datos fiscales").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Para tus comprobantes deducibles").assertIsDisplayed()
    }

    @Test
    fun al_tocar_datos_fiscales_navega() {
        var abrio = false
        mostrarConfiguracion(onDatosFiscales = { abrio = true })
        composeRule.onNodeWithText("Datos fiscales").performScrollTo().performClick()
        assertTrue(abrio)
    }

    @Test
    fun al_tocar_mis_datos_navega_a_mi_cuenta() {
        var abrio = false
        mostrarConfiguracion(onMiCuenta = { abrio = true })
        composeRule.onNodeWithText("Mis datos").performScrollTo().performClick()
        assertTrue(abrio)
    }

    @Test
    fun agrupa_en_mi_cuenta_y_mi_actividad() {
        mostrarConfiguracion()
        composeRule.onNodeWithText("Mi cuenta").assertIsDisplayed()
        composeRule.onNodeWithText("Mi actividad").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Mi perfil").assertDoesNotExist()
        composeRule.onNodeWithText("Tu cuenta").assertDoesNotExist()
    }

    @Test
    fun al_tocar_mis_donativos_navega() {
        var abrio = false
        mostrarConfiguracion(onMisDonativos = { abrio = true })
        composeRule.onNodeWithText("Mis donativos").performScrollTo().performClick()
        assertTrue(abrio)
    }
}
