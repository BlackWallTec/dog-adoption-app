package com.app.android.domain.repoInterface.repoIntDonativos

import com.app.android.domain.entities.entitiesDonativos.ListaEspecie

interface NecesidadesEspecieRepositoryInt {
    // HU43: lo que necesita el refugio y cómo coordinar la entrega
    suspend fun getNecesidadesEspecie(): ListaEspecie
}
