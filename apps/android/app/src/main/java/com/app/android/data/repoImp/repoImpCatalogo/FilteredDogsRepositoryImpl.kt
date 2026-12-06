package com.app.android.data.repoImp.repoImpCatalogo

import com.app.android.data.dataSource.dataSourcesCatalogo.CatalogFiltersApi
import com.app.android.data.dtos.dtosCatalogo.toDomain
import com.app.android.data.local.preferences.DogPreferences
import com.app.android.domain.entities.entitiesCatalogo.DogFilters
import com.app.android.domain.entities.entitiesCatalogo.DogSummary
import com.app.android.domain.entities.entitiesCatalogo.FilterChoices
import com.app.android.domain.entities.entitiesCatalogo.PaginatedDogs
import com.app.android.domain.repoInterface.repoIntCatalogo.FilteredDogsRepository
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException

class FilteredDogsRepositoryImpl
    @Inject
    constructor(
        private val api: CatalogFiltersApi,
        private val preferences: DogPreferences,
    ) : FilteredDogsRepository {
        override suspend fun getFilterChoices(): FilterChoices {
            val data = api.fetchFilterOptions().data
            return FilterChoices(
                tamanos = data?.tamanos.orEmpty().mapNotNull { it.toDomain() },
                razas = data?.razas.orEmpty().mapNotNull { it.toDomain() },
                caracteristicas = data?.caracteres.orEmpty().mapNotNull { it.toDomain() },
            )
        }

        override suspend fun getDogs(filters: DogFilters): Flow<PaginatedDogs> =
            flow {
                val isFirstPage = (filters.offset == 0)
                val sinFiltros =
                    filters.sexo == null &&
                        filters.tamanoId == null &&
                        filters.razaId == null &&
                        filters.edad == null &&
                        filters.caracterIds.isEmpty()

                var emitioCache = false

                // 1. Cache First (si es válida, ahorramos la petición a red)
                if (isFirstPage && sinFiltros && preferences.isCacheValid()) {
                    preferences.getCachedPaginatedDogs()?.let { cachedData ->
                        emit(cachedData) // 👈 Apertura instantánea
                        emitioCache = true
                    }
                }

                // 2. Fetch Network con respaldo de caché en caso de error
                try {
                    val response =
                        api.fetchDogs(
                            sexo = filters.sexo,
                            tamano = filters.tamanoId,
                            raza = filters.razaId,
                            edad = filters.edad,
                            caracter = filters.caracterIds.takeIf { it.isNotEmpty() }?.joinToString(","),
                            limit = filters.limit,
                            offset = filters.offset,
                        )
                    val freshPaginated = response.toDomain()

                    if (sinFiltros) {
                        preferences.savePaginatedDogs(
                            newDogs = freshPaginated.dogs,
                            newOffset = filters.offset + freshPaginated.dogs.size,
                            totalCount = response.meta?.total ?: freshPaginated.dogs.size,
                            isFirstPage = isFirstPage,
                        )
                    }
                    emit(freshPaginated)
                } catch (e: Exception) {
                    if (e is CancellationException) throw e

                    if (!isFirstPage || !emitioCache) {
                        throw e
                    }
                }
            }
    }
