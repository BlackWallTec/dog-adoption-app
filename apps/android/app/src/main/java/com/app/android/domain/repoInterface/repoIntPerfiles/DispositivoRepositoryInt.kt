package com.app.android.domain.repoInterface.repoIntPerfiles

interface DispositivoRepositoryInt {
    suspend fun registrar(): Result<Unit>

    suspend fun eliminar(): Result<Unit>
}
