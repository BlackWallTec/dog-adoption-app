package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.domain.entities.entitiesDonativos.ContactoEntrega
import com.app.android.domain.entities.entitiesDonativos.NecesidadEspecie
import com.app.android.domain.entities.entitiesDonativos.formatearTelefono
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QDivider
import com.app.android.presentation.designsystem.atoms.QIcon
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.molecules.QIconLabel
import com.app.android.presentation.designsystem.molecules.QSection
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QDetailTemplate
import com.app.android.presentation.designsystem.templates.QStateContent
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Donar en especie (HU43): lista de lo que necesita el refugio (ícono por categoría, nombre y descripción),
 * datos para coordinar la entrega (Llamar / WhatsApp, cada botón solo si hay número) y la ubicación.
 * Abrir el marcador, WhatsApp o Mapas lo hace quien conecta la página; aquí solo se avisa el toque.
 *
 * Usa (obligatorio): QDetailTemplate, QStateContent, QSection, QCard, QDivider, QIconLabel, QButton.
 */
@Composable
fun QDonarEspeciePage(
    isLoading: Boolean,
    errorMessage: String?,
    needs: List<NecesidadEspecie>,
    contact: ContactoEntrega,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onCallClick: () -> Unit,
    onWhatsAppClick: () -> Unit,
    onOpenMapClick: () -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
) {
    QDetailTemplate(
        title = "Donar en especie",
        subtitle = "Volver a Donar",
        onBack = onBack,
        selectedTab = QTab.Donar,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
    ) {
        QStateContent(isLoading = isLoading, errorMessage = errorMessage, onRetry = onRetry) {
            QText(text = "Tu ayuda también puede llegar en alimento, cuidados y abrigo para los perritos.")

            QSection(title = "¿Qué necesita el refugio?") {
                ListaNecesidades(needs = needs)
            }

            QSection(title = "Coordina tu entrega") {
                TarjetaContacto(contact = contact, onCallClick = onCallClick, onWhatsAppClick = onWhatsAppClick)
            }

            QText(
                text = "Antes de visitar el refugio, escríbenos para confirmar las necesidades y coordinar tu entrega.",
                style = QTextStyle.Caption,
            )

            TarjetaUbicacion(direccion = contact.direccion, onOpenMapClick = onOpenMapClick)
        }
    }
}

// Ícono según la categoría que eligió el admin; si llega otra cosa va el genérico
private fun iconoCategoria(categoria: String): ImageVector =
    when (categoria) {
        "Alimento" -> QIcons.Food
        "Limpieza" -> QIcons.Cleaning
        "Medicamento" -> QIcons.Medicine
        "Cobijas" -> QIcons.Bed
        "Material" -> QIcons.Package
        else -> QIcons.Category
    }

// Una sola tarjeta con todos los artículos y separadores entre renglones
@Composable
private fun ListaNecesidades(needs: List<NecesidadEspecie>) {
    QCard(modifier = Modifier.fillMaxWidth()) {
        if (needs.isEmpty()) {
            QText(text = "El refugio todavía no publica su lista de necesidades.", color = QTheme.colors.textSecondary)
        }
        needs.forEachIndexed { index, necesidad ->
            if (index > 0) QDivider(modifier = Modifier.padding(vertical = QSpacing.m))
            Row(horizontalArrangement = Arrangement.spacedBy(QSpacing.m), verticalAlignment = Alignment.Top) {
                QIcon(icon = iconoCategoria(necesidad.categoria), contentDescription = null, tint = QTheme.colors.onAction)
                Column(verticalArrangement = Arrangement.spacedBy(QSpacing.xxs)) {
                    QText(text = necesidad.nombre, style = QTextStyle.BodyStrong)
                    necesidad.descripcion?.let { QText(text = it, style = QTextStyle.Caption) }
                }
            }
        }
    }
}

