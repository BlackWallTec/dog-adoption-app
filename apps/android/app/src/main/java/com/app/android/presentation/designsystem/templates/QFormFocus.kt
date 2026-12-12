package com.app.android.presentation.designsystem.templates

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester

/**
 * Lleva al usuario al primer campo con error de un formulario largo. Cuando se pulsa Continuar y falta algo,
 * hace scroll hasta ese campo (con su etiqueta y su mensaje de error) y, si es de texto, le da el foco
 * (abre el teclado). Así el usuario ve qué falló aunque el campo estuviera fuera de pantalla.
 *
 * Uso en una página de formulario:
 *  1. val focus = rememberQFormFocus()
 *  2. onPrimaryAction = { focus.onContinue(); onContinue() }
 *  3. Modifier.qFormField(focus, "clave") en el contenedor de cada pregunta (etiqueta + campo + error).
 *  4. focus.RevealFirstError(firstErrorKey = errores?.primerCampo(), requestFocus = clave in camposDeTexto)
 *
 * Dueño: P4 (Templates).
 */
@Stable
class QFormFocus {
    private val fields = HashMap<String, FieldRequesters>()

    /** Cuántas veces se pulsó Continuar. Vuelve a disparar el scroll aunque los errores sean los mismos. */
    var attempts by mutableIntStateOf(0)
        private set

    fun onContinue() {
        attempts++
    }

    @OptIn(ExperimentalFoundationApi::class)
    internal fun requesters(key: String): FieldRequesters = fields.getOrPut(key) { FieldRequesters() }

    @OptIn(ExperimentalFoundationApi::class)
    internal class FieldRequesters {
        val bringIntoView = BringIntoViewRequester()
        val focus = FocusRequester()
    }
}

@Composable
fun rememberQFormFocus(): QFormFocus = remember { QFormFocus() }

@OptIn(ExperimentalFoundationApi::class)
fun Modifier.qFormField(
    focus: QFormFocus,
    key: String,
): Modifier {
    val r = focus.requesters(key)
    return this.bringIntoViewRequester(r.bringIntoView).focusRequester(r.focus)
}

/**
 * Efecto: tras pulsar Continuar, si hay un campo con error, lo muestra y (si requestFocus) le da el foco.
 * [firstErrorKey] = clave del primer campo con error en orden de pantalla, o null si no hay errores.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun QFormFocus.RevealFirstError(
    firstErrorKey: String?,
    requestFocus: Boolean,
) {
    LaunchedEffect(attempts, firstErrorKey) {
        if (attempts == 0 || firstErrorKey == null) return@LaunchedEffect
        val r = requesters(firstErrorKey)
        r.bringIntoView.bringIntoView()
        if (requestFocus) {
            runCatching { r.focus.requestFocus() } // si el campo ya salió de la composición, no pasa nada
        }
    }
}
