package com.app.android.presentation.designsystem.templates

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.zIndex
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.organisms.QNavBar
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.organisms.QTopBar
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

enum class QBackground { Default, Plain }

/**
 * Base de TODAS las pantallas: topBar arriba (pegada), contenido con padding horizontal
 * QSpacing.screenHorizontal y vertical QSpacing.l, separación entre hijos QSpacing.l, scroll vertical
 * si scrollable, stickyAction (botón fijo) encima de bottomBar con padding QSpacing.screenHorizontal,
 * bottomBar abajo (pegada). Si hay bottomBar, ella misma pinta su color hasta abajo de la barra del sistema
 * (QNavBar lo hace); si no hay (null), el scaffold deja ese espacio con el color de fondo de la pantalla. Fondo: Default = colors.background (#F3EEDF), Plain =
 * colors.backgroundPlain (#FFFFFF) en TODA la pantalla incluida la nav bar. Si scrollable=false el
 * contenido debe poder usar LazyColumn/LazyVerticalGrid (no anidar scroll).
 *
 * Dueño: P4 (Templates).
 */
@Composable
fun QScreenScaffold(
    topBar: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    bottomBar: (@Composable () -> Unit)? = null,
    stickyAction: (@Composable () -> Unit)? = null,
    background: QBackground = QBackground.Default,
    scrollable: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val screenColor = background.toColor()

    Column(
        modifier =
            modifier
                .fillMaxSize()
                .background(screenColor)
                // Con el teclado abierto, el botón fijo y la nav bar quedan encima de él.
                .imePadding(),
    ) {
        // zIndex: la sombra de la top bar se dibuja encima del contenido.
        Box(modifier = Modifier.fillMaxWidth().zIndex(1f)) {
            topBar()
        }

        Column(
            modifier =
                Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .then(
                        if (scrollable) Modifier.verticalScroll(rememberScrollState()) else Modifier,
                    ).padding(horizontal = QSpacing.screenHorizontal, vertical = QSpacing.l),
            verticalArrangement = Arrangement.spacedBy(QSpacing.l),
            content = content,
        )

        // Botón fijo + nav bar. Con nav bar, ella cubre también el espacio de la barra del sistema con su
        // propio color (así la barra del sistema se ve del color de la nav bar). Sin nav bar (pasos del
        // formulario), ese espacio se deja aquí, con el color de la pantalla, para que el botón fijo
        // no quede debajo de la barra de gestos.
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .zIndex(1f),
        ) {
            if (stickyAction != null) {
                Box(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .background(screenColor)
                            .padding(horizontal = QSpacing.screenHorizontal, vertical = QSpacing.m),
                ) {
                    stickyAction()
                }
            }
            if (bottomBar != null) {
                bottomBar()
            } else {
                Spacer(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .background(screenColor)
                            .windowInsetsBottomHeight(WindowInsets.navigationBars),
                )
            }
        }
    }
}

@Composable
@ReadOnlyComposable
private fun QBackground.toColor(): Color =
    when (this) {
        QBackground.Default -> QTheme.colors.background
        QBackground.Plain -> QTheme.colors.backgroundPlain
    }

@Composable
private fun PreviewContent(count: Int) {
    repeat(count) { index ->
        QCard(modifier = Modifier.fillMaxWidth()) {
            QText(text = "Tarjeta de ejemplo ${index + 1}", style = QTextStyle.Title)
            QText(text = "Contenido falso para revisar márgenes y fondo.")
        }
    }
}

@Preview(name = "Fondo arena + nav bar", showBackground = true, heightDp = 800)
@Composable
private fun QScreenScaffoldPreview() {
    QarinoTheme {
        QScreenScaffold(
            topBar = { QTopBar(title = "Donar dinero", subtitle = "Subtítulo de ejemplo.") },
            bottomBar = { QNavBar(selected = QTab.Donar, onSelect = {}) },
        ) {
            PreviewContent(count = 3)
        }
    }
}

@Preview(name = "Fondo blanco + botón fijo + nav bar", showBackground = true, heightDp = 800)
@Composable
private fun QScreenScaffoldPlainStickyPreview() {
    QarinoTheme {
        QScreenScaffold(
            topBar = {
                QTopBar(title = "Señor Salchicha", subtitle = "Conoce a tu posible compañero.", onBack = {})
            },
            bottomBar = { QNavBar(selected = QTab.Catalogo, onSelect = {}) },
            stickyAction = { QButton(text = "¡Quiero Adoptar!", onClick = {}, fillMaxWidth = true) },
            background = QBackground.Plain,
        ) {
            PreviewContent(count = 6)
        }
    }
}

@Preview(name = "Sin scroll y sin nav bar", showBackground = true, heightDp = 800)
@Composable
private fun QScreenScaffoldNoScrollPreview() {
    QarinoTheme {
        QScreenScaffold(
            topBar = { QTopBar(title = "Iniciar sesión") },
            scrollable = false,
        ) {
            PreviewContent(count = 2)
        }
    }
}
