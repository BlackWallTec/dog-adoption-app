package com.app.android.data.repoImp.repoImpPerfiles

import com.app.android.data.dataSource.dataSourcesPerfiles.DispositivoApiService
import com.app.android.data.dtos.dtosPerfiles.DispositivoRequestDTO
import com.app.android.domain.repoInterface.repoIntPerfiles.DispositivoRepositoryInt
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import javax.inject.Inject
import kotlin.coroutines.resume

class DispositivoRepositoryImpl
    @Inject
    constructor(
        private val apiService: DispositivoApiService,
    ) : DispositivoRepositoryInt {
        private suspend fun fetchFcmToken(): String? =
            suspendCancellableCoroutine { continuation ->
                FirebaseMessaging
                    .getInstance()
                    .token
                    .addOnSuccessListener { token ->
                        if (continuation.isActive) continuation.resume(token) {}
                    }.addOnFailureListener { _ ->
                        if (continuation.isActive) continuation.resume(null) {}
                    }
            }

        private suspend fun <T> ejecutar(block: suspend () -> T): Result<T> =
            try {
                Result.success(block())
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Result.failure(e)
            }

        override suspend fun registrar(): Result<Unit> =
            ejecutar {
                val token = fetchFcmToken() ?: throw IllegalStateException("No se pudo obtener el token FCM")
                apiService.registrar(DispositivoRequestDTO(tokenFcm = token))
            }

        override suspend fun eliminar(): Result<Unit> =
            ejecutar {
                val token = fetchFcmToken() ?: return@ejecutar
                // Timeout de 5s para evitar que el logout se quede colgado si no hay red
                withTimeoutOrNull(5000) {
                    runCatching {
                        apiService.eliminar(DispositivoRequestDTO(tokenFcm = token))
                    }
                }
            }
    }
