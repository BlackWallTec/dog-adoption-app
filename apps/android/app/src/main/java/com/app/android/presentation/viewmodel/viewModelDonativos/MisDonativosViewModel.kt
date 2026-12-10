package com.app.android.presentation.viewmodel.viewModelDonativos
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.AppLog
import com.app.android.domain.entities.entitiesDonativos.Donativo
import com.app.android.domain.useCases.useCasesDonativos.GetDatosFiscalesUseCase
import com.app.android.domain.useCases.useCasesDonativos.GetMisDonativosUseCase
import com.app.android.domain.useCases.useCasesDonativos.SolicitarCfdiUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class MisDonativosUiState(
    val cargando: Boolean = true,
    val donativos: List<Donativo> = emptyList(),
    val error: String? = null,
    val enviandoCfdi: String? = null, // id del donativo que se está mandando
    val mensaje: String? = null,
    // sin datos fiscales completos el refugio no puede hacer el CFDI, se le pide llenarlos primero
    val faltanDatosFiscales: Boolean = false,
)

@HiltViewModel
class MisDonativosViewModel
    @Inject
    constructor(
        private val getMisDonativosUseCase: GetMisDonativosUseCase,
        private val solicitarCfdiUseCase: SolicitarCfdiUseCase,
        private val getDatosFiscalesUseCase: GetDatosFiscalesUseCase,
    ) : ViewModel() {
        private val _uiState = MutableStateFlow(MisDonativosUiState())
        val uiState: StateFlow<MisDonativosUiState> = _uiState

        init {
            cargar()
        }

        fun cargar() {
            viewModelScope.launch {
                _uiState.update { it.copy(cargando = true, error = null) }
                try {
                    val lista = getMisDonativosUseCase()
                    _uiState.update { it.copy(cargando = false, donativos = lista) }
                } catch (e: Exception) {
                    AppLog.e("DONATIVOS", "Error al cargar mis donativos: ${e.message}", e)
                    _uiState.update { it.copy(cargando = false, error = "No pudimos cargar tus donativos.") }
                }
            }
        }

        // Se llama cada que se abre la pantalla, para que al regresar de Datos fiscales ya no salga el aviso
        fun revisarDatosFiscales() {
            viewModelScope.launch {
                try {
                    val completos = getDatosFiscalesUseCase().completos
                    _uiState.update { it.copy(faltanDatosFiscales = !completos) }
                } catch (e: Exception) {
                    // si no se pudo revisar no se bloquea nada, el servidor también lo valida
                    AppLog.e("DONATIVOS", "Error al revisar datos fiscales: ${e.message}", e)
                }
            }
        }

        // HU49 CA-01: pedir el CFDI de un donativo validado
        fun onPedirCfdi(idDonativo: String) {
            // para que dos toques seguidos no manden dos solicitudes
            if (_uiState.value.enviandoCfdi != null) return

            viewModelScope.launch {
                _uiState.update { it.copy(enviandoCfdi = idDonativo, mensaje = null) }
                try {
                    solicitarCfdiUseCase(idDonativo)
                    _uiState.update { estado ->
                        estado.copy(
                            enviandoCfdi = null,
                            mensaje = "Listo, pedimos tu comprobante deducible (CFDI). El refugio lo va a revisar.",
                            donativos =
                                estado.donativos.map {
                                    if (it.id == idDonativo) it.copy(cfdiSolicitado = true) else it
                                },
                        )
                    }
                } catch (e: Exception) {
                    AppLog.e("DONATIVOS", "Error al pedir el CFDI: ${e.message}", e)
                    _uiState.update {
                        it.copy(enviandoCfdi = null, mensaje = "No se pudo pedir tu comprobante. Intenta de nuevo.")
                    }
                    // por si el servidor lo rechazó porque le faltan datos fiscales
                    revisarDatosFiscales()
                }
            }
        }
    }
