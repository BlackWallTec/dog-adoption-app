package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.presentation.designsystem.atoms.QFloatingButton
import com.app.android.presentation.designsystem.atoms.QLoadingIndicator
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.organisms.QCatalogFilterSheet
import com.app.android.presentation.designsystem.organisms.QPetCard
import com.app.android.presentation.designsystem.organisms.QTab
import com.app.android.presentation.designsystem.templates.QMainTabTemplate
import com.app.android.presentation.designsystem.templates.QStateContent
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSize
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme
import com.app.android.presentation.viewmodel.viewModelCatalogo.DogCardUi
import com.app.android.presentation.viewmodel.viewModelCatalogo.FilterOptions
import com.app.android.presentation.viewmodel.viewModelCatalogo.FilterSelection
import kotlinx.coroutines.flow.distinctUntilChanged

/**
 * Catálogo de perritos con botón de filtros y grilla de dos columnas con QPetCard.
 * Maneja carga, error, catálogo vacío y actualización al deslizar.
 */
@Composable
@OptIn(ExperimentalMaterial3Api::class)
fun QCatalogoPage(
    dogs: List<DogCardUi>,
    isLoading: Boolean,
    errorMessage: String?,
    appliedFilters: FilterSelection,
    filterOptions: FilterOptions,
    onApplyFilters: (FilterSelection) -> Unit,
    onClearFilters: () -> Unit,
    onRetry: () -> Unit,
    onDogClick: (dogId: String) -> Unit,
    onTabSelected: (QTab) -> Unit,
    modifier: Modifier = Modifier,
    onNotificationsClick: () -> Unit = {},
    notificationCount: Int = 0,
    hasMore: Boolean = false,
    onLoadNextPage: () -> Unit = {},
    isRefreshing: Boolean = false,
) {
    val showLoading = isLoading && dogs.isEmpty()
    val showError = !showLoading && errorMessage != null
    var query by rememberSaveable { mutableStateOf("") }
    var showFilters by remember(showError) { mutableStateOf(false) }
    val gridState = rememberLazyGridState()

    val trimmedQuery = query.trim()
    val visibleDogs =
        if (trimmedQuery.isEmpty()) {
            dogs
        } else {
            dogs.filter { it.nombre.contains(trimmedQuery, ignoreCase = true) }
        }
    val hasFilters = !appliedFilters.isEmpty
    val showDogs = !showLoading && !showError && visibleDogs.isNotEmpty()
    val currentOnLoadNextPage by rememberUpdatedState(onLoadNextPage)

    // Paginación: al ver uno de los últimos 2 perros se pide la siguiente página.
    LaunchedEffect(gridState, visibleDogs.size, hasMore) {
        if (!hasMore) return@LaunchedEffect
        snapshotFlow {
            gridState.layoutInfo.visibleItemsInfo
                .lastOrNull()
                ?.index
        }.distinctUntilChanged()
            .collect { lastVisible ->
                if (lastVisible != null && lastVisible >= visibleDogs.size - 2) currentOnLoadNextPage()
            }
    }

    QMainTabTemplate(
        title = "Catálogo",
        subtitle = "Encuentra a tu nuevo mejor amigo.",
        selectedTab = QTab.Catalogo,
        onTabSelected = onTabSelected,
        modifier = modifier,
        onNotificationsClick = onNotificationsClick,
        notificationCount = notificationCount,
        scrollable = false,
    ) {
        if (hasFilters) {
            QText(
                text = "Filtros aplicados: ${appliedFilters.activeCount}",
                style = QTextStyle.Caption,
            )
        }

        // Caja que ocupa el espacio de la lista: el botón de filtros flota encima, abajo a la derecha.
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
        PullToRefreshBox(
            isRefreshing = isRefreshing || (isLoading && dogs.isNotEmpty()),
            onRefresh = onRetry,
            modifier = Modifier.fillMaxSize(),
        ) {
            if (showDogs) {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(2),
                    modifier = Modifier.fillMaxSize(),
                    state = gridState,
                    horizontalArrangement = Arrangement.spacedBy(QSpacing.m),
                    verticalArrangement = Arrangement.spacedBy(QSpacing.m),
                    // Espacio extra abajo para que el botón flotante no tape la última fila.
                    contentPadding = PaddingValues(bottom = QSize.buttonHeight + QSpacing.xxl),
                ) {
                    items(items = visibleDogs, key = { it.id }) { dog ->
                        QPetCard(
                            photo = dog.fotoUrl,
                            name = dog.nombre,
                            age = dog.edad,
                            sex = dog.sexo,
                            onClick = { onDogClick(dog.id) },
                        )
                    }
                    // Al final de la lista: indicador mientras haya más páginas, o aviso de fin.
                    item(span = { GridItemSpan(maxLineSpan) }) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = QSpacing.l),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (hasMore) {
                                QLoadingIndicator(contentDescription = "Cargando más perritos")
                            } else {
                                QText(
                                    text = "Llegaste al final del catálogo. ¡Anímate a adoptar! 🐶❤️",
                                    style = QTextStyle.Caption,
                                    color = QTheme.colors.textSecondary,
                                    textAlign = TextAlign.Center,
                                )
                            }
                        }
                    }
                }
            } else {
                QStateContent(
                    isLoading = showLoading,
                    errorMessage = errorMessage,
                    onRetry = onRetry,
                    modifier = Modifier.fillMaxSize(),
                    isEmpty = visibleDogs.isEmpty(),
                    emptyMessage =
                        emptyMessage(
                            hasQuery = trimmedQuery.isNotEmpty(),
                            hasFilters = hasFilters,
                        ),
                    emptyActionText = if (hasFilters) "Quitar filtros" else null,
                    onEmptyAction = if (hasFilters) onClearFilters else null,
                ) {}
            }
        }

        // Flotante a la derecha; se oculta solo si hubo error (no hay nada que filtrar).
        if (!showError) {
            QFloatingButton(
                text = "Filtrar",
                icon = QIcons.Filter,
                onClick = { showFilters = true },
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(bottom = QSpacing.l),
            )
        }
        }
    }

    QCatalogFilterSheet(
        applied = appliedFilters,
        options = filterOptions,
        onApply = onApplyFilters,
        onClear = onClearFilters,
        onDismiss = { showFilters = false },
        isVisible = showFilters,
    )
}

