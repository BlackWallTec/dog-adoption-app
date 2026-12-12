package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.domain.entities.entitiesCatalogo.CareParagraph
import com.app.android.domain.entities.entitiesCatalogo.FormattedSpecialCare
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QFloatingIconButton
import com.app.android.presentation.designsystem.atoms.QIcon
import com.app.android.presentation.designsystem.atoms.QStatus
import com.app.android.presentation.designsystem.atoms.QTag
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.model.QMediaItem
import com.app.android.presentation.designsystem.molecules.QCheckItem
import com.app.android.presentation.designsystem.molecules.QInfoMessage
import com.app.android.presentation.designsystem.molecules.QSection
import com.app.android.presentation.designsystem.organisms.QDogHeader
import com.app.android.presentation.designsystem.organisms.QInfoTileRow
import com.app.android.presentation.designsystem.organisms.QPhotoCarousel
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QBackground
import com.app.android.presentation.designsystem.templates.QDetailTemplate
import com.app.android.presentation.designsystem.templates.QStateContent
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

/**
 * Detalle de un perrito: carrusel de fotos/videos, encabezado (nombre, estado), fila de datos
 * (Edad, Sexo, Tamaño, Raza), ubicación debajo de esa fila y secciones opcionales (salud, características,
 * sobre mí, cuidados especiales). Una sección sin datos no se dibuja. Abajo a la derecha: botón flotante
 * verde de Compartir (solo ícono) junto a "¡Quiero Adoptar!".
 */
@Composable
fun QDetallePerroPage(
    isLoading: Boolean,
    errorMessage: String?,
    name: String,
    statusText: String,
    status: QStatus,
    location: String,
    media: List<QMediaItem>,
    infoTiles: List<Pair<String, String?>>,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onShare: () -> Unit,
    onAdoptClick: () -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    healthItems: List<String> = emptyList(),
    characteristics: List<String> = emptyList(),
    aboutMe: String = "",
    specialCare: FormattedSpecialCare? = null,
    isEmpty: Boolean = false,
    onVideoClick: (QMediaItem.Video) -> Unit = {},
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
) {
    val showContent = !isLoading && errorMessage == null && !isEmpty

    QDetailTemplate(
        title = name.ifBlank { "Detalle" },
        subtitle = "Conoce a tu posible compañero.",
        onBack = onBack,
        selectedTab = QTab.Catalogo,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
        background = QBackground.Plain,
        stickyAction =
            if (showContent) {
                {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(QSpacing.m),
                    ) {
                        QButton(
                            text = "¡Quiero Adoptar!",
                            onClick = onAdoptClick,
                            modifier = Modifier.weight(1f),
                            fillMaxWidth = true,
                        )
                        QFloatingIconButton(
                            icon = QIcons.Share,
                            contentDescription = "Compartir",
                            onClick = onShare,
                        )
                    }
                }
            } else {
                null
            },
    ) {
        QStateContent(
            isLoading = isLoading,
            errorMessage = errorMessage,
            onRetry = onRetry,
            isEmpty = isEmpty,
            emptyMessage = "No hay datos disponibles",
        ) {
            QPhotoCarousel(media = media, onVideoClick = onVideoClick)
            QInfoTileRow(items = infoTiles)

            QSection(title = "Disponibilidad") {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(QSpacing.m),
                    verticalArrangement = Arrangement.spacedBy(QSpacing.s),
                ) {
                    QDogHeader(
                        name = name,
                        statusText = statusText,
                        status = status,
                        location = location,
                    )
                }
            }

            if (healthItems.isNotEmpty()) {
                QSection(title = "Salud y cuidados") {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(QSpacing.m),
                        verticalArrangement = Arrangement.spacedBy(QSpacing.s),
                    ) {
                        healthItems.forEach { item -> QCheckItem(text = item) }
                    }
                }
            }

            if (characteristics.isNotEmpty()) {
                QSection(title = "Características") {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
                        verticalArrangement = Arrangement.spacedBy(QSpacing.s),
                    ) {
                        characteristics.forEach { item -> QTag(text = item) }
                    }
                }
            }

            if (aboutMe.isNotBlank()) {
                QSection(title = "Sobre mí") {
                    // 👈 Tarjeta estilizada con el color amarillo pastel de la marca
                    QCard(
                        modifier = Modifier.fillMaxWidth(),
                        containerColor = QTheme.colors.brand,
                    ) {
                        QText(
                            text = aboutMe,
                            style = QTextStyle.Body,
                            color = QTheme.colors.textPrimary,
                        )
                    }
                }
            }

            val careParagraphs = specialCare?.paragraphs.orEmpty()
            if (careParagraphs.isNotEmpty()) {
                QSection(title = "Cuidados especiales") {
                    Column(verticalArrangement = Arrangement.spacedBy(QSpacing.m)) {
                        careParagraphs.forEach { paragraph -> CareParagraphItem(paragraph = paragraph) }
                    }
                }
            }
        }
    }
}

