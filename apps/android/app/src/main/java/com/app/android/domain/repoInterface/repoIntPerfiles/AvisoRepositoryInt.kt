package com.app.android.domain.repoInterface.repoIntPerfiles

interface AvisoRepositoryInt {
    // Registra en el servidor que la persona aceptó esta versión del aviso de privacidad.
    suspend fun aceptar(version: String): Result<Unit>
}
