package com.app.android.presentation.viewmodel.viewModelPerfiles

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.app.android.domain.repoInterface.repoIntPerfiles.AvisoRepositoryInt
import com.app.android.presentation.designsystem.pages.AvisoPrivacidadTexto
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class AceptarAvisoUiState(
    val isLoading: Boolean = false,
    val error: String? = null,
    val aceptado: Boolean = false,
)

/**
 * Guarda la aceptación del aviso de privacidad después de iniciar sesión.
 * Envía la versión que la app muestra (AvisoPrivacidadTexto.VERSION); el servidor la compara
 * con la vigente.
 */
@HiltViewModel
class AceptarAvisoViewModel
@Inject
constructor(
    private val repo: AvisoRepositoryInt,
) : ViewModel() {
    private val _uiState = MutableStateFlow(AceptarAvisoUiState())
    val uiState = _uiState.asStateFlow()

    fun aceptar() {
        if (_uiState.value.isLoading) return
        _uiState.update { it.copy(isLoading = true, error = null) }

        viewModelScope.launch {
            repo.aceptar(AvisoPrivacidadTexto.VERSION).fold(
                onSuccess = { _uiState.update { it.copy(isLoading = false, aceptado = true) } },
                onFailure = {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            error = "No pudimos guardar tu aceptación. Revisa tu conexión e inténtalo de nuevo.",
                        )
                    }
                },
            )
        }
    }

    fun consumirAceptado() {
        _uiState.update { it.copy(aceptado = false) }
    }
}
