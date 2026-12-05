package com.app.android.data.dtos.dtosNotificaciones

import com.app.android.domain.entities.entitiesNotificaciones.Notificacion
import com.google.gson.annotations.SerializedName

// Respuesta de GET /api/notificaciones
data class ApiResponseNotificacionesDto(
    @SerializedName("success") val success: Boolean?,
    @SerializedName("data") val data: List<NotificacionDto>?,
    @SerializedName("message") val message: String?,
)

data class NotificacionDto(
    @SerializedName("id_mensaje") val idMensaje: String?,
    @SerializedName("titulo") val titulo: String?,
    @SerializedName("texto") val texto: String?,
    @SerializedName("tipo") val tipo: String?,
    @SerializedName("fecha_envio") val fechaEnvio: String?,
    @SerializedName("leido") val leido: Boolean?,
)

// Respuesta de GET /api/notificaciones/no-leidas
data class ApiResponseConteoNotificacionesDto(
    @SerializedName("success") val success: Boolean?,
    @SerializedName("data") val data: ConteoNotificacionesDto?,
    @SerializedName("message") val message: String?,
)

data class ConteoNotificacionesDto(
    @SerializedName("no_leidas") val noLeidas: Int?,
)

// Respuesta de PATCH /api/notificaciones/:id/leida
data class ApiResponseNotificacionesSimpleDto(
    @SerializedName("success") val success: Boolean?,
    @SerializedName("message") val message: String?,
)

// tipo es character(30) en la BD: llega con espacios al final
fun NotificacionDto.toDomain() =
    Notificacion(
        id = idMensaje.orEmpty(),
        titulo = titulo.orEmpty(),
        texto = texto.orEmpty(),
        tipo = tipo.orEmpty().trim(),
        fechaEnvio = fechaEnvio.orEmpty(),
        leida = leido == true,
    )
