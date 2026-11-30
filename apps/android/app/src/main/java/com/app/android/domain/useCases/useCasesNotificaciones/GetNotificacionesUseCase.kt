package com.app.android.domain.useCases.useCasesNotificaciones

import com.app.android.domain.entities.entitiesNotificaciones.Notificacion
import com.app.android.domain.repoInterface.repoIntNotificaciones.NotificacionesRepositoryInt
import javax.inject.Inject

class GetNotificacionesUseCase
    @Inject
    constructor(
        private val repository: NotificacionesRepositoryInt,
    ) {
        suspend operator fun invoke(): List<Notificacion> = repository.getNotificaciones()
    }
