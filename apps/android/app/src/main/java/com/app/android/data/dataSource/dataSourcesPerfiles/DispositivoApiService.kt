package com.app.android.data.dataSource.dataSourcesPerfiles

import com.app.android.data.dtos.dtosPerfiles.DispositivoRequestDTO
import retrofit2.http.Body
import retrofit2.http.HTTP
import retrofit2.http.POST

interface DispositivoApiService {
    @POST("api/perfiles/dispositivos")
    suspend fun registrar(
        @Body body: DispositivoRequestDTO,
    )

    @HTTP(method = "DELETE", path = "api/perfiles/dispositivos", hasBody = true)
    suspend fun eliminar(
        @Body body: DispositivoRequestDTO,
    )
}
