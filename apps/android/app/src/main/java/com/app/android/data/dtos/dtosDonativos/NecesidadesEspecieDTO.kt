package com.app.android.data.dtos.dtosDonativos

import com.app.android.domain.entities.entitiesDonativos.ContactoEntrega
import com.app.android.domain.entities.entitiesDonativos.ListaEspecie
import com.app.android.domain.entities.entitiesDonativos.NecesidadEspecie
import com.google.gson.annotations.SerializedName

// Respuesta de GET /api/donativos/cliente/especie (HU43)
data class ApiResponseEspecieDto(
    @SerializedName("success") val success: Boolean?,
    @SerializedName("data") val data: EspecieDataDto?,
    @SerializedName("message") val message: String?,
)

data class EspecieDataDto(
    @SerializedName("necesidades") val necesidades: List<NecesidadEspecieDto>?,
    @SerializedName("contacto") val contacto: ContactoEntregaDto?,
)

data class NecesidadEspecieDto(
    @SerializedName("idNecesidad") val idNecesidad: String?,
    @SerializedName("nombre") val nombre: String?,
    @SerializedName("descripcion") val descripcion: String?,
    @SerializedName("categoria") val categoria: String?,
)

data class ContactoEntregaDto(
    @SerializedName("telefono") val telefono: String?,
    @SerializedName("whatsapp") val whatsapp: String?,
    @SerializedName("direccion") val direccion: String?,
)

// "" o puros espacios cuentan como vacío
private fun String?.limpio() = this?.trim()?.takeIf { it.isNotEmpty() }

fun NecesidadEspecieDto.toDomain() =
    NecesidadEspecie(
        id = idNecesidad.orEmpty(),
        nombre = nombre.limpio().orEmpty(),
        descripcion = descripcion.limpio(),
        categoria = categoria.limpio() ?: "Otro",
    )

fun ContactoEntregaDto?.toDomain() =
    ContactoEntrega(
        telefono = this?.telefono.limpio(),
        whatsapp = this?.whatsapp.limpio(),
        direccion = this?.direccion.limpio(),
    )

fun EspecieDataDto?.toDomain() =
    ListaEspecie(
        necesidades = this?.necesidades.orEmpty().map { it.toDomain() },
        contacto = this?.contacto.toDomain(),
    )
