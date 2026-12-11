package com.app.android.presentation.viewmodel.viewModelPerfiles

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.AppLog
import com.app.android.domain.entities.entitiesPerfiles.ErrorApi
import com.app.android.domain.entities.entitiesPerfiles.Perfil
import com.app.android.domain.entities.entitiesPerfiles.Sesion
import com.app.android.domain.repoInterface.repoIntPerfiles.DispositivoRepositoryInt
import com.app.android.domain.useCases.useCasesPerfiles.CerrarSesionUseCase
import com.app.android.domain.useCases.useCasesPerfiles.EliminarCuentaUseCase
import com.app.android.domain.useCases.useCasesPerfiles.ObtenerPerfilUseCase
import com.app.android.domain.useCases.useCasesPerfiles.RestaurarSesionUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject
import com.app.android.presentation.util.EnlacesLegales

data class SesionUiState(
    val sesion: Sesion? = null,
    val perfil: Perfil? = null,
    val comprobando: Boolean = true,
    val cargandoPerfil: Boolean = false,
    val cerrando: Boolean = false,
    val error: String? = null,
    val eliminando: Boolean = false,
    val avisoCuenta: String? = null,
)

@HiltViewModel
class SesionViewModel
    @Inject
    constructor(
        private val restaurarSesion: RestaurarSesionUseCase,
        private val obtenerPerfil: ObtenerPerfilUseCase,
        private val cerrarSesion: CerrarSesionUseCase,
        private val dispositivoRepository: DispositivoRepositoryInt,
        private val eliminarCuentaUseCase: EliminarCuentaUseCase,
    ) : ViewModel() {
        private val _state = MutableStateFlow(SesionUiState())
        val state = _state.asStateFlow()

        private var sesionJob: Job? = null
        private var perfilJob: Job? = null
        private var dispositivoJob: Job? = null

        init {
            restaurar()
        }

        private fun registrarDispositivo(sesion: Sesion) {
            if (sesion.usuario.rol != "Cliente") return

            dispositivoJob?.cancel()
            dispositivoJob =
                viewModelScope.launch {
                    dispositivoRepository
                        .registrar()
                        .onFailure { AppLog.w("Push", "No se pudo registrar el dispositivo", it) }
                }
        }

        fun restaurar() {
            if (_state.value.cerrando || _state.value.eliminando) return

            sesionJob?.cancel()
            perfilJob?.cancel()
            dispositivoJob?.cancel()
            _state.value = SesionUiState()

            sesionJob =
                viewModelScope.launch {
                    restaurarSesion().fold(
                        onSuccess = { sesion ->
                            _state.value = SesionUiState(sesion = sesion, comprobando = false)
                            if (sesion != null) {
                                consultarPerfil()
                                registrarDispositivo(sesion)
                            }
                        },
                        onFailure = { error ->
                            _state.value = SesionUiState(comprobando = false, error = error.message)
                        },
                    )
                }
        }

        fun autenticado(sesion: Sesion) {
            sesionJob?.cancel()
            perfilJob?.cancel()
            dispositivoJob?.cancel()

            _state.value = SesionUiState(sesion = sesion, comprobando = false)
            consultarPerfil()
            registrarDispositivo(sesion)
        }

        fun consultarPerfil() {
            val estado = _state.value
            if (
                estado.sesion == null ||
                estado.cerrando ||
                estado.eliminando ||
                perfilJob?.isActive == true
            ) {
                return
            }

            _state.update { it.copy(cargandoPerfil = true, error = null) }

            perfilJob =
                viewModelScope.launch {
                    obtenerPerfil().fold(
                        onSuccess = { perfil ->
                            _state.update { it.copy(perfil = perfil, cargandoPerfil = false) }
                        },
                        onFailure = { error ->
                            if ((error as? ErrorApi)?.sesionExpirada == true) {
                                _state.value = SesionUiState(comprobando = false, error = error.message)
                            } else {
                                _state.update { it.copy(cargandoPerfil = false, error = error.message) }
                            }
                        },
                    )
                }
        }

        fun salir() {
            if (_state.value.cerrando || _state.value.eliminando) return

            sesionJob?.cancel()
            perfilJob?.cancel()
            dispositivoJob?.cancel()
            _state.update { it.copy(cerrando = true, cargandoPerfil = false, error = null) }

            sesionJob =
                viewModelScope.launch {
                    dispositivoRepository
                        .eliminar()
                        .onFailure { AppLog.w("Push", "No se pudo eliminar el dispositivo", it) }

                    cerrarSesion().fold(
                        onSuccess = { _state.value = SesionUiState(comprobando = false) },
                        onFailure = { error ->
                            _state.update { it.copy(cerrando = false, error = error.message) }
                        },
                    )
                }
        }

        fun eliminarCuenta() {
            val estado = _state.value
            val sesion = estado.sesion ?: return
            if (sesion.usuario.rol != "Cliente" || estado.cerrando || estado.eliminando) return

            sesionJob?.cancel()
            perfilJob?.cancel()
            val registroPendiente = dispositivoJob?.isActive == true
            dispositivoJob?.cancel()

            _state.update { it.copy(eliminando = true, cargandoPerfil = false, error = null) }

            sesionJob =
                viewModelScope.launch {
                    eliminarCuentaUseCase().fold(
                        onSuccess = {
                            val limpieza = cerrarSesion()
                            _state.value =
                                SesionUiState(
                                    comprobando = false,
                                    avisoCuenta =
                                        if (limpieza.isSuccess) {
                                            "Tu cuenta se eliminó correctamente."
                                        } else {
                                            "Tu cuenta se eliminó. No pudimos borrar la sesión guardada."
                                        },
                                )
                        },
                        onFailure = { error ->
                            if ((error as? ErrorApi)?.sesionExpirada == true) {
                                _state.value =
                                    SesionUiState(
                                        comprobando = false,
                                        avisoCuenta = "Tu sesión expiró. Inicia sesión de nuevo.",
                                    )
                            } else {
                                _state.update {
                                    it.copy(
                                        eliminando = false,
                                        error = mensajeDeEliminacion(error),
                                    )
                                }
                                if (registroPendiente) registrarDispositivo(sesion)
                            }
                        },
                    )
                }
        }

    // Si el servidor rechaza la baja por CFDI (API anterior), la persona no se queda sin salida.
    private fun mensajeDeEliminacion(error: Throwable): String =
        if ((error as? ErrorApi)?.codigo == CODIGO_CUENTA_CON_CFDI) {
            "No pudimos eliminar tu cuenta desde la app porque tiene solicitudes de factura (CFDI). " +
                "Escríbenos a ${EnlacesLegales.CORREO_PRIVACIDAD} y la eliminamos por ti."
        } else {
            error.message ?: "No pudimos confirmar la eliminación."
        }

        fun limpiarAvisoCuenta() {
            _state.update { it.copy(avisoCuenta = null) }
        }
    }


private const val CODIGO_CUENTA_CON_CFDI = "ACCOUNT_HAS_CFDI"