package com.app.android.domain.useCases.useCasesNotificaciones

import com.app.android.domain.repoInterface.repoIntNotificaciones.NotificacionesRepositoryInt
import javax.inject.Inject

class MarcarNotificacionLeidaUseCase
    @Inject
    constructor(
        private val repository: NotificacionesRepositoryInt,
    ) {
        suspend operator fun invoke(idNotificacion: String) = repository.marcarLeida(idNotificacion)
    }