// 👈 Componente especializado con fondo Azul de la marca para Cuidados Especiales
@Composable
private fun CareParagraphItem(paragraph: CareParagraph) {
    if (paragraph.isUrgentOrAlert) {
        // Alertas o urgencias (miedos, alergias, medicamentos): Destacadas con la tarjeta de aviso importante
        QInfoMessage(
            title = "Atención e indicaciones importantes",
            text = paragraph.text,
            important = true,
            icon = QIcons.Error,
        )
    } else {
        // Párrafos informativos estructurados en tarjeta con fondo azul suave de la marca (QTheme.colors.action)
        QCard(
            modifier = Modifier.fillMaxWidth(),
            containerColor = QTheme.colors.action.copy(alpha = 0.4f),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(QSpacing.m)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    QIcon(
                        icon = QIcons.PawOutline,
                        contentDescription = null,
                        tint = QTheme.colors.onAction,
                    )
                    QText(
                        text = "Recomendación de cuidado",
                        style = QTextStyle.Caption,
                        color = QTheme.colors.onAction,
                    )
                }

                QText(
                    text = paragraph.text,
                    style = QTextStyle.Body,
                    color = QTheme.colors.textPrimary,
                )

                if (paragraph.extractedItems.isNotEmpty()) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(QSpacing.s),
                        verticalArrangement = Arrangement.spacedBy(QSpacing.s),
                    ) {
                        paragraph.extractedItems.forEach { item ->
                            QTag(text = item)
                        }
                    }
                }
            }
        }
    }
}

private val previewCare =
    FormattedSpecialCare(
        hasContent = true,
        paragraphs =
            listOf(
                CareParagraph(text = "Se asusta con los sonidos fuertes y los truenos.", isUrgentOrAlert = true),
                CareParagraph(
                    text = "Para calmarlo le pueden dar juguetes, comida o una pelota.",
                    extractedItems = listOf("Juguetes", "Comida", "Una pelota"),
                ),
            ),
    )

@Composable
private fun PreviewDetalle(
    isLoading: Boolean = false,
    errorMessage: String? = null,
    aboutMe: String = "Me encantan los paseos largos y jugar con la pelota. Busco una familia paciente y cariñosa.",
) {
    QarinoTheme {
        QDetallePerroPage(
            isLoading = isLoading,
            errorMessage = errorMessage,
            name = "Firulais",
            statusText = "Disponible",
            status = QStatus.Positive,
            location = "Refugio Principal",
            media = emptyList(),
            infoTiles = listOf("Edad" to "5 años", "Sexo" to "Macho", "Tamaño" to "Chico", "Raza" to "Mestizo"),
            onBack = {},
            onRetry = {},
            onShare = {},
            onAdoptClick = {},
            onTabSelected = {},
            healthItems = listOf("Vacunado", "Esterilizado"),
            characteristics = listOf("Amigable con niños", "Convive con gatos"),
            aboutMe = aboutMe,
            specialCare = previewCare,
        )
    }
}

@Preview(showBackground = true, heightDp = 1400, name = "QDetallePerroPage - normal")
@Composable
private fun QDetallePerroPagePreview() {
    PreviewDetalle()
}

@Preview(showBackground = true, heightDp = 800, name = "QDetallePerroPage - cargando")
@Composable
private fun QDetallePerroPageLoadingPreview() {
    PreviewDetalle(isLoading = true)
}

@Preview(showBackground = true, heightDp = 800, name = "QDetallePerroPage - error")
@Composable
private fun QDetallePerroPageErrorPreview() {
    PreviewDetalle(errorMessage = "No pudimos cargar la información del perrito.")
}

@Preview(showBackground = true, heightDp = 1600, name = "QDetallePerroPage - texto largo")
@Composable
private fun QDetallePerroPageLongTextPreview() {
    PreviewDetalle(aboutMe = "Soy un perrito muy tranquilo. ".repeat(20))
}