// Distingue "no hay perros" de "tu búsqueda o tus filtros no encontraron nada".
private fun emptyMessage(
    hasQuery: Boolean,
    hasFilters: Boolean,
): String =
    when {
        hasQuery -> "Ningún perro coincide con tu búsqueda"
        hasFilters -> "Ningún perro coincide con tus filtros"
        else -> "No hay perros disponibles"
    }

private val previewDogs =
    listOf(
        DogCardUi("1", "Firulais", "3 años", "Macho", "Chico", "Mestizo"),
        DogCardUi("2", "Canela", "1 año", "Hembra", "Mediano", "Labrador"),
        DogCardUi("3", "Pelusa con un nombre muy largo para probar", "Menos de 1 año", "Hembra", "Chico", "Chihuahua"),
        DogCardUi("4", "Chispa", "5 años", "Macho", "Grande", "Pastor"),
    )

private val previewOptions =
    FilterOptions(
        razas = listOf("Mestizo", "Labrador", "Chihuahua"),
        caracteristicas = listOf("Convive con gatos", "Cuidados especiales"),
    )

@Composable
private fun PreviewCatalogo(
    dogs: List<DogCardUi> = previewDogs,
    isLoading: Boolean = false,
    errorMessage: String? = null,
    filters: FilterSelection = FilterSelection(),
) {
    QarinoTheme {
        QCatalogoPage(
            dogs = dogs,
            isLoading = isLoading,
            errorMessage = errorMessage,
            appliedFilters = filters,
            filterOptions = previewOptions,
            onApplyFilters = {},
            onClearFilters = {},
            onRetry = {},
            onDogClick = {},
            onTabSelected = {},
            notificationCount = 2,
        )
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QCatalogoPage - lista")
@Composable
private fun QCatalogoPagePreview() {
    PreviewCatalogo(filters = FilterSelection(sexoIndex = 1))
}

@Preview(showBackground = true, heightDp = 800, name = "QCatalogoPage - cargando")
@Composable
private fun QCatalogoPageLoadingPreview() {
    PreviewCatalogo(dogs = emptyList(), isLoading = true)
}

@Preview(showBackground = true, heightDp = 800, name = "QCatalogoPage - sin coincidencias")
@Composable
private fun QCatalogoPageEmptyPreview() {
    PreviewCatalogo(dogs = emptyList(), filters = FilterSelection(tamanoIndex = 2))
}

@Preview(showBackground = true, heightDp = 800, name = "QCatalogoPage - error")
@Composable
private fun QCatalogoPageErrorPreview() {
    PreviewCatalogo(errorMessage = "No pudimos cargar los perros. Revisa tu conexión e intenta de nuevo.")
}