package com.app.android.domain.entities.entitiesNotificaciones

// Aviso que el refugio le mandó al cliente (tablas mensaje y notifica)
data class Notificacion(
    val id: String,
    val titulo: String,
    val texto: String,
    val tipo: String,
    val fechaEnvio: String, // ISO del backend, ej. 2026-11-30T15:20:00
    val leida: Boolean,
)
