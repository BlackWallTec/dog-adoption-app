package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QCardPadding
import com.app.android.presentation.designsystem.atoms.QDivider
import com.app.android.presentation.designsystem.molecules.QListItem
import com.app.android.presentation.designsystem.molecules.QSection
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QMainTabTemplate
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Inicio de la pestaña Donar (HU43): Donar dinero y Donar en especie (Mis donativos se abre desde Mi Cuenta). Usa la misma estructura
 * que la pestaña Mi Cuenta (QConfiguracionPage): QMainTabTemplate con subtítulo, y el contenido en QSection ->
 * QCard -> QListItem separados por QDivider. La página solo avisa qué renglón se tocó; a dónde se va lo decide
 * quien la conecta.
 *
 * Usa (obligatorio): QMainTabTemplate, QSection, QCard, QListItem, QDivider.
 */
@Composable
fun QDonarPage(
    onDonateMoneyClick: () -> Unit,
    onDonateInKindClick: () -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
) {
    QMainTabTemplate(
        title = "Donar",
        subtitle = "Tu ayuda cambia vidas.",
        selectedTab = QTab.Donar,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
    ) {
        QSection(title = "Ayuda al refugio") {
            QCard(modifier = Modifier.fillMaxWidth(), contentPadding = QCardPadding.List) {
                QListItem(
                    title = "Donar dinero",
                    onClick = onDonateMoneyClick,
                    subtitle = "Transferencia bancaria para alimento, atención veterinaria y mantenimiento del refugio.",
                    icon = QIcons.Money,
                )
                QDivider()
                QListItem(
                    title = "Donar en especie",
                    onClick = onDonateInKindClick,
                    subtitle = "Croquetas, cobijas y medicinas para apoyar el día a día de los perritos.",
                    icon = QIcons.Package,
                )
            }
        }
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QDonarPage")
@Composable
private fun QDonarPagePreview() {
    QarinoTheme {
        QDonarPage(
            onDonateMoneyClick = {},
            onDonateInKindClick = {},
            onTabSelected = {},
        )
    }
}
