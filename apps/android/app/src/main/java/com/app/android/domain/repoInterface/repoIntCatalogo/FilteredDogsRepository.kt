package com.app.android.domain.repoInterface.repoIntCatalogo

import com.app.android.domain.entities.entitiesCatalogo.DogFilters
import com.app.android.domain.entities.entitiesCatalogo.DogSummary
import com.app.android.domain.entities.entitiesCatalogo.FilterChoices
import com.app.android.domain.entities.entitiesCatalogo.PaginatedDogs
import kotlinx.coroutines.flow.Flow

interface FilteredDogsRepository {
    suspend fun getFilterChoices(): FilterChoices

    suspend fun getDogs(filters: DogFilters): Flow<PaginatedDogs>
}
