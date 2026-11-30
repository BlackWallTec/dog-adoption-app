package com.app.android.presentation.view.viewsSolicitudes

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.domain.entities.entitiesSolicitudes.DocumentType
import com.app.android.presentation.designsystem.pages.QDocumentosPage
import com.app.android.presentation.util.utilSolicitudes.readPickedFile
import com.app.android.presentation.viewmodel.viewModelSolicitudes.UploadDocumentsViewModel

// ROUTE: conecta UploadDocumentsViewModel con la página QDocumentosPage (paso 5)
@Composable
fun UploadDocumentsRoute(
    onBackClick: () -> Unit = {},
    onNotificacionesClick: () -> Unit = {},
    onContinuarClick: () -> Unit = {},
    onNavSelect: (Int) -> Unit = {},
    viewModel: UploadDocumentsViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var pendingType by rememberSaveable { mutableStateOf<DocumentType?>(null) }
    val filePicker =
        rememberLauncherForActivityResult(
            ActivityResultContracts.OpenDocument(),
        ) { uri ->
            val type = pendingType
            if (uri != null && type != null) {
                viewModel.onFileSelected(type, context.readPickedFile(uri))
            }
            pendingType = null
        }

    // La página muestra el error dentro del formulario; se limpia al elegir otro archivo.
    QDocumentosPage(
        state = uiState,
        onPickFile = { type ->
            viewModel.onErrorShown()
            pendingType = type
            filePicker.launch(arrayOf("application/pdf", "image/jpeg", "image/png"))
        },
        onBack = onBackClick,
        onContinue = { viewModel.onContinuarClicked(onSuccess = onContinuarClick) },
    )
}