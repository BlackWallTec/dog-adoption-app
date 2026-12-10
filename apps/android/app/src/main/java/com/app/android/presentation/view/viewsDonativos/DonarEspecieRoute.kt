package com.app.android.presentation.view.viewsDonativos

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.app.android.domain.entities.entitiesDonativos.ContactoEntrega
import com.app.android.domain.entities.entitiesDonativos.linkWhatsApp
import com.app.android.presentation.designsystem.pages.QDonarEspeciePage
import com.app.android.presentation.viewmodel.viewModelDonativos.DonarEspecieUiState
import com.app.android.presentation.viewmodel.viewModelDonativos.DonarEspecieViewModel

// Abre otra app (marcador, WhatsApp o Mapas); si no hay ninguna que lo abra, avisa
private fun abrir(
    context: Context,
    intent: Intent,
) {
    try {
        context.startActivity(intent)
    } catch (e: ActivityNotFoundException) {
        Toast.makeText(context, "No hay una app para abrir esto.", Toast.LENGTH_SHORT).show()
    }
}

// ROUTE: conecta el DonarEspecieViewModel con la page QDonarEspeciePage (HU43)
@Composable
fun DonarEspecieRoute(
    onBack: () -> Unit,
    onNavSelect: (Int) -> Unit = {},
    viewModel: DonarEspecieViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val lista = (uiState as? DonarEspecieUiState.Listo)?.lista
    val contacto = lista?.contacto ?: ContactoEntrega()

    QDonarEspeciePage(
        isLoading = uiState is DonarEspecieUiState.Cargando,
        errorMessage = (uiState as? DonarEspecieUiState.Error)?.mensaje,
        needs = lista?.necesidades.orEmpty(),
        contact = contacto,
        onBack = onBack,
        onRetry = viewModel::cargar,
        onCallClick = {
            contacto.telefono?.let { abrir(context, Intent(Intent.ACTION_DIAL, Uri.parse("tel:$it"))) }
        },
        onWhatsAppClick = {
            linkWhatsApp(contacto.whatsapp)?.let { abrir(context, Intent(Intent.ACTION_VIEW, Uri.parse(it))) }
        },
        onOpenMapClick = {
            contacto.direccion?.let {
                abrir(context, Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=${Uri.encode(it)}")))
            }
        },
        onTabSelected = { onNavSelect(it.ordinal) },
    )
}
