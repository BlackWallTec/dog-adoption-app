package com.app.android.data.dataSource.dataSourcesCatalogo

import com.app.android.data.dtos.dtosCatalogo.ApiResponseDetailDogDto
import com.app.android.data.dtos.dtosCatalogo.DogInfoDto
import retrofit2.http.GET
import retrofit2.http.Path
data class PerrosResponse(
    val success: Boolean,
    val data: List<DogInfoDto>
)

interface DogApiService {
    @GET("api/catalogo/cliente/perros")         //
    suspend fun getPerros(): PerrosResponse

    @GET("api/catalogo/cliente/perros/{id}")
    suspend fun fetchDogByIdRemote(
        @Path("id") id: String, // Reemplaza automáticamente "{id}" de la ruta con el String para el parámetro "id"
    ): ApiResponseDetailDogDto

    @GET("api/catalogo/admin/perros")
    suspend fun fetchDogsRemote(): List<ApiResponseDetailDogDto>
}
