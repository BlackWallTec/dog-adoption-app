package com.app.android.domain.useCases.useCasesSolicitudes

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.app.android.data.TokenProvider
import com.app.android.data.repoImp.repoImpSolicitudes.SolicitudHttpException
import com.app.android.domain.entities.entitiesSolicitudes.BorradorSolicitud
import com.app.android.domain.entities.entitiesSolicitudes.DocumentType
import com.app.android.domain.entities.entitiesSolicitudes.EdicionSolicitud
import com.app.android.domain.entities.entitiesSolicitudes.PickedFile
import com.app.android.domain.repoInterface.repoIntSolicitudes.BorradorRepositoryInt
import com.app.android.domain.repoInterface.repoIntSolicitudes.SolicitudRepositoryInt
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import javax.inject.Inject

class EnviarSolicitudUseCase
@Inject
constructor(
    @ApplicationContext private val context: Context,
    private val borradorRepo: BorradorRepositoryInt,
    private val solicitudRepo: SolicitudRepositoryInt,
    private val validarBorradorUseCase: ValidarBorradorUseCase,
    private val tokenProvider: TokenProvider,
) {
    constructor(
        context: Context,
        borradorRepo: BorradorRepositoryInt,
        solicitudRepo: SolicitudRepositoryInt,
        validarBorradorUseCase: ValidarBorradorUseCase,
        tokenProvider: TokenProvider,
        fileReader: (String) -> ByteArray?,
    ) : this(context, borradorRepo, solicitudRepo, validarBorradorUseCase, tokenProvider) {
        this.customFileReader = fileReader
    }

    private var customFileReader: ((String) -> ByteArray?)? = null

    private val effectiveFileReader: (String) -> ByteArray? =
        { uriStr ->
            customFileReader?.invoke(uriStr) ?: try {
                val uri = Uri.parse(uriStr)
                context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            } catch (_: Exception) {
                null
            }
        }

    suspend operator fun invoke(): String {
        val validacion = validarBorradorUseCase()
        if (validacion is ValidacionBorradorResult.Invalido) {
            throw IllegalStateException(validacion.mensaje)
        }

        val borrador =
            borradorRepo.borrador.value
                ?: throw IllegalStateException("No hay una solicitud en borrador activa.")

        try {
            val edicion = borrador.edicion

            if (edicion != null) return reenviar(borrador, edicion)

            val docs =
                borrador.documentos
                    ?: throw IllegalStateException("Faltan los documentos adjuntos.")

            val ineLocal =
                docs.identificacion
                    ?: throw IllegalStateException("Falta el documento de identificación (INE).")
            val domLocal =
                docs.comprobanteDomicilio
                    ?: throw IllegalStateException("Falta el comprobante de domicilio.")

            // 1. Read and compress both files first (fail fast before hitting server)
            val (ineCompressed, inePickedFile) = compressFileToMax2Mb(ineLocal.uri, ineLocal.mimeType, ineLocal.nombre)
            val (domCompressed, domPickedFile) = compressFileToMax2Mb(domLocal.uri, domLocal.mimeType, domLocal.nombre)

            // 2. Create or reuse draft on server
            val solicitudId = solicitudRepo.crearOReutilizarBorrador(borrador)

            // 3. Upload INE and Domicilio
            solicitudRepo.subirDocumento(
                solicitudId = solicitudId,
                type = DocumentType.INE,
                file = inePickedFile,
                bytes = ineCompressed,
            )

            solicitudRepo.subirDocumento(
                solicitudId = solicitudId,
                type = DocumentType.DOMICILIO,
                file = domPickedFile,
                bytes = domCompressed,
            )

            // 4. Call finalize
            solicitudRepo.finalizarSolicitud(solicitudId)

            // 5. Clear only the locally saved draft after success
            borradorRepo.limpiar()

            return solicitudId
        } catch (e: Exception) {
            if (e is SolicitudHttpException && e.statusCode == 401) {
                runCatching { tokenProvider.clear() }
            }
            // Keep the draft on network/document failures
            throw e
        }
    }

    private suspend fun reenviar(
        borrador: BorradorSolicitud,
        edicion: EdicionSolicitud,
    ): String {
        if (!hayCambios(borrador, edicion.original)) throw SinCambiosException()
        val ine = borrador.documentos?.identificacion
        val dom = borrador.documentos?.comprobanteDomicilio
        val ineComprimida = ine?.let { compressFileToMax2Mb(it.uri, it.mimeType, it.nombre) }
        val domComprimida = dom?.let { compressFileToMax2Mb(it.uri, it.mimeType, it.nombre) }

        ineComprimida?.let { (bytes, file) ->
            solicitudRepo.subirDocumento(
                edicion.idSolicitud,
                DocumentType.INE,
                file,
                bytes,
            )
        }
        domComprimida?.let { (bytes, file) ->
            solicitudRepo.subirDocumento(
                edicion.idSolicitud,
                DocumentType.DOMICILIO,
                file,
                bytes,
            )
        }
        solicitudRepo.reenviarSolicitud(
            edicion.idSolicitud,
            borrador,
        )
        borradorRepo.limpiar()
        return edicion.idSolicitud
    }

    private fun hayCambios(
        borrador: BorradorSolicitud,
        original: BorradorSolicitud,
    ): Boolean =
        borrador.datosGenerales?.ocupacion != original.datosGenerales?.ocupacion ||
                borrador.tuHogar != original.tuHogar ||
                borrador.compromiso != original.compromiso ||
                borrador.documentos?.identificacion != null ||
                borrador.documentos?.comprobanteDomicilio != null

    // PDFs: se suben tal cual si pesan 2 MB o menos.
    // Imágenes: SIEMPRE se vuelven a codificar como JPEG, aunque pesen menos de 2 MB. Así se pierde
    // el EXIF (GPS, modelo del teléfono, fecha) y de paso se corrige la orientación de la foto.
    private suspend fun compressFileToMax2Mb(
        uriString: String,
        mimeType: String,
        originalName: String,
    ): Pair<ByteArray, PickedFile> =
        withContext(Dispatchers.IO) {
            ensureActive()
            val bytes =
                effectiveFileReader(uriString)
                    ?: throw IOException("No se pudo leer el archivo: $uriString")

            if (bytes.isEmpty()) {
                throw IOException("El archivo $originalName está vacío.")
            }

            val isImage = mimeType.contains("image", ignoreCase = true) || isImageUri(uriString)

            if (!isImage) {
                if (bytes.size <= MAX_BYTES) {
                    return@withContext Pair(
                        bytes,
                        PickedFile(uri = uriString, name = originalName, sizeBytes = bytes.size.toLong(), mimeType = mimeType),
                    )
                }
                throw IllegalStateException(
                    "El archivo supera los 2 MB y no es una imagen. Por favor seleccione un archivo más pequeño.",
                )
            }

            ensureActive()
            val cleanBytes = reencodeImageWithoutExif(bytes)
            val nameWithoutExt = originalName.substringBeforeLast('.', originalName)
            Pair(
                cleanBytes,
                PickedFile(
                    uri = uriString,
                    name = "$nameWithoutExt.jpg",
                    sizeBytes = cleanBytes.size.toLong(),
                    mimeType = "image/jpeg",
                ),
            )
        }

    // Decodifica la imagen, la endereza según su EXIF y la guarda como JPEG de 2 MB o menos.
    // Bitmap.compress no escribe EXIF, así que el resultado ya no trae GPS ni otros metadatos.
    private suspend fun reencodeImageWithoutExif(bytes: ByteArray): ByteArray =
        withContext(Dispatchers.IO) {
            val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)

            options.inSampleSize = calculateInSampleSize(options, MAX_IMAGE_SIDE, MAX_IMAGE_SIDE)
            options.inJustDecodeBounds = false

            val decoded =
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
                    ?: throw IllegalStateException(
                        "La imagen no pudo procesarse. Por favor recapture o seleccione otra imagen.",
                    )

            val upright = rotateByExif(decoded, readExifOrientation(bytes))
            val opaque = flattenOnWhite(upright)

            try {
                var quality = 90
                var stream = ByteArrayOutputStream()
                opaque.compress(Bitmap.CompressFormat.JPEG, quality, stream)

                while (stream.size() > MAX_BYTES && quality > 10) {
                    ensureActive()
                    stream = ByteArrayOutputStream()
                    quality -= 10
                    opaque.compress(Bitmap.CompressFormat.JPEG, quality, stream)
                }

                if (stream.size() > MAX_BYTES) {
                    throw IllegalStateException(
                        "La imagen no pudo reducirse a menos de 2 MB. Por favor recapture o seleccione una imagen más pequeña.",
                    )
                }
                stream.toByteArray()
            } finally {
                // rotateByExif y flattenOnWhite pueden devolver el mismo bitmap: se libera cada uno una vez
                setOf(decoded, upright, opaque).forEach { it.recycle() }
            }
        }

    private fun readExifOrientation(bytes: ByteArray): Int =
        try {
            ExifInterface(ByteArrayInputStream(bytes))
                .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        } catch (_: Exception) {
            ExifInterface.ORIENTATION_NORMAL
        }

    private fun rotateByExif(
        bitmap: Bitmap,
        orientation: Int,
    ): Bitmap {
        val matrix = Matrix()
        when (orientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.preScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.preScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> {
                matrix.postRotate(90f)
                matrix.preScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_TRANSVERSE -> {
                matrix.postRotate(270f)
                matrix.preScale(-1f, 1f)
            }
            else -> return bitmap
        }
        return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
    }

    // JPEG no tiene transparencia: un PNG con fondo transparente saldría negro, así que se pinta sobre blanco
    private fun flattenOnWhite(bitmap: Bitmap): Bitmap {
        if (!bitmap.hasAlpha()) return bitmap
        val result = Bitmap.createBitmap(bitmap.width, bitmap.height, Bitmap.Config.ARGB_8888)
        Canvas(result).apply {
            drawColor(Color.WHITE)
            drawBitmap(bitmap, 0f, 0f, null)
        }
        return result
    }

    private fun calculateInSampleSize(
        options: BitmapFactory.Options,
        reqWidth: Int,
        reqHeight: Int,
    ): Int {
        val (height: Int, width: Int) = options.outHeight to options.outWidth
        var inSampleSize = 1

        if (height > reqHeight || width > reqWidth) {
            val halfHeight: Int = height / 2
            val halfWidth: Int = width / 2

            while ((halfHeight / inSampleSize) >= reqHeight && (halfWidth / inSampleSize) >= reqWidth) {
                inSampleSize *= 2
            }
        }
        return inSampleSize
    }

    private fun isImageUri(uriString: String): Boolean =
        try {
            val type = context.contentResolver.getType(Uri.parse(uriString))
            type?.startsWith("image/") == true
        } catch (_: Exception) {
            false
        }

    private companion object {
        const val MAX_BYTES = 2 * 1024 * 1024 // 2 MB
        const val MAX_IMAGE_SIDE = 2048
    }
}

// La lanza este caso de uso cuando el usuario toca Reenviar sin haber cambiado nada
class SinCambiosException : Exception("No hiciste cambios en tu solicitud.")