package com.app.android.domain.entities.entitiesCatalogo
import com.app.android.AppLog

data class Dog(
    val id: String,
    val nombre: String,
    val sexo: String,
    val edad: Int,
    val tamanoNum: Float,
    val descripcion: String,
    val cuidadoEspecial: String,
    val esterilizado: Boolean,
    val vacunado: Boolean,
    val estado: String,
    val fechaIngreso: String,
    // Tabla Raza
    val razaId: String,
    val razaNombre: String,
    val razaDescripcion: String,
    // Tabla Tamaño
    val tamanoId: String,
    val tamanoNombre: String,
    val tamanoDescripcion: String,
    // Tabla Perro-Carácter
    val perroCaracterId: String,
    val perroCaracterNombre: String,
    val perroCaracterDescripcion: String,
    // Tabla Multimedia
    val multimedia: List<MultimediaDog>,
)

// Una clase simple para el dominio
data class MultimediaDog(
    val url: String,
    val tipo: String,
    val fechaSubida: String,
)
