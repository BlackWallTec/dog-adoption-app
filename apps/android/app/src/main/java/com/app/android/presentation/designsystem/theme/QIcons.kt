// Archivo generado para el rediseño Qariño Animal. Ver CONTRATO.md.
package com.app.android.presentation.designsystem.theme

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.outlined.Chat
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Pets
import androidx.compose.material.icons.filled.VolunteerActivism
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Bed
import androidx.compose.material.icons.outlined.CalendarToday
import androidx.compose.material.icons.outlined.Category
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.CleaningServices
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Female
import androidx.compose.material.icons.outlined.FileUpload
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.KeyboardArrowDown
import androidx.compose.material.icons.outlined.KeyboardArrowUp
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Male
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.Medication
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Pets
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material.icons.outlined.PlayCircle
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Tag
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material.icons.outlined.VolunteerActivism
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathBuilder
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/**
 * ÚNICA lista de íconos de la app (todos Outlined salvo la huellita de la top bar y las versiones
 * Filled de la nav bar, que se ven cuando la pestaña está seleccionada).
 * NUNCA uses Icons.* directo fuera de este archivo: usa QIcons.<nombre>.
 * Si necesitas uno nuevo, agrégalo AQUÍ al final (y avísale al equipo).
 *
 * Dueño: P1 (Átomos).
 */
object QIcons {
    val Paw: ImageVector = Icons.Filled.Pets
    val Back: ImageVector = Icons.AutoMirrored.Outlined.ArrowBack
    val Notifications: ImageVector = Icons.Outlined.Notifications
    val Location: ImageVector = Icons.Outlined.LocationOn
    val Calendar: ImageVector = Icons.Outlined.CalendarToday
    val Clock: ImageVector = Icons.Outlined.Schedule
    val Copy: ImageVector = Icons.Outlined.ContentCopy
    val Upload: ImageVector = Icons.Outlined.FileUpload
    val Info: ImageVector = Icons.Outlined.Info
    val CheckCircle: ImageVector = Icons.Outlined.CheckCircle
    val Check: ImageVector = Icons.Outlined.Check
    val Search: ImageVector = Icons.Outlined.Search
    val Filter: ImageVector = Icons.Outlined.Tune
    val ChevronRight: ImageVector = Icons.AutoMirrored.Outlined.KeyboardArrowRight
    val ExpandMore: ImageVector = Icons.Outlined.KeyboardArrowDown
    val ExpandLess: ImageVector = Icons.Outlined.KeyboardArrowUp
    val Money: ImageVector = Icons.Outlined.Payments
    val Hash: ImageVector = Icons.Outlined.Tag
    val Share: ImageVector = Icons.Outlined.Share
    val Close: ImageVector = Icons.Outlined.Close
    val Add: ImageVector = Icons.Outlined.Add
    val Remove: ImageVector = Icons.Outlined.Remove
    val Error: ImageVector = Icons.Outlined.ErrorOutline
    val Edit: ImageVector = Icons.Outlined.Edit
    val Document: ImageVector = Icons.Outlined.Description
    val Email: ImageVector = Icons.Outlined.Email
    val Lock: ImageVector = Icons.Outlined.Lock
    val Visibility: ImageVector = Icons.Outlined.Visibility
    val VisibilityOff: ImageVector = Icons.Outlined.VisibilityOff
    val Help: ImageVector = Icons.Outlined.VolunteerActivism
    val Donate: ImageVector = Icons.Outlined.FavoriteBorder
    val Requests: ImageVector = Icons.AutoMirrored.Outlined.Assignment
    val Settings: ImageVector = Icons.Outlined.Settings
    val Play: ImageVector = Icons.Outlined.PlayCircle

    // Perfil (pestaña Mi Cuenta) y sexo del perro
    val Profile: ImageVector = Icons.Outlined.Person
    val Male: ImageVector = Icons.Outlined.Male
    val Female: ImageVector = Icons.Outlined.Female

    // Versiones rellenas: solo las usa la nav bar para la pestaña seleccionada
    val PawFilled: ImageVector = Icons.Filled.Pets
    val HelpFilled: ImageVector = Icons.Filled.VolunteerActivism
    val DonateFilled: ImageVector = Icons.Filled.Favorite
    val RequestsFilled: ImageVector = Icons.AutoMirrored.Filled.Assignment
    val ProfileFilled: ImageVector = Icons.Filled.Person

    // Donar en especie (HU43): contacto, mapa y una por categoría
    val Phone: ImageVector = Icons.Outlined.Phone
    val Chat: ImageVector = Icons.AutoMirrored.Outlined.Chat
    val Map: ImageVector = Icons.Outlined.Map
    val Food: ImageVector = Icons.Outlined.Pets
    val Cleaning: ImageVector = Icons.Outlined.CleaningServices
    val Medicine: ImageVector = Icons.Outlined.Medication
    val Bed: ImageVector = Icons.Outlined.Bed
    val Package: ImageVector = Icons.Outlined.Inventory2
    val Category: ImageVector = Icons.Outlined.Category

    // Huellita solo con contorno para la nav bar, para que combine con los otros íconos Outlined
    // (Material no trae una huella hueca: Icons.Outlined.Pets sale rellena).
    val PawOutline: ImageVector by lazy { pawOutline() }
}

private const val PAW_STROKE = 1.8f

private fun PathBuilder.circle(
    cx: Float,
    cy: Float,
    r: Float,
) {
    moveTo(cx - r, cy)
    arcToRelative(r, r, 0f, isMoreThanHalf = true, isPositiveArc = true, dx1 = 2 * r, dy1 = 0f)
    arcToRelative(r, r, 0f, isMoreThanHalf = true, isPositiveArc = true, dx1 = -2 * r, dy1 = 0f)
    close()
}

private fun pawOutline(): ImageVector =
    ImageVector
        .Builder(
            name = "PawOutline",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).path(
            fill = null,
            stroke = SolidColor(Color.Black),
            strokeLineWidth = PAW_STROKE,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ) {
            // Dedos
            circle(4.9f, 10.4f, 2.0f)
            circle(9.0f, 5.9f, 2.1f)
            circle(15.0f, 5.9f, 2.1f)
            circle(19.1f, 10.4f, 2.0f)
            // Cojinete
            moveTo(12f, 11.8f)
            curveTo(10.4f, 11.8f, 9.3f, 13.0f, 8.2f, 14.4f)
            curveTo(7.1f, 15.8f, 5.6f, 16.8f, 5.6f, 18.5f)
            curveTo(5.6f, 19.9f, 6.7f, 20.9f, 8.0f, 20.9f)
            curveTo(9.5f, 20.9f, 10.4f, 20.2f, 12f, 20.2f)
            curveTo(13.6f, 20.2f, 14.5f, 20.9f, 16.0f, 20.9f)
            curveTo(17.3f, 20.9f, 18.4f, 19.9f, 18.4f, 18.5f)
            curveTo(18.4f, 16.8f, 16.9f, 15.8f, 15.8f, 14.4f)
            curveTo(14.7f, 13.0f, 13.6f, 11.8f, 12f, 11.8f)
            close()
        }.build()
