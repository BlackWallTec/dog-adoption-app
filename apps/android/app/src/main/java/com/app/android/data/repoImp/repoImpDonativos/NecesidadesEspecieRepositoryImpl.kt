package com.app.android.data.repoImp.repoImpDonativos

import com.app.android.data.dataSource.dataSourcesDonativos.DonativosApiService
import com.app.android.data.dtos.dtosDonativos.toDomain
import com.app.android.domain.entities.entitiesDonativos.ListaEspecie
import com.app.android.domain.repoInterface.repoIntDonativos.NecesidadesEspecieRepositoryInt
import javax.inject.Inject

class NecesidadesEspecieRepositoryImpl
    @Inject
    constructor(
        private val api: DonativosApiService,
    ) : NecesidadesEspecieRepositoryInt {
        // HU43: lista de necesidades y datos de contacto
        override suspend fun getNecesidadesEspecie(): ListaEspecie {
            val respuesta = api.fetchNecesidadesEspecieRemote()
            if (respuesta.success != true) {
                throw Exception(respuesta.message ?: "No se pudo cargar la lista de necesidades")
            }
            return respuesta.data.toDomain()
        }
    }
