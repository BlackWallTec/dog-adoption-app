package com.app.android.domain.entities.entitiesDonativos

// ENTITY: lo que regresa GET /api/donativos/cliente/especie (HU43)
data class ListaEspecie(
    val necesidades: List<NecesidadEspecie>,
    val contacto: ContactoEntrega,
)
