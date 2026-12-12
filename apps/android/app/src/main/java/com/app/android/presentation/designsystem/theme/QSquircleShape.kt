package com.app.android.presentation.designsystem.theme

import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sign
import kotlin.math.sin

/**
 * Squircle: superelipse |x|^n + |y|^n = 1 con n = 4. Es un cuadrado de esquinas muy suaves (no un círculo ni
 * un rectángulo con radio fijo). Se adapta a cualquier tamaño; en un cuadrado da un squircle y en un
 * rectángulo una versión estirada.
 *
 * Dueño: P1 (Átomos).
 */
object QSquircleShape : Shape {
    private const val EXPONENT = 4.0
    private const val STEPS = 96

    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline {
        val a = size.width / 2f
        val b = size.height / 2f
        val power = 2.0 / EXPONENT
        val path = Path()
        for (i in 0..STEPS) {
            val t = 2.0 * PI * i / STEPS
            val c = cos(t)
            val s = sin(t)
            val x = a + a * (sign(c) * abs(c).pow(power)).toFloat()
            val y = b + b * (sign(s) * abs(s).pow(power)).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        return Outline.Generic(path)
    }
}
