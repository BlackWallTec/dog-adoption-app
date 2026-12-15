// Archivo generado para el rediseño Qariño Animal. Ver CONTRATO.md.
package com.app.android.presentation.designsystem.organisms

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.molecules.QInfoTile
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QarinoTheme

// Cuadritos por renglon. Con 4 en una sola fila, valores como "Mediano" o "Mestizo" no cabian
// en pantallas angostas y la palabra se partia hacia abajo.
private const val TILES_PER_ROW = 2

/**
 * Cuadricula de QInfoTile: renglones de 2 cuadritos del mismo ancho (weight 1f) con separacion
 * QSpacing.s. Los cuadritos de un mismo renglon miden lo mismo de alto aunque uno tenga mas texto.
 * Si sobra un cuadrito, ocupa la mitad del renglon. items = pares (etiqueta, valor).
 * Lista vacia: no dibuja nada.
 *
 * Dueño: P3 (Organismos).
 * Usa (obligatorio): QInfoTile.
 * Reemplaza a: TarjetaInfo (datos).
 */
@Composable
fun QInfoTileRow(
    items: List<Pair<String, String?>>,
    modifier: Modifier = Modifier,
) {
    if (items.isEmpty()) return
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(QSpacing.s),
    ) {
        items.chunked(TILES_PER_ROW).forEach { rowItems ->
            Row(
                // IntrinsicSize.Min + fillMaxHeight: todos los cuadritos del renglon toman la altura del mas alto.
                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
            ) {
                rowItems.forEach { (label, value) ->
                    QInfoTile(
                        label = label,
                        value = value,
                        modifier = Modifier.weight(1f).fillMaxHeight(),
                    )
                }
            }
        }
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFFFFFFF, widthDp = 320, name = "QInfoTileRow - pantalla angosta")
@Composable
private fun QInfoTileRowPreview() {
    QarinoTheme {
        QInfoTileRow(
            items =
                listOf(
                    "Edad" to "5 años",
                    "Sexo" to "Macho",
                    "Tamaño" to "Extra grande",
                    "Raza" to "Mestizo",
                ),
        )
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFFFFFFF, name = "QInfoTileRow - con valores nulos")
@Composable
private fun QInfoTileRowNullPreview() {
    QarinoTheme {
        QInfoTileRow(
            items = listOf("Edad" to null, "Sexo" to "Hembra"),
        )
    }
}
