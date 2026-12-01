package com.app.android.data.repoImp.repoImpPerfiles

import com.app.android.data.dataSource.dataSourcesPerfiles.AvisoApiService
import com.app.android.data.dtos.dtosPerfiles.AceptarAvisoRequestDTO
import com.app.android.domain.repoInterface.repoIntPerfiles.AvisoRepositoryInt
import kotlinx.coroutines.CancellationException
import javax.inject.Inject

class AvisoRepositoryImpl
@Inject
constructor(
    private val apiService: AvisoApiService,
) : AvisoRepositoryInt {
    override suspend fun aceptar(version: String): Result<Unit> =
        try {
            apiService.aceptar(AceptarAvisoRequestDTO(version))
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
}
