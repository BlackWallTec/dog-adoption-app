package com.app.android.presentation.navigation

import java.net.URLEncoder

object PerrosEnlace {
    const val PATRON_ESQUEMA = "qarino://perro/{dogId}"

    fun https(baseUrl: String, dogId: String): String =
        "${baseUrl.trimEnd('/')}/perro?id=${URLEncoder.encode(dogId, "UTF-8")}"

    fun patronHttps(baseUrl: String): String =
        "${baseUrl.trimEnd('/')}/perro?id={dogId}"
}