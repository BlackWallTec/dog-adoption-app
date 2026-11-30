package com.app.android.presentation.view.viewsSolicitudes

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.app.android.presentation.designsystem.pages.QMisSolicitudesPage
import com.app.android.presentation.viewmodel.viewModelSolicitudes.EdicionUiState
import com.app.android.presentation.viewmodel.viewModelSolicitudes.MisSolicitudesUiState
import com.app.android.presentation.viewmodel.viewModelSolicitudes.MisSolicitudesViewModel

// Conecta MisSolicitudesViewModel con la page QMisSolicitudesPage
@Composable
fun MisSolicitudesRoute(
    idUsuario: String, // sale de la sesión
    onIrAConfirmar: () -> Unit, // el borrador de edición está listo
    onVerCatalogo: () -> Unit,
    onNavSelect: (Int) -> Unit, // barra de abajo
    viewModel: MisSolicitudesViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsState()
    val edicionState by viewModel.edicionState.collectAsState()
    val context = LocalContext.current

    // Cada vez que se entra se piden las solicitudes
    LaunchedEffect(Unit) {
        viewModel.onLoadSolicitudes()
    }

    // Resultado de tocar "Editar": navegar a Confirmar o avisar por qué no se pudo
    LaunchedEffect(edicionState) {
        when (val estado = edicionState) {
            is EdicionUiState.Lista -> {
                onIrAConfirmar()
                viewModel.onEdicionAtendida()
            }

            is EdicionUiState.NoEditable -> {
                Toast.makeText(context, estado.mensaje, Toast.LENGTH_LONG).show()
                viewModel.onEdicionAtendida()
            }

            is EdicionUiState.Error -> {
                Toast.makeText(context, estado.mensaje, Toast.LENGTH_LONG).show()
                viewModel.onEdicionAtendida()
            }

            else -> Unit
        }
    }

    // Se traducen los tres estados a parámetros para la page
    QMisSolicitudesPage(
        isLoading = uiState is MisSolicitudesUiState.Loading,
        errorMessage = (uiState as? MisSolicitudesUiState.Error)?.mensaje,
        requests = (uiState as? MisSolicitudesUiState.Success)?.solicitudes.orEmpty(),
        onRetry = { viewModel.onLoadSolicitudes() },
        onEditClick = { idSolicitud -> viewModel.onEditar(idUsuario, idSolicitud) },
        onCatalogClick = onVerCatalogo,
        onTabSelected = { onNavSelect(it.ordinal) },
    )
}