package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QMainTabTemplate
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Inicio de la pestaña Donar (HU43): tres tarjetas para escoger cómo ayudar. Donar dinero, Donar en especie
 * y Mis donaciones. La página solo avisa qué botón se tocó; a dónde se va lo decide quien la conecta.
 *
 * Usa (obligatorio): QMainTabTemplate, QCard, QText, QButton.
 */
@Composable
fun QDonarPage(
    onDonateMoneyClick: () -> Unit,
    onDonateInKindClick: () -> Unit,
    onMyDonationsClick: () -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
) {
    QMainTabTemplate(
        title = "Donar",
        subtitle = null,
        selectedTab = QTab.Donar,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
        // fondo blanco para que se vean las tarjetas beige
    ) {
        QText(text = "Tu ayuda cambia vidas", style = QTextStyle.SectionTitle)

        OpcionDonar(
            title = "Donar dinero",
            description = "Transferencia bancaria para alimento, atención veterinaria y mantenimiento del refugio.",
            buttonText = "Donar dinero",
            onClick = onDonateMoneyClick,
        )
        OpcionDonar(
            title = "Donar en especie",
            description = "Croquetas, cobijas y medicinas para apoyar el día a día de los perritos.",
            buttonText = "Donar en especie",
            onClick = onDonateInKindClick,
        )
        OpcionDonar(
            title = "Mis Donaciones",
            description = null,
            buttonText = "Ver Mis Donaciones",
            onClick = onMyDonationsClick,
        )
    }
}

// Tarjeta beige con título, texto opcional y su botón
@Composable
private fun OpcionDonar(
    title: String,
    description: String?,
    buttonText: String,
    onClick: () -> Unit,
) {
    QCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(QSpacing.m)) {
            QText(text = title, style = QTextStyle.Title)
            description?.let { QText(text = it, color = QTheme.colors.textSecondary) }
            QButton(text = buttonText, onClick = onClick, fillMaxWidth = true)
        }
    }
}

@Preview(showBackground = true, heightDp = 1000, name = "QDonarPage")
@Composable
private fun QDonarPagePreview() {
    QarinoTheme {
        QDonarPage(
            onDonateMoneyClick = {},
            onDonateInKindClick = {},
            onMyDonationsClick = {},
            onTabSelected = {},
        )
    }
}
