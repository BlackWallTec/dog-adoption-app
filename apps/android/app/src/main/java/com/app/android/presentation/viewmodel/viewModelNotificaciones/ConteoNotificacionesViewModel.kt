package com.app.android.presentation.viewmodel.viewModelNotificaciones

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.domain.useCases.useCasesNotificaciones.ContarNoLeidasUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

// Número de avisos sin leer para la campana (bloque 8). Lo crea el bloque 9 una sola vez en
// AppNavigation y llama refrescar() al cambiar de pantalla y al volver de los avisos.
@HiltViewModel
class ConteoNotificacionesViewModel
    @Inject
    constructor(
        private val contarNoLeidasUseCase: ContarNoLeidasUseCase,
    ) : ViewModel() {
        private val _noLeidas = MutableStateFlow(0)
        val noLeidas: StateFlow<Int> = _noLeidas.asStateFlow()

        fun refrescar() {
            viewModelScope.launch {
                try {
                    _noLeidas.value = contarNoLeidasUseCase()
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    // Sin sesión o sin red se queda el último número; la campana no debe romper nada
                }
            }
        }

        // Al cerrar sesión la campana vuelve a cero
        fun limpiar() {
            _noLeidas.value = 0
        }
    }
