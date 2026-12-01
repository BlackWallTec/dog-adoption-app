package com.app.android.presentation.viewmodel.viewModelNotificaciones

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.domain.useCases.useCasesNotificaciones.GetNotificacionesUseCase
import com.app.android.domain.useCases.useCasesNotificaciones.MarcarNotificacionLeidaUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class NotificacionesUiState(
    val cargando: Boolean = true,
    val notificaciones: List<NotificacionUi> = emptyList(),
    val error: String? = null,
)

@HiltViewModel
class NotificacionesViewModel
    @Inject
    constructor(
        private val getNotificacionesUseCase: GetNotificacionesUseCase,
        private val marcarNotificacionLeidaUseCase: MarcarNotificacionLeidaUseCase,
    ) : ViewModel() {
        private val _uiState = MutableStateFlow(NotificacionesUiState())
        val uiState: StateFlow<NotificacionesUiState> = _uiState.asStateFlow()

        init {
            cargar()
        }

        fun cargar() {
            viewModelScope.launch {
                _uiState.update { it.copy(cargando = true, error = null) }
                try {
                    val lista = getNotificacionesUseCase().map { it.toUi() }
                    _uiState.update { it.copy(cargando = false, notificaciones = lista) }
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    _uiState.update { it.copy(cargando = false, error = "No pudimos cargar tus avisos.") }
                }
            }
        }

        // Al abrir un aviso no leído se marca de inmediato en pantalla y luego en el servidor.
        // Si el servidor falla, vuelve a quedar como no leído.
        fun onAbrir(idNotificacion: String) {
            val aviso = _uiState.value.notificaciones.find { it.id == idNotificacion } ?: return
            if (aviso.leida) return

            marcarEnPantalla(idNotificacion, leida = true)
            viewModelScope.launch {
                try {
                    marcarNotificacionLeidaUseCase(idNotificacion)
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    marcarEnPantalla(idNotificacion, leida = false)
                }
            }
        }

        private fun marcarEnPantalla(
            idNotificacion: String,
            leida: Boolean,
        ) {
            _uiState.update { estado ->
                estado.copy(
                    notificaciones =
                        estado.notificaciones.map {
                            if (it.id == idNotificacion) it.copy(leida = leida) else it
                        },
                )
            }
        }
    }
