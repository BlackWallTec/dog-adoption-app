package com.app.android.presentation.viewmodel.viewModelDonativos

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.domain.entities.entitiesDonativos.ListaEspecie
import com.app.android.domain.useCases.useCasesDonativos.ObtenerNecesidadesEspecieUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

sealed interface DonarEspecieUiState {
    data object Cargando : DonarEspecieUiState

    data class Listo(
        val lista: ListaEspecie,
    ) : DonarEspecieUiState

    data class Error(
        val mensaje: String,
    ) : DonarEspecieUiState
}

@HiltViewModel
class DonarEspecieViewModel
    @Inject
    constructor(
        private val obtenerNecesidadesEspecieUseCase: ObtenerNecesidadesEspecieUseCase,
    ) : ViewModel() {
        private val _uiState = MutableStateFlow<DonarEspecieUiState>(DonarEspecieUiState.Cargando)
        val uiState: StateFlow<DonarEspecieUiState> = _uiState

        init {
            cargar()
        }

        fun cargar() {
            viewModelScope.launch {
                _uiState.value = DonarEspecieUiState.Cargando
                try {
                    _uiState.value = DonarEspecieUiState.Listo(obtenerNecesidadesEspecieUseCase())
                } catch (e: Exception) {
                    _uiState.value = DonarEspecieUiState.Error("No pudimos cargar lo que necesita el refugio.")
                    Log.e("DONATIVOS", "Error al cargar las necesidades en especie: ${e.message}", e)
                }
            }
        }
    }
