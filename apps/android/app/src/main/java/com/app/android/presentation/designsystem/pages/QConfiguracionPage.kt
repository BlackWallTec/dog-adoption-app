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
 * Mi Cuenta (antes Ajustes; sigue siendo QTab.Ajustes): "Mi cuenta" junta lo de la persona (sus datos y sus datos fiscales) y
 * "Mi actividad" lo que ha hecho en la app (solicitudes, programas y donativos). Solo tiene los renglones
 * cuya pantalla ya existe.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QMainTabTemplate, QSection, QCard, QListItem, QDivider.
 * Reemplaza a: ConfiguracionScreen.
 */
@Composable
fun QConfiguracionPage(
    onMyAccountClick: () -> Unit,
    onMyRequestsClick: () -> Unit,
    onMyProgramsClick: () -> Unit,
    onFiscalDataClick: () -> Unit,
    onMyDonationsClick: () -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
    onPrivacyClick: () -> Unit = {},
) {
    QMainTabTemplate(
        title = "Mi Cuenta",
        subtitle = "Administra tu cuenta y tus preferencias.",
        selectedTab = QTab.Ajustes,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
    ) {
        QSection(title = "Mi cuenta") {
            QCard(modifier = Modifier.fillMaxWidth(), contentPadding = QCardPadding.List) {
                QListItem(
                    title = "Mis datos",
                    onClick = onMyAccountClick,
                    subtitle = "Nombre, teléfono y dirección",
                    icon = QIcons.Email,
                )
                QDivider()
                QListItem(
                    title = "Datos fiscales",
                    onClick = onFiscalDataClick,
                    subtitle = "Para tus comprobantes deducibles",
                    icon = QIcons.Document,
                )
            }
        }

        QSection(title = "Mi actividad") {
            QCard(modifier = Modifier.fillMaxWidth(), contentPadding = QCardPadding.List) {
                QListItem(title = "Mis solicitudes", onClick = onMyRequestsClick, icon = QIcons.Requests)
                QDivider()
                QListItem(title = "Mis programas", onClick = onMyProgramsClick, icon = QIcons.Help)
                QDivider()
                QListItem(title = "Mis donativos", onClick = onMyDonationsClick, icon = QIcons.Donate)
            }
        }

        QSection(title = "Privacidad") {
            QCard(modifier = Modifier.fillMaxWidth(), contentPadding = QCardPadding.List) {
                QListItem(
                    title = "Aviso de privacidad",
                    onClick = onPrivacyClick,
                    subtitle = "Cómo cuidamos tus datos",
                    icon = QIcons.Lock,
                )
            }
        }
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QConfiguracionPage")
@Composable
private fun QConfiguracionPagePreview() {
    QarinoTheme {
        QConfiguracionPage(
            onMyAccountClick = {},
            onMyRequestsClick = {},
            onMyProgramsClick = {},
            onFiscalDataClick = {},
            onMyDonationsClick = {},
            onTabSelected = {},
            notificationCount = 3,
        )
    }
}
