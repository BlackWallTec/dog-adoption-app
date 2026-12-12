package com.app.android.presentation.util

import java.util.Locale

private val LOCALE_MX: Locale = Locale.forLanguageTag("es-MX")

// "Menos de 1 año", "1 año", "5 años".
fun formatearEdad(anios: Int): String =
    when {
        anios <= 0 -> "Menos de 1 año"
        anios == 1 -> "1 año"
        else -> "$anios años"
    }

// "8/25 lugares ocupados · 1 disponible" / "... · 17 disponibles".
fun formatearCupo(
    ocupados: Int,
    maximo: Int,
): String {
    val disponibles = (maximo - ocupados).coerceAtLeast(0)
    val textoDisponibles = if (disponibles == 1) "1 disponible" else "$disponibles disponibles"
    return "$ocupados/$maximo lugares ocupados · $textoDisponibles"
}

// "17 lugares disponibles" / "1 lugar disponible" / "0 lugares disponibles". Solo lo que queda, sin ocupados/máximo.
fun formatearDisponibles(
    ocupados: Int,
    maximo: Int,
): String {
    val disponibles = (maximo - ocupados).coerceAtLeast(0)
    return if (disponibles == 1) "1 lugar disponible" else "$disponibles lugares disponibles"
}

fun formatearInscritos(inscritos: Int): String = if (inscritos == 1) "1 inscrito" else "$inscritos inscritos"

// "$1,500.00 MXN", siempre en es-MX sin importar el idioma del teléfono.
fun formatearMonto(monto: Double): String = "\$" + String.format(LOCALE_MX, "%,.2f", monto) + " MXN"

// Para el monto que llega como texto por la ruta; si no se puede leer, lo deja como venía.
fun formatearMonto(monto: String): String =
    monto
        .trim()
        .replace(",", "")
        .toDoubleOrNull()
        ?.let { formatearMonto(it) } ?: "\$$monto MXN"

// "1.5 MB" o "800 KB", con punto decimal fijo.
fun formatearTamano(bytes: Long): String =
    if (bytes >= 1_048_576) String.format(LOCALE_MX, "%.1f MB", bytes / 1_048_576.0) else "${bytes / 1024} KB"
