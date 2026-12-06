package com.app.android.data.repoImp.repoImpNotificaciones

import com.app.android.data.dataSource.dataSourcesNotificaciones.NotificacionesApiService
import com.app.android.data.dtos.dtosNotificaciones.toDomain
import com.app.android.domain.entities.entitiesNotificaciones.Notificacion
import com.app.android.domain.repoInterface.repoIntNotificaciones.NotificacionesRepositoryInt
import javax.inject.Inject

class NotificacionesRepositoryImpl
    @Inject
    constructor(
        private val api: NotificacionesApiService,
    ) : NotificacionesRepositoryInt {
        override suspend fun getNotificaciones(): List<Notificacion> {
            val respuesta = api.fetchNotificacionesRemote()
            if (respuesta.success != true) {
                throw Exception(respuesta.message ?: "No se pudieron cargar tus avisos")
            }
            // Sin id no se puede marcar como leída, así que no se muestra
            return respuesta.data
                .orEmpty()
                .map { it.toDomain() }
                .filter { it.id.isNotBlank() }
        }

        override suspend fun marcarLeida(idNotificacion: String) {
            val respuesta = api.marcarLeidaRemote(idNotificacion)
            if (respuesta.success != true) {
                throw Exception(respuesta.message ?: "No se pudo marcar el aviso como leído")
            }
        }

        override suspend fun contarNoLeidas(): Int = api.fetchConteoNoLeidasRemote().data?.noLeidas ?: 0
    }
