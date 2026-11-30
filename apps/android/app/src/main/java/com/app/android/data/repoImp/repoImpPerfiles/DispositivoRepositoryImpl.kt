package com.app.android.data.repoImp.repoImpPerfiles

import com.app.android.data.dataSource.dataSourcesPerfiles.DispositivoApiService
import com.app.android.data.dtos.dtosPerfiles.DispositivoRequestDTO
import com.app.android.domain.repoInterface.repoIntPerfiles.DispositivoRepositoryInt
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import java.io.IOException
import javax.inject.Inject
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class DispositivoRepositoryImpl
    @Inject
    constructor(
        private val apiService: DispositivoApiService,
    ) : DispositivoRepositoryInt {
        private suspend fun obtenerTokenFcm(): String =
            suspendCancellableCoroutine { cont ->
                FirebaseMessaging
                    .getInstance()
                    .token
                    .addOnSuccessListener { token -> if (cont.isActive) cont.resume(token) }
                    .addOnFailureListener { e -> if (cont.isActive) cont.resumeWithException(e) }
                    .addOnCanceledListener { cont.cancel() }
            }

        private suspend fun ejecutar(block: suspend () -> Unit): Result<Unit> =
            try {
                Result.success(block())
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Result.failure(e)
            }

        override suspend fun registrar(): Result<Unit> =
            ejecutar {
                apiService.registrar(DispositivoRequestDTO(obtenerTokenFcm()))
            }

        // Logout timeout (5 seconds max).
        // Uses withTimeoutOrNull so TimeoutCancellationException does not cancel logout.
        override suspend fun eliminar(): Result<Unit> =
            ejecutar {
                withTimeoutOrNull(5_000) {
                    apiService.eliminar(DispositivoRequestDTO(obtenerTokenFcm()))
                } ?: throw IOException("Tiempo agotado al eliminar el dispositivo")
            }
    }
