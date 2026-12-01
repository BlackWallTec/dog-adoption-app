package com.app.android.presentation.view.viewsDonativos

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.navigation.compose.hiltViewModel
import com.app.android.domain.entities.entitiesDonativos.ConstanciaArchivo
import com.app.android.presentation.designsystem.pages.QDatosFiscalesPage
import com.app.android.presentation.viewmodel.viewModelDonativos.DatosFiscalesUiState
import com.app.android.presentation.viewmodel.viewModelDonativos.DatosFiscalesViewModel
import com.app.android.presentation.viewmodel.viewModelDonativos.GuardarDatosFiscalesUiState
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val TIEMPO_AVISO_MS = 4000L

// ROUTE: conecta el DatosFiscalesViewModel con la page QDatosFiscalesPage (HU45)
@Composable
fun DatosFiscalesRoute(
    onBack: () -> Unit,
    onNavSelect: (Int) -> Unit = {},
    viewModel: DatosFiscalesViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsState()
    val guardarState by viewModel.guardarState.collectAsState()
    val context = LocalContext.current

    // 1 cuando se entra se cargan los datos
    LaunchedEffect(Unit) {
        viewModel.onLoadDatosFiscales()
    }

    val scope = rememberCoroutineScope()

    // Si escoge otro archivo antes de que acabe el anterior, el anterior se cancela
    var lectura by remember { mutableStateOf<Job?>(null) }

    // Abre los archivos del celular y el ViewModel se queda con la constancia.
    // Leer y comprimir va fuera del hilo principal para que la pantalla no se trabe.
    val selectorArchivo =
        rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@rememberLauncherForActivityResult // se salió sin escoger
            lectura?.cancel()
            viewModel.onConstanciaPreparando()
            lectura =
                scope.launch {
                    prepararArchivo(context, uri, "constancia")
                        .onSuccess {
                            viewModel.onConstanciaSeleccionada(
                                ConstanciaArchivo(nombre = it.nombre, tipo = it.tipo, bytes = it.bytes),
                                "%.1f MB · Lista para guardar".format(it.bytes.size / 1_048_576.0),
                            )
                        }.onFailure { viewModel.onConstanciaInvalida(it.message ?: "No se pudo leer el archivo.") }
                }
        }

    // Antes era snackbar: ahora el aviso sale en la page unos segundos y se quita
    LaunchedEffect(guardarState) {
        if (guardarState is GuardarDatosFiscalesUiState.Success || guardarState is GuardarDatosFiscalesUiState.Error) {
            delay(TIEMPO_AVISO_MS)
            viewModel.onMensajeMostrado()
        }
    }

    // 2 Traduccion de los dos estados a parametros para la page
    val success = uiState as? DatosFiscalesUiState.Success

    QDatosFiscalesPage(
        isLoading = uiState is DatosFiscalesUiState.Loading,
        loadError = (uiState as? DatosFiscalesUiState.Error)?.mensaje,
        data = success?.datos,
        hasSavedData = success?.yaGuardados ?: false,
        errors = success?.errores,
        onRfcChange = viewModel::onRfcChange,
        onBusinessNameChange = viewModel::onRazonSocialChange,
        onTaxRegimeChange = viewModel::onRegimenChange,
        onPostalCodeChange = viewModel::onCodigoPostalChange,
        onBillingEmailChange = viewModel::onCorreoChange,
        onPickCertificate = { selectorArchivo.launch(TIPOS_PERMITIDOS) },
        onSave = { viewModel.onGuardar() },
        onRetry = { viewModel.onLoadDatosFiscales() },
        onBack = onBack,
        onTabSelected = { onNavSelect(it.ordinal) },
        newCertificateName = success?.constanciaNueva?.nombre,
        certificateInfo = success?.infoConstancia,
        isSaving = guardarState is GuardarDatosFiscalesUiState.Loading,
        isSaved = guardarState is GuardarDatosFiscalesUiState.Success,
        saveError = (guardarState as? GuardarDatosFiscalesUiState.Error)?.mensaje,
    )
}
