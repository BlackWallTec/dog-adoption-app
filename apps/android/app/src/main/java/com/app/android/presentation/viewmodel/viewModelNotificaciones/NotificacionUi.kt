package com.app.android.presentation.viewmodel.viewModelNotificaciones

import com.app.android.domain.entities.entitiesNotificaciones.Notificacion
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale

// Lo que la pantalla necesita de cada aviso, con la fecha ya lista para mostrar
data class NotificacionUi(
    val id: String,
    val titulo: String,
    val texto: String,
    val fecha: String,
    val leida: Boolean,
)

private val formatoFecha = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.forLanguageTag("es-MX"))

// fecha_envio llega en UTC sin zona ("2026-11-30T21:20:00" o "2026-11-30 21:20:00.123"),
// se pasa a la hora del teléfono. Si no se puede leer, se deja como llegó.
fun Notificacion.toUi(zona: ZoneId = ZoneId.systemDefault()): NotificacionUi =
    NotificacionUi(
        id = id,
        titulo = titulo,
        texto = texto,
        fecha = formatearFecha(fechaEnvio, zona),
        leida = leida,
    )

internal fun formatearFecha(
    fechaEnvio: String,
    zona: ZoneId,
): String =
    try {
        LocalDateTime
            .parse(fechaEnvio.take(16).replace(' ', 'T'))
            .atOffset(ZoneOffset.UTC)
            .atZoneSameInstant(zona)
            .format(formatoFecha)
    } catch (e: Exception) {
        fechaEnvio
    }
