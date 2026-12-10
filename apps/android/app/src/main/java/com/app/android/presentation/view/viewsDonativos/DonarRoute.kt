package com.app.android.presentation.view.viewsDonativos

import androidx.compose.runtime.Composable
import com.app.android.presentation.designsystem.pages.QDonarPage

// ROUTE: inicio de la pestaña Donar (HU43). No tiene ViewModel, solo reparte a cada pantalla
@Composable
fun DonarRoute(
    onDonarDinero: () -> Unit,
    onDonarEspecie: () -> Unit,
    onMisDonativos: () -> Unit,
    onNavSelect: (Int) -> Unit = {},
) {
    QDonarPage(
        onDonateMoneyClick = onDonarDinero,
        onDonateInKindClick = onDonarEspecie,
        onMyDonationsClick = onMisDonativos,
        onTabSelected = { onNavSelect(it.ordinal) },
    )
}
