package com.app.android.domain.useCases.useCasesSolicitudes

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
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

                // 1. Procesar y comprimir ambos archivos antes de subir a la red
                val (ineCompressed, inePickedFile) = processAndCompressDocument(ineLocal.uri, ineLocal.mimeType, ineLocal.nombre)
                val (domCompressed, domPickedFile) = processAndCompressDocument(domLocal.uri, domLocal.mimeType, domLocal.nombre)

                // 2. Crear o reutilizar borrador en servidor
                val solicitudId = solicitudRepo.crearOReutilizarBorrador(borrador)

                // 3. Subir INE y Comprobante de Domicilio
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

                // 4. Finalizar solicitud
                solicitudRepo.finalizarSolicitud(solicitudId)

                // 5. Limpiar borrador local
                borradorRepo.limpiar()

                return solicitudId
            } catch (e: Exception) {
                if (e is SolicitudHttpException && e.statusCode == 401) {
                    runCatching { tokenProvider.clear() }
                }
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
            val ineComprimida = ine?.let { processAndCompressDocument(it.uri, it.mimeType, it.nombre) }
            val domComprimida = dom?.let { processAndCompressDocument(it.uri, it.mimeType, it.nombre) }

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

        /**
         * Procesa y optimiza documentos antes de subirlos a Supabase Storage:
         * - PDF: Valida máximo 5 MB sin alterar el archivo.
         * - Imágenes: Escala a máximo 1280 px, respeta orientación EXIF y comprime a JPEG 78%.
         */
        private suspend fun processAndCompressDocument(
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

                val maxPdfBytes = 5L * 1024 * 1024 // 5 MB para PDF
                val isPdf = mimeType.equals("application/pdf", ignoreCase = true) || originalName.endsWith(".pdf", ignoreCase = true)
                val isImage = mimeType.contains("image", ignoreCase = true) || isImageUri(uriString)

                if (isPdf) {
                    if (bytes.size > maxPdfBytes) {
                        throw IllegalStateException(
                            "El archivo PDF $originalName supera el límite máximo permitido de 5 MB. Por favor seleccione un archivo más pequeño.",
                        )
                    }
                    return@withContext Pair(
                        bytes,
                        PickedFile(
                            uri = uriString,
                            name = originalName,
                            sizeBytes = bytes.size.toLong(),
                            mimeType = "application/pdf",
                        ),
                    )
                }

                if (!isImage) {
                    if (bytes.size > maxPdfBytes) {
                        throw IllegalStateException(
                            "El archivo $originalName supera el límite máximo permitido de 5 MB. Por favor seleccione un archivo más pequeño.",
                        )
                    }
                    return@withContext Pair(
                        bytes,
                        PickedFile(
                            uri = uriString,
                            name = originalName,
                            sizeBytes = bytes.size.toLong(),
                            mimeType = mimeType,
                        ),
                    )
                }

                // ===== PROCESAMIENTO NATIVO DE IMÁGENES =====
                ensureActive()

                // 1. Obtener la rotación EXIF de la cámara
                val rotationDegrees = getRotationFromExif(uriString)

                // 2. Leer dimensiones sin cargar todo el bitmap en memoria (inJustDecodeBounds = true)
                val options =
                    BitmapFactory.Options().apply {
                        inJustDecodeBounds = true
                    }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)

                // 3. Escalar con sample size para que el lado mayor sea máximo 1280 px
                val maxDimension = 1280
                ensureActive()
                options.inSampleSize = calculateInSampleSize(options, maxDimension, maxDimension)
                options.inJustDecodeBounds = false

                var bitmap =
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
                        ?: throw IllegalStateException(
                            "El archivo no pudo procesarse como imagen. Por favor recapture o seleccione otra imagen.",
                        )

                try {
                    ensureActive()
                    // 4. Rotar si la foto proviene con orientación EXIF (cámara)
                    if (rotationDegrees != 0f) {
                        bitmap = rotateBitmap(bitmap, rotationDegrees)
                    }

                    // 5. Escalar el bitmap para garantizar que el lado mayor no supere los 1280 px
                    bitmap = scaleBitmapToMaxDimension(bitmap, maxDimension)

                    // 6. Comprimir a JPEG al 78% de calidad
                    ensureActive()
                    val quality = 78
                    val stream = ByteArrayOutputStream()
                    bitmap.compress(Bitmap.CompressFormat.JPEG, quality, stream)
                    val compressedBytes = stream.toByteArray()

                    val nameWithoutExt = originalName.substringBeforeLast('.', originalName)
                    val newName = "$nameWithoutExt.jpg"
                    val newPickedFile =
                        PickedFile(
                            uri = uriString,
                            name = newName,
                            sizeBytes = compressedBytes.size.toLong(),
                            mimeType = "image/jpeg",
                        )

                    return@withContext Pair(compressedBytes, newPickedFile)
                } finally {
                    bitmap.recycle()
                    cleanTempCacheFiles()
                }
            }

        private fun getRotationFromExif(uriString: String): Float =
            try {
                val uri = Uri.parse(uriString)
                context.contentResolver.openInputStream(uri)?.use { inputStream ->
                    val exifInterface = ExifInterface(inputStream)
                    when (
                        exifInterface.getAttributeInt(
                            ExifInterface.TAG_ORIENTATION,
                            ExifInterface.ORIENTATION_NORMAL,
                        )
                    ) {
                        ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                        ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                        ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                        else -> 0f
                    }
                } ?: 0f
            } catch (_: Exception) {
                0f
            }

        private fun rotateBitmap(
            bitmap: Bitmap,
            degrees: Float,
        ): Bitmap {
            if (degrees == 0f) return bitmap
            val matrix = Matrix().apply { postRotate(degrees) }
            val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            if (rotated != bitmap) {
                bitmap.recycle()
            }
            return rotated
        }

        private fun scaleBitmapToMaxDimension(
            bitmap: Bitmap,
            maxDimension: Int = 1280,
        ): Bitmap {
            val width = bitmap.width
            val height = bitmap.height
            if (width <= maxDimension && height <= maxDimension) return bitmap

            val ratio = width.toFloat() / height.toFloat()
            val newWidth: Int
            val newHeight: Int
            if (width >= height) {
                newWidth = maxDimension
                newHeight = (maxDimension / ratio).toInt().coerceAtLeast(1)
            } else {
                newHeight = maxDimension
                newWidth = (maxDimension * ratio).toInt().coerceAtLeast(1)
            }

            val scaled = Bitmap.createScaledBitmap(bitmap, newWidth, newHeight, true)
            if (scaled != bitmap) {
                bitmap.recycle()
            }
            return scaled
        }

        private fun cleanTempCacheFiles() {
            try {
                context.cacheDir.listFiles()?.forEach { file ->
                    if (file.isFile && (file.name.startsWith("temp_") || file.name.endsWith(".tmp"))) {
                        file.delete()
                    }
                }
            } catch (_: Exception) {
                // Silenciar errores en la limpieza de archivos temporales
            }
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
    }

class SinCambiosException : Exception("No hiciste cambios en tu solicitud.")
