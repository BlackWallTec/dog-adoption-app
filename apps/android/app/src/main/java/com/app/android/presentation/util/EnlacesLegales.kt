package com.app.android.presentation.util

import com.app.android.BuildConfig

/**
 * Enlaces y contacto de privacidad. El sitio y el correo salen de BuildConfig
 * (local.properties, o local.defaults.properties si no está ahí).
 * La URL pública de eliminación que se declara en Play Console es `<BASE_URL>/aviso-privacidad#eliminar-cuenta`.
 */
object EnlacesLegales {
    // Mismo criterio que ya usas en CompartirViewModel: BASE_URL termina en "/", se recorta.
    private val sitio = BuildConfig.BASE_URL.trimEnd('/')

    val AVISO_PRIVACIDAD = "$sitio/aviso-privacidad"

    val CORREO_PRIVACIDAD: String = BuildConfig.CORREO_PRIVACIDAD
}