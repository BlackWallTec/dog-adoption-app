package com.app.android.presentation.viewmodel.viewModelCatalogo

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.data.local.preferences.DogPreferences
import com.app.android.domain.entities.entitiesCatalogo.Dog
import com.app.android.domain.entities.entitiesCatalogo.FormattedSpecialCare
import com.app.android.domain.useCases.useCasesCatalogo.FormatSpecialCareUseCase
import com.app.android.domain.useCases.useCasesCatalogo.GetDogByIdUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import retrofit2.HttpException
import javax.inject.Inject

// Maquina de estados de ViewModel para DogDetailScreen
sealed interface DogDetailUiState {
    data object Loading : DogDetailUiState

    data object Empty : DogDetailUiState

    data class Success(
        val datos: Dog,
        val specialCare: FormattedSpecialCare,
    ) : DogDetailUiState

    data class Error(
        val mensaje: String,
    ) : DogDetailUiState
}

@HiltViewModel
class DogDetailViewModel
    @Inject
    constructor(
        private val getDogByIdUseCase: GetDogByIdUseCase,
        private val formatSpecialCareUseCase: FormatSpecialCareUseCase,
        private val preferences: DogPreferences, // 👈 Inyectamos DogPreferences para invalidar el caché si fue adoptado
    ) : ViewModel() {
        private val _uiState = MutableStateFlow<DogDetailUiState>(DogDetailUiState.Loading)
        val uiState: StateFlow<DogDetailUiState> = _uiState

        fun onLoadDogByID(id: String) {
            viewModelScope.launch {
                _uiState.value = DogDetailUiState.Loading
                try {
                    val resultado: Dog? = getDogByIdUseCase(id)
                    Log.d("TEST_CLEAN", "✅ 2. ¡Éxito! Entity recibida: $resultado")

                    if (resultado == null) {
                        _uiState.value = DogDetailUiState.Empty
                    } else {
                        val formattedCare = formatSpecialCareUseCase(resultado.cuidadoEspecial)
                        _uiState.value = DogDetailUiState.Success(resultado, formattedCare)
                    }
                } catch (e: HttpException) {
                    val mensajeError =
                        when (e.code()) {
                            409 -> "¡Este perrito ya fue adoptado y encontró un hogar! 🐶🏠"
                            404 -> "Este perrito ya no se encuentra disponible."
                            else -> "Ocurrió un error al cargar los datos (${e.code()})"
                        }

                    // 👈 Si el perro ya fue adoptado (409) o no existe (404), borramos el caché desactualizado
                    if (e.code() == 409 || e.code() == 404) {
                        preferences.clearCache()
                    }

                    _uiState.value = DogDetailUiState.Error(mensajeError)
                    Log.e("TEST_CLEAN", "❌ Error HTTP ${e.code()}: ${e.message()}", e)
                } catch (e: Exception) {
                    _uiState.value = DogDetailUiState.Error("Ocurrió un error al cargar datos")
                    Log.e("TEST_CLEAN", "❌ Error al conectar con el backend: ${e.message}", e)
                }
            }
        }
    }
