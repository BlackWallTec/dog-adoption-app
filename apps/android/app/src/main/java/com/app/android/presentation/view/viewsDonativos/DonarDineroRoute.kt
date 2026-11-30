package com.app.android.presentation.view.viewsDonativos

import android.content.ClipData
import android.widget.Toast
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
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.navigation.compose.hiltViewModel
import com.app.android.domain.entities.entitiesDonativos.ComprobanteArchivo
import com.app.android.presentation.designsystem.pages.QDonarDineroPage
import com.app.android.presentation.viewmodel.viewModelDonativos.DonarDineroUiState
import com.app.android.presentation.viewmodel.viewModelDonativos.DonarDineroViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

// Datos que dio el refugio (30-nov). Si cambian se editan aquí; lo ideal es que el admin los capture (HU42)
private val datosBancarios =
    listOf(
        "Banco" to "Banregio",
        "Titular" to "Cariño Animal",
        "CLABE" to "058680000003005979",
        "Depósito en OXXO" to "4347983300136141",
    )

// ROUTE: conecta el DonarDineroViewModel con la page QDonarDineroPage (HU46)
@Composable
fun DonarDineroRoute(
    onBack: () -> Unit, // la pestaña Donar ya no tiene flecha, se queda para no mover la nav
    onEnviado: (String) -> Unit,
    onNavSelect: (Int) -> Unit = {},
    onVerMisDonativos: () -> Unit = {},
    viewModel: DonarDineroViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current
    val portapapeles = LocalClipboard.current
    val scope = rememberCoroutineScope()

    // El archivo se queda aqui, la page solo enseña el nombre o el error
    var comprobante by remember { mutableStateOf<ComprobanteArchivo?>(null) }
    var errorComprobante by remember { mutableStateOf<String?>(null) }

    // Si escoge otro archivo antes de que acabe el anterior, el anterior se cancela
    var lectura by remember { mutableStateOf<Job?>(null) }

    // Abre los archivos del celular (no necesita permisos).
    // Leer y comprimir va fuera del hilo principal para que la pantalla no se trabe.
    val selectorArchivo =
        rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@rememberLauncherForActivityResult // se salió sin escoger
            comprobante = null
            errorComprobante = null
            lectura?.cancel()
            lectura =
                scope.launch {
                    prepararArchivo(context, uri, "comprobante")
                        .onSuccess { comprobante = ComprobanteArchivo(nombre = it.nombre, tipo = it.tipo, bytes = it.bytes) }
                        .onFailure { errorComprobante = it.message ?: "No se pudo leer el archivo." }
                }
        }

    // CA-01: ya quedó en la BD, se pasa a la confirmación
    LaunchedEffect(uiState) {
        (uiState as? DonarDineroUiState.Enviado)?.let {
            viewModel.onEnviadoMostrado()
            onEnviado(it.monto)
        }
    }

    QDonarDineroPage(
        bankData = datosBancarios,
        receiptFileName = comprobante?.nombre,
        receiptError = errorComprobante,
        onPickReceipt = { selectorArchivo.launch(TIPOS_PERMITIDOS) },
        onRemoveReceipt = {
            comprobante = null
            errorComprobante = null
        },
        onCopy = { etiqueta, valor ->
            scope.launch { portapapeles.setClipEntry(ClipEntry(ClipData.newPlainText(etiqueta, valor))) }
            Toast.makeText(context, "Copiado", Toast.LENGTH_SHORT).show()
        },
        onSubmit = { monto, referencia ->
            // la page ya revisó que haya monto y comprobante
            comprobante?.let { viewModel.onEnviar(monto, referencia, it) }
        },
        onMyDonationsClick = onVerMisDonativos,
        onTabSelected = { onNavSelect(it.ordinal) },
        isSending = uiState is DonarDineroUiState.Enviando,
        sendError = (uiState as? DonarDineroUiState.Error)?.mensaje,
    )
}
