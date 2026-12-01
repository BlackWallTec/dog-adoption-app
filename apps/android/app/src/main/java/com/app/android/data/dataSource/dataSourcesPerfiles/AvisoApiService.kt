package com.app.android.data.dataSource.dataSourcesPerfiles

import com.app.android.data.dtos.dtosPerfiles.AceptarAvisoRequestDTO
import com.app.android.data.dtos.dtosPerfiles.AceptarAvisoResponseDTO
import retrofit2.http.Body
import retrofit2.http.POST

interface AvisoApiService {
    @POST("api/perfiles/aviso/aceptar")
    suspend fun aceptar(
        @Body body: AceptarAvisoRequestDTO,
    ): AceptarAvisoResponseDTO
}
