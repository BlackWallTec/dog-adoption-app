package com.app.android.presentation.designsystem.organisms

import androidx.compose.runtime.compositionLocalOf

// Campana de la top bar para toda la app. La provee AppNavigation; en los previews no existe
// y QTopBar usa sus propios parámetros.
// visible = false oculta la campana (por ejemplo, sin sesion iniciada no hay avisos que ver).
data class QCampana(
    val noLeidas: Int,
    val alTocar: () -> Unit,
    val visible: Boolean = true,
)

val LocalCampana = compositionLocalOf<QCampana?> { null }