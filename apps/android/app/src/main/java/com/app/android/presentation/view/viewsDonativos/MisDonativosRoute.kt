package com.app.android.presentation.view.viewsDonativos

import androidx.compose.runtime.Composable
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.app.android.presentation.designsystem.pages.QMisDonativosPage
import com.app.android.presentation.viewmodel.viewModelDonativos.MisDonativosViewModel

// ROUTE: conecta el MisDonativosViewModel con la page MisDonativosScreen (HU49)
@Composable
fun MisDonativosRoute(
    onBack: () -> Unit,
    onNavSelect: (Int) -> Unit = {},
    onDatosFiscales: () -> Unit = {},
    viewModel: MisDonativosViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()

    // al volver de Datos fiscales se revisa otra vez
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.revisarDatosFiscales() }

    QMisDonativosPage(
        isLoading = uiState.cargando,
        errorMessage = uiState.error,
        donations = uiState.donativos,
        onBack = onBack,
        onRetry = viewModel::cargar,
        onRequestCfdi = viewModel::onPedirCfdi,
        onTabSelected = { onNavSelect(it.ordinal) },
        sendingCfdiId = uiState.enviandoCfdi,
        infoMessage = uiState.mensaje,
        missingFiscalData = uiState.faltanDatosFiscales,
        onCompleteFiscalData = onDatosFiscales,
    )
}