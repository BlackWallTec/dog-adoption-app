@file:OptIn(ExperimentalMaterial3Api::class)

package com.app.android.presentation.view.viewsCatalogo

import android.net.Uri
import android.util.Log
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import androidx.media3.ui.PlayerView
import com.app.android.domain.entities.entitiesCatalogo.Dog
import com.app.android.domain.entities.entitiesCatalogo.ShareEvent
import com.app.android.domain.entities.entitiesCatalogo.ShareUIState
import com.app.android.presentation.designsystem.atoms.QStatus
import com.app.android.presentation.designsystem.model.QMediaItem
import com.app.android.presentation.designsystem.pages.QDetallePerroPage
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.util.formatearEdad
import com.app.android.presentation.viewmodel.viewModelCatalogo.CompartirViewModel
import com.app.android.presentation.viewmodel.viewModelCatalogo.DogDetailUiState
import com.app.android.presentation.viewmodel.viewModelCatalogo.DogDetailViewModel
import kotlin.OptIn

private const val SHELTER_NAME = "Refugio Principal"

// Conecta DogDetailViewModel y CompartirViewModel con la página de detalle
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DogDetailScreenView(
    viewModel: DogDetailViewModel = hiltViewModel(),
    dogId: String = "0edfe707-cc43-4bcf-bd43-a7f61e312e17",
    onBackClick: () -> Unit,
    onAdoptClick: (String) -> Unit,
    onNavSelect: (Int) -> Unit = {},
    shareViewModel: CompartirViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val shareState by shareViewModel.shareState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var activeVideoUrl by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(dogId) {
        viewModel.onLoadDogByID(dogId)
    }

    LaunchedEffect(shareViewModel) {
        shareViewModel.eventos.collect { event ->
            if (event == ShareEvent.CopiadoOk) {
                Toast.makeText(context, "Enlace copiado", Toast.LENGTH_SHORT).show()
            }
        }
    }

    val success = uiState as? DogDetailUiState.Success
    val content = success?.datos?.toPageContent() ?: DogPageContent()

    QDetallePerroPage(
        isLoading = uiState is DogDetailUiState.Loading,
        errorMessage = (uiState as? DogDetailUiState.Error)?.mensaje,
        name = content.name,
        statusText = content.statusText,
        status = content.status,
        location = content.location,
        media = content.media,
        onVideoClick = { video -> activeVideoUrl = video.videoUrl },
        infoTiles = content.infoTiles,
        onBack = onBackClick,
        onRetry = { viewModel.onLoadDogByID(dogId) },
        onShare = { success?.let { shareViewModel.onCompartirClick(it.datos) } },
        onAdoptClick = { onAdoptClick(dogId) },
        onTabSelected = { onNavSelect(it.ordinal) },
        healthItems = content.healthItems,
        characteristics = content.characteristics,
        aboutMe = content.aboutMe,
        specialCare = success?.specialCare,
        isEmpty = uiState is DogDetailUiState.Empty,
    )

    // Reproductor modal de video con AndroidX Media3 (ExoPlayer)
    val videoUrlToPlay = activeVideoUrl
    if (videoUrlToPlay != null) {
        QVideoPlayerModal(
            videoUrl = videoUrlToPlay,
            onDismiss = { activeVideoUrl = null },
        )
    }

    val shareMenu = shareState as? ShareUIState.ShareMenu
    if (shareMenu != null) {
        ModalBottomSheet(onDismissRequest = shareViewModel::onCerrarMenuCompartir) {
            ShareMenuContent(
                onCompartir = {
                    compartirTexto(context, shareMenu.content.texto())
                    shareViewModel.onFichaCompartida()
                },
                onCopiar = {
                    copiarTexto(context, shareMenu.content.enlace)
                    shareViewModel.onEnlaceCopiado()
                },
            )
        }
    }
}

/**
 * Modal en pantalla completa con AndroidX Media3 ExoPlayer para reproducción fluida de videos de Cloudflare R2.
 */