@Composable
private fun TarjetaContacto(
    contact: ContactoEntrega,
    onCallClick: () -> Unit,
    onWhatsAppClick: () -> Unit,
) {
    QCard(modifier = Modifier.fillMaxWidth()) {
        if (contact.sinDatos) {
            QText(text = "El refugio todavía no publica sus datos de contacto.", color = QTheme.colors.textSecondary)
            return@QCard
        }
        Column(verticalArrangement = Arrangement.spacedBy(QSpacing.s)) {
            // si solo hay WhatsApp se enseña ese número
            (contact.telefono ?: contact.whatsapp)?.let {
                QIconLabel(
                    icon = QIcons.Phone,
                    text = formatearTelefono(it),
                    iconTint = QTheme.colors.onAction,
                    style = QTextStyle.BodyStrong,
                )
            }
            QText(text = "Refugio Qariño Animal", style = QTextStyle.BodyStrong)
            contact.direccion?.let { QText(text = it, style = QTextStyle.Caption) }

            if (contact.telefono != null || contact.whatsapp != null) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = QSpacing.s),
                    horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
                ) {
                    if (contact.telefono != null) {
                        QButton(text = "Llamar", onClick = onCallClick, icon = QIcons.Phone, modifier = Modifier.weight(1f))
                    }
                    if (contact.whatsapp != null) {
                        QButton(text = "WhatsApp", onClick = onWhatsAppClick, icon = QIcons.Chat, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

// Sin dirección solo avisa; con dirección se puede tocar para abrir Mapas
@Composable
private fun TarjetaUbicacion(
    direccion: String?,
    onOpenMapClick: () -> Unit,
) {
    QCard(
        modifier = Modifier.fillMaxWidth(),
        onClick = if (direccion != null) onOpenMapClick else null,
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(QSpacing.m), verticalAlignment = Alignment.CenterVertically) {
            QIcon(icon = QIcons.Map, contentDescription = null, tint = QTheme.colors.onAction)
            Column(verticalArrangement = Arrangement.spacedBy(QSpacing.xxs)) {
                if (direccion != null) {
                    QText(text = "Ver ubicación en Mapas", style = QTextStyle.BodyStrong)
                } else {
                    QText(text = "Ubicación pendiente de confirmar", style = QTextStyle.BodyStrong)
                    QText(text = "Se mostrará cuando el refugio confirme su ubicación.", style = QTextStyle.Caption)
                }
            }
        }
    }
}

private val previewNecesidades =
    listOf(
        NecesidadEspecie(id = "1", nombre = "Croquetas para perro adulto", descripcion = "Costales de 20 kg", categoria = "Alimento"),
        NecesidadEspecie(id = "2", nombre = "Cloro y jabón", descripcion = null, categoria = "Limpieza"),
        NecesidadEspecie(id = "3", nombre = "Desparasitante", descripcion = "Para perros de 10 a 20 kg", categoria = "Medicamento"),
        NecesidadEspecie(id = "4", nombre = "Cobijas", descripcion = "Usadas en buen estado", categoria = "Cobijas"),
        NecesidadEspecie(id = "5", nombre = "Correas", descripcion = null, categoria = "Material"),
    )

private val previewContacto =
    ContactoEntrega(
        telefono = "8112345678",
        whatsapp = "8112345678",
        direccion = "Av. Siempre Viva 123, Col. Centro, Monterrey, N.L.",
    )

@Composable
private fun PreviewEspecie(
    needs: List<NecesidadEspecie>,
    contact: ContactoEntrega,
) {
    QarinoTheme {
        QDonarEspeciePage(
            isLoading = false,
            errorMessage = null,
            needs = needs,
            contact = contact,
            onBack = {},
            onRetry = {},
            onCallClick = {},
            onWhatsAppClick = {},
            onOpenMapClick = {},
            onTabSelected = {},
        )
    }
}

@Preview(showBackground = true, heightDp = 1400, name = "QDonarEspeciePage - con datos")
@Composable
private fun QDonarEspeciePagePreview() {
    PreviewEspecie(needs = previewNecesidades, contact = previewContacto)
}

@Preview(showBackground = true, heightDp = 1400, name = "QDonarEspeciePage - lista vacía")
@Composable
private fun QDonarEspeciePageVaciaPreview() {
    PreviewEspecie(needs = emptyList(), contact = previewContacto)
}

@Preview(showBackground = true, heightDp = 1400, name = "QDonarEspeciePage - sin contacto")
@Composable
private fun QDonarEspeciePageSinContactoPreview() {
    PreviewEspecie(needs = previewNecesidades, contact = ContactoEntrega())
}
