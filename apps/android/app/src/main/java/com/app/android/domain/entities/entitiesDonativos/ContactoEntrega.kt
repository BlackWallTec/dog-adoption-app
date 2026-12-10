package com.app.android.domain.entities.entitiesDonativos

// ENTITY: datos para coordinar la entrega en el refugio (HU43). Lo que no capture el admin llega en null
data class ContactoEntrega(
    val telefono: String? = null,
    val whatsapp: String? = null,
    val direccion: String? = null,
) {
    val sinDatos: Boolean
        get() = telefono == null && whatsapp == null && direccion == null
}

// Solo deja los números (el admin ya los guarda limpios, esto es por si acaso)
private fun soloDigitos(numero: String) = numero.filter { it.isDigit() }

// Link de WhatsApp: si son 10 dígitos se le pone 52 (México); si trae + se quita
fun linkWhatsApp(numero: String?): String? {
    val digitos = numero?.let { soloDigitos(it) }.orEmpty()
    if (digitos.isEmpty()) return null
    val conLada = if (digitos.length == 10) "52$digitos" else digitos
    return "https://wa.me/$conLada"
}

// Teléfono para mostrar: 81 1234 5678 o +52 81 1234 5678; si no cuadra se deja como viene
fun formatearTelefono(numero: String): String {
    val digitos = soloDigitos(numero)
    return when {
        digitos.length == 10 -> "${digitos.substring(0, 2)} ${digitos.substring(2, 6)} ${digitos.substring(6)}"
        digitos.length == 12 && digitos.startsWith("52") ->
            "+52 ${digitos.substring(2, 4)} ${digitos.substring(4, 8)} ${digitos.substring(8)}"
        else -> numero
    }
}
