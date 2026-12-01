package com.app.android.donativos

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import com.app.android.presentation.view.viewsDonativos.MAX_BYTES_IMAGEN
import com.app.android.presentation.view.viewsDonativos.comprimirImagen
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import kotlin.random.Random

// Fix 30-nov: el comprobante y la CSF se comprimen igual que en Solicitudes si son fotos de más de 2 MB
class ComprimirArchivoDonativoTest {
    private fun aPng(imagen: Bitmap): ByteArray {
        val salida = ByteArrayOutputStream()
        imagen.compress(Bitmap.CompressFormat.PNG, 100, salida)
        imagen.recycle()
        return salida.toByteArray()
    }

    private fun medidas(bytes: ByteArray): BitmapFactory.Options =
        BitmapFactory.Options().apply {
            inJustDecodeBounds = true
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, this)
        }

    @Test
    fun foto_de_mas_de_2_mb_queda_en_2_mb_o_menos_y_como_jpg() {
        // Foto de 12 MP con "ruido": como PNG pesa mucho más de 2 MB
        val imagen = Bitmap.createBitmap(3000, 4000, Bitmap.Config.ARGB_8888)
        val azar = Random(7)
        imagen.setPixels(IntArray(3000 * 4000) { azar.nextInt() or (0xFF shl 24) }, 0, 3000, 0, 0, 3000, 4000)
        val original = aPng(imagen)
        assertTrue("la foto de prueba debe pesar más de 2 MB", original.size > MAX_BYTES_IMAGEN)

        val listo = comprimirImagen(original, "comprobante.png").getOrThrow()

        assertTrue("pesa ${listo.bytes.size}", listo.bytes.size <= MAX_BYTES_IMAGEN)
        assertEquals("image/jpeg", listo.tipo)
        assertEquals("comprobante.jpg", listo.nombre)
        assertEquals("se sigue viendo completa", 3000, medidas(listo.bytes).outWidth)
    }

    @Test
    fun foto_enorme_se_achica_a_la_mitad() {
        // 4200 x 4200: sus dos lados pasan del doble de 2048, así que se divide entre 2
        val imagen = Bitmap.createBitmap(4200, 4200, Bitmap.Config.ARGB_8888)
        val pincel = Paint().apply { shader = LinearGradient(0f, 0f, 4200f, 4200f, Color.BLUE, Color.YELLOW, Shader.TileMode.CLAMP) }
        Canvas(imagen).drawRect(0f, 0f, 4200f, 4200f, pincel)
        val original = aPng(imagen)

        val listo = comprimirImagen(original, "csf.png").getOrThrow()

        assertEquals(2100, medidas(listo.bytes).outWidth)
        assertEquals(2100, medidas(listo.bytes).outHeight)
        assertEquals("csf.jpg", listo.nombre)
    }

    @Test
    fun bytes_que_no_son_imagen_dan_error_con_mensaje() {
        val resultado = comprimirImagen(ByteArray(3_000_000) { 1 }, "foto.png")

        assertTrue(resultado.isFailure)
        assertEquals("No pudimos abrir la imagen. Intenta con otra foto o con un PDF.", resultado.exceptionOrNull()?.message)
    }
}
