package com.app.android.presentation.view.viewsDonativos

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.OpenableColumns
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

// Comprobante (HU46) y constancia (HU45) aceptan lo mismo: capturas (máximo 10 MB) o PDF (máximo 2 MB)
internal val TIPOS_PERMITIDOS = arrayOf("image/jpeg", "image/png", "application/pdf")
internal const val MAX_BYTES = 10L * 1024 * 1024

// El PDF no se puede comprimir y el servidor no acepta envíos de más de 2.5 MB,
// así que se frena aquí con un mensaje claro en vez de fallar al mandarlo
internal const val MAX_BYTES_PDF = 2L * 1024 * 1024

// Las fotos de más de 2 MB se comprimen igual que en Solicitudes; los PDF se mandan como vienen
internal const val MAX_BYTES_IMAGEN = 2 * 1024 * 1024
private const val LADO_MAXIMO = 2048

// El archivo ya leído (y comprimido si era una foto pesada), listo para mandarse
internal class ArchivoListo(
    val nombre: String,
    val tipo: String,
    val bytes: ByteArray,
)

// Revisa, lee y comprime el archivo FUERA del hilo principal para que la pantalla no se trabe.
// Si algo no sirve, regresa el mensaje para el usuario.
internal suspend fun prepararArchivo(
    context: Context,
    uri: Uri,
    nombrePorDefecto: String,
): Result<ArchivoListo> =
    withContext(Dispatchers.IO) {
        val tipo = context.contentResolver.getType(uri)
        val (nombre, tamano) = leerArchivo(context, uri, nombrePorDefecto)
        when {
            tipo == null || tipo !in TIPOS_PERMITIDOS -> {
                Result.failure(IllegalArgumentException("Solo se aceptan archivos PDF, JPG o PNG."))
            }
            errorDePeso(tipo, tamano) != null -> {
                Result.failure(IllegalArgumentException(errorDePeso(tipo, tamano)))
            }
            else -> {
                val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                when {
                    bytes == null || bytes.isEmpty() -> Result.failure(IllegalStateException("No se pudo leer el archivo."))
                    // Por si el teléfono no dio el peso antes de leerlo
                    errorDePeso(tipo, bytes.size.toLong()) != null ->
                        Result.failure(IllegalArgumentException(errorDePeso(tipo, bytes.size.toLong())))
                    tipo.startsWith("image/") && bytes.size > MAX_BYTES_IMAGEN -> comprimirImagen(bytes, nombre)
                    else -> Result.success(ArchivoListo(nombre, tipo, bytes))
                }
            }
        }
    }

// Mensaje si el archivo pesa de más para su tipo; null si está bien
internal fun errorDePeso(
    tipo: String,
    tamano: Long,
): String? =
    when {
        tipo == "application/pdf" && tamano > MAX_BYTES_PDF -> "El PDF pesa más de 2 MB."
        tamano > MAX_BYTES -> "La imagen pesa más de 10 MB."
        else -> null
    }

// Saca el nombre y el peso del archivo que escogió el usuario
internal fun leerArchivo(
    context: Context,
    uri: Uri,
    nombrePorDefecto: String,
): Pair<String, Long> {
    var nombre = nombrePorDefecto
    var tamano = 0L
    context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
        val iNombre = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        val iTamano = cursor.getColumnIndex(OpenableColumns.SIZE)
        if (cursor.moveToFirst()) {
            if (iNombre >= 0) nombre = cursor.getString(iNombre)
            if (iTamano >= 0) tamano = cursor.getLong(iTamano)
        }
    }
    return nombre to tamano
}

// Mismo método que Solicitudes: si la foto es enorme la achica a la mitad (o más), y le quita
// calidad de 10 en 10 hasta que pese 2 MB o menos. Sale siempre como JPG.
internal fun comprimirImagen(
    bytes: ByteArray,
    nombre: String,
    maxBytes: Int = MAX_BYTES_IMAGEN,
): Result<ArchivoListo> {
    val medidas = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, medidas)
    val opciones = BitmapFactory.Options().apply { inSampleSize = calcularEscala(medidas.outWidth, medidas.outHeight) }
    val imagen =
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opciones)
            ?: return Result.failure(IllegalStateException("No pudimos abrir la imagen. Intenta con otra foto o con un PDF."))
    try {
        var calidad = 90
        var salida = ByteArrayOutputStream()
        imagen.compress(Bitmap.CompressFormat.JPEG, calidad, salida)
        while (salida.size() > maxBytes && calidad > 10) {
            calidad -= 10
            salida = ByteArrayOutputStream()
            imagen.compress(Bitmap.CompressFormat.JPEG, calidad, salida)
        }
        if (salida.size() > maxBytes) {
            return Result.failure(IllegalStateException("La imagen pesa demasiado. Intenta con otra foto o con un PDF."))
        }
        val nombreJpg = nombre.substringBeforeLast('.', nombre) + ".jpg"
        return Result.success(ArchivoListo(nombreJpg, "image/jpeg", salida.toByteArray()))
    } finally {
        imagen.recycle()
    }
}

// Cuántas veces se divide la foto: solo si sus dos lados miden más del doble de 2048 px
private fun calcularEscala(
    ancho: Int,
    alto: Int,
): Int {
    var escala = 1
    if (alto > LADO_MAXIMO || ancho > LADO_MAXIMO) {
        while ((alto / 2 / escala) >= LADO_MAXIMO && (ancho / 2 / escala) >= LADO_MAXIMO) {
            escala *= 2
        }
    }
    return escala
}
