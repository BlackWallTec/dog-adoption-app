package com.app.android.domain.entities.entitiesDonativos

// ENTITY: un artículo que el refugio necesita en especie (HU43)
data class NecesidadEspecie(
    val id: String,
    val nombre: String,
    val descripcion: String? = null,
    val categoria: String, // Alimento, Limpieza, Medicamento, Cobijas, Material u Otro
)
