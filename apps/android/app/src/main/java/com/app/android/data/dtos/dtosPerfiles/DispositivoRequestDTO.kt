package com.app.android.data.dtos.dtosPerfiles

import com.google.gson.annotations.SerializedName

data class DispositivoRequestDTO(
    @SerializedName("token_fcm") val tokenFcm: String,
)
