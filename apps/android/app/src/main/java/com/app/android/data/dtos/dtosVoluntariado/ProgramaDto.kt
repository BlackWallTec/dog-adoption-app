package com.app.android.data.dtos.dtosVoluntariado

import com.google.gson.annotations.SerializedName

// Envoltorio de la respuesta del backend: { "success": true, "data": [...] }
data class ProgramasResponseDto(
    @SerializedName("success") val success: Boolean,
    @SerializedName("data") val data: List<ProgramaDto>
)

data class ProgramaDto(
    @SerializedName("id_programa") val idPrograma: String,
    @SerializedName("tipo") val tipo: String,
    @SerializedName("nombre") val nombre: String,
    @SerializedName("estado_del_programa") val estadoDelPrograma: String?,
    @SerializedName("fecha_inicio") val fechaInicio: String,
    @SerializedName("fecha_fin") val fechaFin: String,
    // null = sin límite de lugares
    @SerializedName("cupo_maximo") val cupoMaximo: Int? = null,
    // Lugares que quedan; lo calcula el backend (cupo_maximo - inscritos Aceptado). null = sin límite
    @SerializedName("cupo_disponible") val cupoDisponible: Int? = null,
    @SerializedName("usuario_inscrito") val usuarioInscrito: Boolean? = null,
    // Lugar real del programa (columna ubicacion); null = el backend no lo mandó
    @SerializedName("ubicacion") val ubicacion: String? = null,
)
