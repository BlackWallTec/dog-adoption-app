package com.app.android.domain.useCases.useCasesPerfiles

import com.app.android.domain.repoInterface.repoIntPerfiles.PerfilesRepositoryInt
import javax.inject.Inject

class EliminarCuentaUseCase @Inject constructor(private val repo: PerfilesRepositoryInt,
    ) {
    suspend operator fun invoke(): Result<Unit> = repo.eliminarCuenta()
}