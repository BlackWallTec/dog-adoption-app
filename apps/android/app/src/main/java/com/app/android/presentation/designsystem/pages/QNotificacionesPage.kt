package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QStatus
import com.app.android.presentation.designsystem.atoms.QStatusChip
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.molecules.QIconLabel
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QDetailTemplate
import com.app.android.presentation.designsystem.templates.QStateContent
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme
import com.app.android.presentation.viewmodel.viewModelNotificaciones.NotificacionUi

private const val COLLAPSED_LINES = 2

/**
 * Avisos del cliente: lista de notificaciones, de la más nueva a la más vieja. Las no leídas llevan
 * el chip "Nuevo" y el título resaltado. Al tocar un aviso se abre su texto completo y se marca
 * como leído. Sin avisos muestra un estado vacío.
 *
 * Dueño: bloque 13 (Notificaciones Android).
 * Usa: QDetailTemplate, QStateContent, QCard, QStatusChip, QIconLabel.
 */
@Composable
fun QNotificacionesPage(
    isLoading: Boolean,
    errorMessage: String?,
    notifications: List<NotificacionUi>,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onOpen: (notificationId: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    QDetailTemplate(
        title = "Notificaciones",
        subtitle = "Novedades de tus solicitudes, donativos y voluntariados.",
        onBack = onBack,
        selectedTab = QTab.Ajustes,
        onTabSelected = {},
        modifier = modifier,
        showNavBar = false,
        scrollable = false,
    ) {
        QStateContent(
            isLoading = isLoading,
            errorMessage = errorMessage,
            onRetry = onRetry,
            modifier = Modifier.weight(1f),
            isEmpty = notifications.isEmpty(),
            emptyMessage = "No tienes avisos por ahora.\nAquí verás cuando haya novedades.",
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(QSpacing.m),
            ) {
                items(items = notifications, key = { it.id }) { notification ->
                    // Abierto/cerrado es solo de la pantalla; rememberSaveable lo conserva al girar el teléfono.
                    var expanded by rememberSaveable { mutableStateOf(false) }
                    NotificationCard(
                        notification = notification,
                        expanded = expanded,
                        onClick = {
                            expanded = !expanded
                            onOpen(notification.id)
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun NotificationCard(
    notification: NotificacionUi,
    expanded: Boolean,
    onClick: () -> Unit,
) {
    QCard(modifier = Modifier.fillMaxWidth(), onClick = onClick) {
        Column(verticalArrangement = Arrangement.spacedBy(QSpacing.s)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
            ) {
                QText(
                    text = notification.titulo,
                    style = if (notification.leida) QTextStyle.BodyStrong else QTextStyle.Title,
                    maxLines = 1,
                    modifier = Modifier.weight(1f),
                )
                if (!notification.leida) {
                    QStatusChip(text = "Nuevo", status = QStatus.Pending, icon = QIcons.Notifications)
                }
            }
            QText(
                text = notification.texto,
                color = if (notification.leida) QTheme.colors.textSecondary else QTheme.colors.textPrimary,
                maxLines = if (expanded) Int.MAX_VALUE else COLLAPSED_LINES,
            )
            QIconLabel(
                icon = QIcons.Clock,
                text = notification.fecha,
                iconTint = QTheme.colors.textSecondary,
                style = QTextStyle.Caption,
            )
        }
    }
}

private val previewNotifications =
    listOf(
        NotificacionUi(
            id = "1",
            titulo = "Solicitud aprobada",
            texto = "Tu solicitud de adopción fue aprobada. Pronto te contactaremos para los siguientes pasos.",
            fecha = "30 nov 2026, 15:20",
            leida = false,
        ),
        NotificacionUi(
            id = "2",
            titulo = "Donativo validado",
            texto = "Recibimos tu donativo. ¡Gracias por ayudar a los perritos del refugio!",
            fecha = "28 nov 2026, 10:05",
            leida = true,
        ),
        NotificacionUi(
            id = "3",
            titulo = "Programa cancelado",
            texto = "El programa al que te inscribiste fue cancelado. Revisa otros programas disponibles.",
            fecha = "25 nov 2026, 18:40",
            leida = true,
        ),
    )

@Composable
private fun PreviewNotificaciones(
    isLoading: Boolean = false,
    errorMessage: String? = null,
    notifications: List<NotificacionUi> = previewNotifications,
) {
    QarinoTheme {
        QNotificacionesPage(
            isLoading = isLoading,
            errorMessage = errorMessage,
            notifications = notifications,
            onBack = {},
            onRetry = {},
            onOpen = {},
        )
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QNotificacionesPage - lista")
@Composable
private fun QNotificacionesPagePreview() {
    PreviewNotificaciones()
}

@Preview(showBackground = true, heightDp = 800, name = "QNotificacionesPage - vacío")
@Composable
private fun QNotificacionesPageEmptyPreview() {
    PreviewNotificaciones(notifications = emptyList())
}

@Preview(showBackground = true, heightDp = 800, name = "QNotificacionesPage - error")
@Composable
private fun QNotificacionesPageErrorPreview() {
    PreviewNotificaciones(errorMessage = "No pudimos cargar tus avisos.")
}

@Preview(showBackground = true, heightDp = 800, name = "QNotificacionesPage - cargando")
@Composable
private fun QNotificacionesPageLoadingPreview() {
    PreviewNotificaciones(isLoading = true)
}
