package com.app.android.domain.useCases.useCasesDonativos

import com.app.android.domain.entities.entitiesDonativos.ListaEspecie
import com.app.android.domain.repoInterface.repoIntDonativos.NecesidadesEspecieRepositoryInt
import javax.inject.Inject

class ObtenerNecesidadesEspecieUseCase
    @Inject
    constructor(
        private val repository: NecesidadesEspecieRepositoryInt,
    ) {
        suspend operator fun invoke(): ListaEspecie = repository.getNecesidadesEspecie()
    }
