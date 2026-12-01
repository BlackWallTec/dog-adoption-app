package com.app.android.domain.repoInterface.repoIntNotificaciones

import com.app.android.domain.entities.entitiesNotificaciones.Notificacion

// El usuario sale del token en todos los llamados
interface NotificacionesRepositoryInt {
    suspend fun getNotificaciones(): List<Notificacion>

    suspend fun marcarLeida(idNotificacion: String)

    suspend fun contarNoLeidas(): Int
}
