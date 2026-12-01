package com.app.android.data.dtos.dtosPerfiles

import com.google.gson.annotations.SerializedName

// POST /perfiles/aviso/aceptar
data class AceptarAvisoRequestDTO(
    @SerializedName("version") val version: String,
)

data class AceptarAvisoResponseDTO(
    @SerializedName("ok") val ok: Boolean?,
    @SerializedName("version") val version: String? = null,
)
