package com.app.android.presentation.designsystem.atoms

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.painter.ColorPainter
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import coil3.request.CachePolicy
import coil3.request.ImageRequest
import coil3.request.crossfade
import com.app.android.AppLog
import com.app.android.R
import com.app.android.presentation.designsystem.theme.QRadius
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme

private val PREVIEW_SIZE = 120.dp

/**
 * Foto con esquinas redondeadas, ContentScale.Crop. model = URL/Uri/Painter/resId (coil3 AsyncImage;
 * si es Painter usa Image). Mientras carga: fondo surfaceMuted.
 *
 * Dueño: P1 (Átomos).
 * Reemplaza a: Multimedia (imagen).
 */
@Composable
fun QPhoto(
    model: Any?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    cornerRadius: Dp = QRadius.medium,
    // Se muestra mientras carga. Null = solo el fondo surfaceMuted.
    placeholder: Painter? = null,
    // Se muestra si no hay URL o si la imagen falla: por defecto la huellita de "perro sin foto".
    sinFoto: Painter? = painterResource(R.drawable.perro_sin_foto),
) {
    val photoModifier =
        modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(QTheme.colors.surfaceMuted)
    if (model is Painter) {
        Image(
            painter = model,
            contentDescription = contentDescription,
            modifier = photoModifier,
            contentScale = ContentScale.Crop,
        )
    } else {
        // Caché en memoria y disco (el ImageLoader con sus tamaños está en MainApplication).
        AsyncImage(
            model =
                ImageRequest
                    .Builder(LocalContext.current)
                    .data(model)
                    .crossfade(true)
                    .memoryCachePolicy(CachePolicy.ENABLED)
                    .diskCachePolicy(CachePolicy.ENABLED)
                    .build(),
            contentDescription = contentDescription,
            modifier = photoModifier,
            placeholder = placeholder,
            error = sinFoto,
            fallback = sinFoto,
            contentScale = ContentScale.Crop,
            onError = { state ->
                AppLog.e("QPhoto", "url=$model", state.result.throwable)
            },
        )
    }
}

@Preview(showBackground = true, name = "QPhoto")
@Composable
private fun QPhotoPreview() {
    QarinoTheme {
        Row(
            modifier = Modifier.padding(QSpacing.l),
            horizontalArrangement = Arrangement.spacedBy(QSpacing.m),
        ) {
            QPhoto(
                model = ColorPainter(QTheme.colors.brandStrong),
                contentDescription = null,
                modifier = Modifier.size(PREVIEW_SIZE),
            )
            QPhoto(model = null, contentDescription = null, modifier = Modifier.size(PREVIEW_SIZE))
        }
    }
}