@androidx.annotation.OptIn(UnstableApi::class)
@OptIn(UnstableApi::class)
@Composable
private fun QVideoPlayerModal(
    videoUrl: String,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    var isBuffering by remember { mutableStateOf(true) }
    var hasError by remember { mutableStateOf(false) }
    var useSoftwareDecoder by remember(videoUrl) { mutableStateOf(false) }

    // 👈 Configuración de decodificador por software si el códec de hardware (c2.goldfish) falla en tiempo de ejecución
    val renderersFactory =
        remember(context, useSoftwareDecoder) {
            DefaultRenderersFactory(context).apply {
                setEnableDecoderFallback(true)
                if (useSoftwareDecoder) {
                    setMediaCodecSelector { mimeType, requiresSecureDecoder, requiresTunnelingDecoder ->
                        val decoders =
                            MediaCodecSelector.DEFAULT.getDecoderInfos(
                                mimeType,
                                requiresSecureDecoder,
                                requiresTunnelingDecoder,
                            )
                        decoders.filter { codecInfo ->
                            (
                                codecInfo.softwareOnly ||
                                    codecInfo.name.startsWith("c2.android.") ||
                                    codecInfo.name.startsWith("OMX.google.")
                            ) &&
                                !codecInfo.name.contains("goldfish")
                        }
                    }
                }
            }
        }

    val exoPlayer =
        remember(videoUrl, useSoftwareDecoder) {
            ExoPlayer.Builder(context, renderersFactory).build().apply {
                setMediaItem(MediaItem.fromUri(Uri.parse(videoUrl.trim())))
                prepare()
                playWhenReady = true
            }
        }

    DisposableEffect(exoPlayer) {
        val listener =
            object : Player.Listener {
                override fun onPlaybackStateChanged(playbackState: Int) {
                    isBuffering = (playbackState == Player.STATE_BUFFERING)
                }

                override fun onPlayerError(error: PlaybackException) {
                    Log.e("QVideoPlayer", "Error ExoPlayer [${error.errorCodeName}]: ${error.message}", error)
                    // 👈 Si falla la decodificación de hardware, activamos el fallback por software automáticamente sin mostrar la pantalla de error
                    if (error.errorCode == PlaybackException.ERROR_CODE_DECODING_FAILED && !useSoftwareDecoder) {
                        isBuffering = true
                        useSoftwareDecoder = true
                    } else {
                        isBuffering = false
                        hasError = true
                    }
                }
            }
        exoPlayer.addListener(listener)
        onDispose {
            exoPlayer.removeListener(listener)
            exoPlayer.stop()
            exoPlayer.release()
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier =
                Modifier
                    .fillMaxSize()
                    .background(Color.Black),
        ) {
            // Oculta el PlayerView cuando hay un error no recuperable
            if (!hasError) {
                AndroidView(
                    factory = { ctx ->
                        PlayerView(ctx).apply {
                            player = exoPlayer
                            useController = true
                        }
                    },
                    update = { playerView ->
                        playerView.player = exoPlayer
                    },
                    modifier = Modifier.fillMaxSize(),
                )
            }

            // Botón de cerrar arriba a la derecha
            IconButton(
                onClick = onDismiss,
                modifier =
                    Modifier
                        .align(Alignment.TopEnd)
                        .padding(16.dp),
            ) {
                Icon(
                    imageVector = QIcons.Close,
                    contentDescription = "Cerrar video",
                    tint = Color.White,
                    modifier = Modifier.size(28.dp),
                )
            }

            // Indicador de buffering / carga
            if (isBuffering && !hasError) {
                CircularProgressIndicator(
                    color = Color.White,
                    modifier = Modifier.align(Alignment.Center),
                )
            }

            // Mensaje amigable si el video o la red fallan
            if (hasError) {
                Column(
                    modifier =
                        Modifier
                            .align(Alignment.Center)
                            .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Icon(
                        imageVector = QIcons.Error,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(48.dp),
                    )
                    Text(
                        text = "No se pudo reproducir el video. Revisa tu conexión a internet o intenta más tarde.",
                        color = Color.White,
                        textAlign = TextAlign.Center,
                        fontSize = 14.sp,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Button(
                            onClick = {
                                hasError = false
                                isBuffering = true
                                useSoftwareDecoder = false
                                exoPlayer.prepare()
                                exoPlayer.playWhenReady = true
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Color.Black),
                        ) {
                            Text("Reintentar")
                        }
                        Button(
                            onClick = onDismiss,
                            colors = ButtonDefaults.buttonColors(containerColor = Color.Gray, contentColor = Color.White),
                        ) {
                            Text("Cerrar")
                        }
                    }
                }
            }
        }
    }
}

private data class DogPageContent(
    val name: String = "",
    val statusText: String = "",
    val status: QStatus = QStatus.Neutral,
    val location: String = "",
    val media: List<QMediaItem> = emptyList(),
    val infoTiles: List<Pair<String, String?>> = emptyList(),
    val healthItems: List<String> = emptyList(),
    val characteristics: List<String> = emptyList(),
    val aboutMe: String = "",
)

private fun Dog.toPageContent(): DogPageContent {
    // 👈 1. Busca la primera foto disponible del perro para usarla como portada del video
    val primeraFotoUrl =
        multimedia
            .firstOrNull { !it.tipo.equals("video", ignoreCase = true) && it.url.isNotBlank() }
            ?.url

    return DogPageContent(
        name = nombre,
        statusText = estado.trim().ifBlank { "Sin información" },
        status =
            when (estado.trim().lowercase()) {
                "disponible" -> QStatus.Positive
                "en proceso" -> QStatus.Pending
                else -> QStatus.Neutral
            },
        location = SHELTER_NAME,
        media =
            multimedia
                .filter { it.url.isNotBlank() }
                .map { item ->
                    if (item.tipo.equals("video", ignoreCase = true)) {
                        QMediaItem.Video(
                            videoUrl = item.url,
                            thumbnailUrl = primeraFotoUrl, // 👈 2. Asigna la portada del video
                        )
                    } else {
                        QMediaItem.Image(url = item.url)
                    }
                },
        infoTiles =
            listOf(
                "Edad" to formatearEdad(edad),
                "Sexo" to sexo.ifBlank { null },
                "Tamaño" to tamanoNombre.ifBlank { null },
                "Raza" to razaNombre.ifBlank { null },
            ),
        healthItems =
            listOfNotNull(
                "Vacunado".takeIf { vacunado },
                "Esterilizado".takeIf { esterilizado },
            ),
        characteristics = listOfNotNull(perroCaracterNombre.takeIf { it.isNotBlank() }),
        aboutMe = descripcion,
    )
}

private fun formatAge(years: Int): String = when (years) {
    0 -> "Menos de 1 año"
    1 -> "1 año"
    else -> "$years años"
}

private fun openDogVideo(
    context: Context,
    videoUrl: String,
) {
    val uri = Uri.parse(videoUrl.trim())
    if ((uri.scheme == "https" || uri.scheme == "http") && !uri.host.isNullOrBlank()) {
        try {
            val intent = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "video/*")
            context.startActivity(intent)
            return
        } catch (_: ActivityNotFoundException) {
            try {
                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                return
            } catch (_: ActivityNotFoundException) {
            }
        }
    }
    Toast.makeText(context, "No se puede abrir el video", Toast.LENGTH_SHORT).show()
}

