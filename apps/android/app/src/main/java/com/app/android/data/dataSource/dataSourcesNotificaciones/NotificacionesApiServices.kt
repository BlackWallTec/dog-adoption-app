package com.app.android.data.dataSource.dataSourcesNotificaciones

import com.app.android.data.dtos.dtosNotificaciones.ApiResponseConteoNotificacionesDto
import com.app.android.data.dtos.dtosNotificaciones.ApiResponseNotificacionesDto
import com.app.android.data.dtos.dtosNotificaciones.ApiResponseNotificacionesSimpleDto
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.Path

// El AuthInterceptor ya agrega el Bearer y x-client: mobile
interface NotificacionesApiService {
    @GET("api/notificaciones")
    suspend fun fetchNotificacionesRemote(): ApiResponseNotificacionesDto

    @PATCH("api/notificaciones/{idNotificacion}/leida")
    suspend fun marcarLeidaRemote(
        @Path("idNotificacion") idNotificacion: String,
    ): ApiResponseNotificacionesSimpleDto

    @GET("api/notificaciones/no-leidas")
    suspend fun fetchConteoNoLeidasRemote(): ApiResponseConteoNotificacionesDto
}
