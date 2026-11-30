package com.app.android.presentation.viewmodel.viewModelCatalogo

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.domain.entities.entitiesCatalogo.DogFilters
import com.app.android.domain.entities.entitiesCatalogo.DogSummary
import com.app.android.domain.entities.entitiesCatalogo.FilterChoice
import com.app.android.domain.entities.entitiesCatalogo.FilterChoices
import com.app.android.domain.useCases.useCasesCatalogo.GetFilterChoicesUseCase
import com.app.android.domain.useCases.useCasesCatalogo.GetFilteredDogsUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject
import kotlin.math.ceil

@HiltViewModel
class CatalogFiltersViewModel
    @Inject
    constructor(
        private val getFilteredDogs: GetFilteredDogsUseCase,
        private val getFilterChoices: GetFilterChoicesUseCase,
    ) : ViewModel() {
        private val _uiState = MutableStateFlow<CatalogUiState>(CatalogUiState.Loading)
        val uiState: StateFlow<CatalogUiState> = _uiState.asStateFlow()

        // ===== Paginación =====
        private var currentPage = 1
        private var pageSize = 6
        private var hasMore = true
        private var isFetchingNextPage = false
        private val accumulatedDogs = mutableListOf<DogCardUi>()

        private val _appliedFilters = MutableStateFlow(FilterSelection())
        val appliedFilters: StateFlow<FilterSelection> = _appliedFilters.asStateFlow()

        private val _options = MutableStateFlow(FilterOptions())
        val options: StateFlow<FilterOptions> = _options.asStateFlow()

        private var choices = FilterChoices()
        private var loadJob: Job? = null

        init {
            reload(withOptions = true)
        }

        fun onApplyFilters(selection: FilterSelection) {
            _appliedFilters.value = selection
            reload()
        }

        fun onClearFilters() {
            _appliedFilters.value = FilterSelection()
            reload()
        }

        fun onRetry() = reload(withOptions = true)

        /**
         * Carga inicial o al cambiar/limpiar filtros.
         * Resetea la paginación y recolecta tanto Caché como datos frescos de Red.
         */
        private fun reload(withOptions: Boolean = false) {
            loadJob?.cancel()
            loadJob =
                viewModelScope.launch {
                    currentPage = 1
                    hasMore = true
                    accumulatedDogs.clear()

                    _uiState.value = CatalogUiState.Loading

                    if (withOptions) {
                        try {
                            choices = getFilterChoices()
                            val actuales = _options.value
                            _options.value =
                                actuales.copy(
                                    tamanos = choices.tamanos.map { it.nombre }.ifEmpty { actuales.tamanos },
                                    razas = choices.razas.map { it.nombre },
                                    caracteristicas = choices.caracteristicas.map { it.nombre },
                                )
                        } catch (e: CancellationException) {
                            throw e
                        } catch (e: Exception) {
                        }
                    }

                    try {
                        val filters = toDogFilters(_appliedFilters.value, _options.value, page = currentPage)

                        // 👈 Recolecta tanto la emisión del Caché como la respuesta fresca de la Red
                        getFilteredDogs(filters).collect { result ->
                            accumulatedDogs.clear()
                            val nuevosPerros = result.dogs.map { it.toCardUi() }
                            accumulatedDogs.addAll(nuevosPerros)

                            currentPage =
                                if (accumulatedDogs.isNotEmpty()) {
                                    ceil(accumulatedDogs.size.toDouble() / pageSize).toInt()
                                } else {
                                    1
                                }

                            hasMore = result.meta.hasMore || nuevosPerros.size >= pageSize

                            _uiState.value =
                                if (accumulatedDogs.isEmpty()) {
                                    CatalogUiState.Empty
                                } else {
                                    CatalogUiState.Success(
                                        perros = accumulatedDogs.toList(),
                                        hasMore = hasMore,
                                    )
                                }
                        }
                    } catch (e: CancellationException) {
                        throw e
                    } catch (e: Exception) {
                        _uiState.value =
                            CatalogUiState.Error(
                                "No pudimos cargar los perros. Revisa tu conexión e intenta de nuevo.",
                            )
                    }
                }
        }

        /**
         * Invocar cuando el usuario llega al final del scroll en la lista.
         * Carga la siguiente página de perros y los agrega a la lista existente.
         */
        fun onLoadNextPage() {
            if (!hasMore || isFetchingNextPage || _uiState.value is CatalogUiState.Loading) return

            isFetchingNextPage = true
            val nextPage = currentPage + 1

            viewModelScope.launch {
                try {
                    val filters = toDogFilters(_appliedFilters.value, _options.value, page = nextPage)

                    // 👈 Usamos .collect aquí también para consumir el Flow
                    getFilteredDogs(filters).collect { result ->
                        val nuevosPerros = result.dogs.map { it.toCardUi() }

                        if (nuevosPerros.isNotEmpty()) {
                            currentPage = nextPage
                            accumulatedDogs.addAll(nuevosPerros)
                            hasMore = result.meta.hasMore || nuevosPerros.size >= pageSize
                            _uiState.value =
                                CatalogUiState.Success(
                                    perros = accumulatedDogs.toList(),
                                    hasMore = hasMore,
                                )
                        } else {
                            hasMore = false
                            _uiState.value =
                                CatalogUiState.Success(
                                    perros = accumulatedDogs.toList(),
                                    hasMore = false,
                                )
                        }
                    }
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    hasMore = false
                    _uiState.value =
                        CatalogUiState.Success(
                            perros = accumulatedDogs.toList(),
                            hasMore = false,
                        )
                } finally {
                    isFetchingNextPage = false
                }
            }
        }

        private fun toDogFilters(
            seleccion: FilterSelection,
            opciones: FilterOptions,
            page: Int,
        ): DogFilters =
            DogFilters(
                sexo = opciones.sexos.getOrNull(seleccion.sexoIndex),
                tamanoId = idDe(choices.tamanos, opciones.tamanos.getOrNull(seleccion.tamanoIndex)),
                razaId = idDe(choices.razas, opciones.razas.getOrNull(seleccion.razaIndex)),
                edad =
                    when (seleccion.edadIndex) {
                        0 -> "cachorro"
                        1 -> "adulto"
                        2 -> "senior"
                        else -> null
                    },
                caracterIds =
                    seleccion.caracteristicas
                        .sorted()
                        .mapNotNull { idDe(choices.caracteristicas, opciones.caracteristicas.getOrNull(it)) },
                limit = pageSize,
                offset = (page - 1) * pageSize,
            )

        private fun idDe(
            lista: List<FilterChoice>,
            nombre: String?,
        ): String? = if (nombre == null) null else lista.firstOrNull { it.nombre.equals(nombre, ignoreCase = true) }?.id

        private fun DogSummary.toCardUi(): DogCardUi =
            DogCardUi(
                id = id,
                nombre = nombre,
                edad =
                    when (edadAnios) {
                        0 -> "Menos de 1 año"
                        1 -> "1 año"
                        else -> "$edadAnios años"
                    },
                sexo = sexo,
                tamano = tamano,
                raza = raza,
                fotoUrl = fotoUrl,
            )
    }
