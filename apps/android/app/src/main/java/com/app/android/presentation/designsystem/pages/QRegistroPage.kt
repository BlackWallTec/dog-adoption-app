package com.app.android.presentation.designsystem.pages

import android.app.DatePickerDialog
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.domain.entities.entitiesPerfiles.CodigoPostal
import com.app.android.domain.entities.entitiesPerfiles.Registro
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.atoms.QTextField
import com.app.android.presentation.designsystem.atoms.QTextLink
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QInfoMessage
import com.app.android.presentation.designsystem.molecules.QLabeledCheckbox
import com.app.android.presentation.designsystem.molecules.QLabeledSelectField
import com.app.android.presentation.designsystem.molecules.QLabeledTextField
import com.app.android.presentation.designsystem.molecules.QSection
import com.app.android.presentation.designsystem.organisms.QTopBar
import com.app.android.presentation.designsystem.templates.QScreenScaffold
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QTheme
import com.app.android.presentation.designsystem.theme.QarinoTheme
import java.util.Calendar
import java.util.Locale
import com.app.android.BuildConfig


/**
 * Crear cuenta: datos personales, dirección (código postal + colonia) y contraseña, con aviso de privacidad.
 * Los errores por campo llegan en [fieldErrors] con las claves de `fields` del backend (nombre, correo,
 * fecha_nacimiento, codigoPostal, id_codigo_postal, contrasena, privacidad...). Cada cambio se avisa con
 * onFieldChange(clave, valor) usando esas mismas claves.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QScreenScaffold, QTopBar, QSection, QLabeledTextField, QLabeledSelectField,
 * QLabeledCheckbox, QButton.
 * Reemplaza a: RegistroContent (RegistroScreen) y los helpers de PerfilesComponents.
 */
@Composable
fun QRegistroPage(
    data: Registro,
    postalCode: String,
    neighborhoods: List<CodigoPostal>,
    isLoadingNeighborhoods: Boolean,
    neighborhoodError: String?,
    fieldErrors: Map<String, String>,
    errorMessage: String?,
    isLoading: Boolean,
    onFieldChange: (key: String, value: String) -> Unit,
    onNeighborhoodSelected: (idCodigoPostal: String) -> Unit,
    onPrivacyChange: (Boolean) -> Unit,
    onRegister: () -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val focus = LocalFocusManager.current
    val enabled = !isLoading
    val uriHandler = LocalUriHandler.current

    QScreenScaffold(
        topBar = {
            QTopBar(
                title = "Crear cuenta",
                subtitle = "Tu próxima historia de cariño empieza aquí.",
                onBack = onCancel,
            )
        },
        modifier = modifier,
        stickyAction = {
            QButton(
                text = "Crear mi cuenta",
                onClick = {
                    focus.clearFocus()
                    onRegister()
                },
                modifier = Modifier.testTag("register_submit"),
                isLoading = isLoading,
                fillMaxWidth = true,
            )
        },
    ) {
        QText(text = "Completa tus datos. El número interior es opcional.")

        QSection(title = "Tus datos") {
            FormCard {
                Field("nombre", "Nombre(s)", "Tu nombre", data.nombre, fieldErrors, enabled, onFieldChange)
                Field("apellidos", "Apellidos", "Tus apellidos", data.apellidos, fieldErrors, enabled, onFieldChange)
                Field(
                    "correo", "Correo", "tu@correo.com", data.correo, fieldErrors, enabled, onFieldChange,
                    keyboardType = KeyboardType.Email, leadingIcon = QIcons.Email,
                )
                Field(
                    "telefono", "Teléfono", "10 dígitos", data.telefono, fieldErrors, enabled, onFieldChange,
                    keyboardType = KeyboardType.Phone,
                )
                BirthDateField(
                    value = data.fechaNacimiento,
                    onChange = { onFieldChange("fecha_nacimiento", it) },
                    enabled = enabled,
                    error = fieldErrors["fecha_nacimiento"],
                )
            }
        }

        QSection(title = "Tu dirección") {
            FormCard {
                Field("calle", "Calle", "Nombre de la calle", data.calle, fieldErrors, enabled, onFieldChange)
                Row(horizontalArrangement = Arrangement.spacedBy(QSpacing.m)) {
                    Field(
                        "numero_exterior", "Núm. exterior", "123", data.numeroExterior, fieldErrors, enabled,
                        onFieldChange, keyboardType = KeyboardType.Number, modifier = Modifier.weight(1f),
                    )
                    Field(
                        "numero_interior", "Núm. interior", "Opcional", data.numeroInterior, fieldErrors, enabled,
                        onFieldChange, keyboardType = KeyboardType.Number, modifier = Modifier.weight(1f),
                    )
                }
                Field(
                    "codigoPostal", "Código postal", "5 dígitos", postalCode, fieldErrors, enabled, onFieldChange,
                    keyboardType = KeyboardType.Number, leadingIcon = QIcons.Location,
                )
                NeighborhoodField(
                    postalCode = postalCode,
                    options = neighborhoods,
                    selectedId = data.idCodigoPostal,
                    isLoading = isLoadingNeighborhoods,
                    error = neighborhoodError ?: fieldErrors["id_codigo_postal"],
                    enabled = enabled,
                    onSelect = onNeighborhoodSelected,
                )
            }
        }

        QSection(title = "Tu contraseña") {
            FormCard {
                Field(
                    "contrasena", "Contraseña", "Tu contraseña", data.contrasena, fieldErrors, enabled,
                    onFieldChange, keyboardType = KeyboardType.Password, isPassword = true, leadingIcon = QIcons.Lock,
                )
                Field(
                    "confirmContrasena", "Confirmar contraseña", "Repite tu contraseña", data.confirmContrasena,
                    fieldErrors, enabled, onFieldChange, keyboardType = KeyboardType.Password, isPassword = true,
                    leadingIcon = QIcons.Lock, imeAction = ImeAction.Done,
                )
            }
        }

        QInfoMessage(
            text =
                "Usamos tus datos para crear tu cuenta y gestionar tus trámites con Qariño Animal: " +
                        "nombre, apellidos, fecha de nacimiento, correo, teléfono y domicilio. " +
                        "Según tus trámites, también tratamos datos de adopción, INE, comprobante de " +
                        "domicilio, donativos, datos fiscales y voluntariado.",
            title = "Datos que recabamos y para qué",
            icon = QIcons.Lock,
        )
        QTextLink(
            text = "Aviso de privacidad",
            onClick = { uriHandler.openUri(AVISO_PRIVACIDAD_URL) },
            modifier = Modifier.testTag("register_aviso_privacidad"),
        )
        Column {
            QLabeledCheckbox(
                text = "He leído y acepto el aviso de privacidad.",
                checked = data.privacidad,
                onCheckedChange = onPrivacyChange,
                modifier = Modifier.testTag("register_privacidad"),
                enabled = enabled,
            )
            fieldErrors["privacidad"]?.let { ErrorCaption(it) }
        }

        if (errorMessage != null) {
            QErrorMessage(text = errorMessage)
        }

        QTextLink(
            text = "Ya tengo cuenta. Iniciar sesión",
            onClick = onCancel,
            modifier = Modifier.align(Alignment.CenterHorizontally).testTag("register_cancel"),
        )
    }
}

@Composable
private fun FormCard(content: @Composable () -> Unit) {
    QCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(QSpacing.l)) {
            content()
        }
    }
}

// Un campo del formulario. testTag = "register_<clave>" para las pruebas de Compose.
@Composable
private fun Field(
    key: String,
    label: String,
    placeholder: String,
    value: String,
    errors: Map<String, String>,
    enabled: Boolean,
    onChange: (String, String) -> Unit,
    modifier: Modifier = Modifier,
    keyboardType: KeyboardType = KeyboardType.Text,
    isPassword: Boolean = false,
    leadingIcon: ImageVector? = null,
    imeAction: ImeAction = ImeAction.Next,
) {
    QLabeledTextField(
        label = label,
        value = value,
        onValueChange = { onChange(key, it) },
        placeholder = placeholder,
        modifier = modifier.fillMaxWidth().testTag("register_$key"),
        leadingIcon = leadingIcon,
        errorText = errors[key],
        enabled = enabled,
        isPassword = isPassword,
        keyboardOptions =
            KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction, autoCorrectEnabled = false),
    )
}

// Fecha AAAA-MM-DD: se puede escribir o elegir con el calendario del sistema (no permite fechas futuras).
@Composable
private fun BirthDateField(
    value: String,
    onChange: (String) -> Unit,
    enabled: Boolean,
    error: String?,
) {
    val context = LocalContext.current
    var open by remember { mutableStateOf(false) }
    // El diálogo se cierra si la pantalla sale de composición.
    if (open) {
        DisposableEffect(context) {
            val today = Calendar.getInstance()
            val parts = value.split('-').mapNotNull { it.toIntOrNull() }
            val dialog =
                DatePickerDialog(
                    context,
                    { _, year, month, day ->
                        onChange(String.format(Locale.ROOT, "%04d-%02d-%02d", year, month + 1, day))
                        open = false
                    },
                    parts.getOrNull(0)?.takeIf { it in 1900..today.get(Calendar.YEAR) } ?: DEFAULT_YEAR,
                    (parts.getOrNull(1)?.takeIf { it in 1..12 } ?: 1) - 1,
                    parts.getOrNull(2)?.takeIf { it in 1..31 } ?: 1,
                )
            dialog.datePicker.maxDate = today.timeInMillis
            dialog.setOnDismissListener { open = false }
            dialog.show()
            onDispose {
                dialog.setOnDismissListener(null)
                dialog.dismiss()
            }
        }
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        QText(text = "Fecha de nacimiento", style = QTextStyle.BodyStrong)
        Spacer(modifier = Modifier.height(QSpacing.s))
        QTextField(
            value = value,
            onValueChange = onChange,
            placeholder = "AAAA-MM-DD",
            modifier = Modifier.fillMaxWidth().testTag("register_fecha_nacimiento"),
            trailingIcon = QIcons.Calendar,
            onTrailingIconClick = { if (enabled) open = true },
            enabled = enabled,
            isError = error != null,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Next),
        )
        Spacer(modifier = Modifier.height(QSpacing.xs))
        if (error != null) {
            ErrorCaption(error)
        } else {
            QText(
                text = "Escríbela o tócala en el calendario.",
                style = QTextStyle.Caption,
                color = QTheme.colors.textSecondary,
            )
        }
    }
}

// La colonia se elige de las que corresponden al código postal (se guarda su id, no el número postal).
@Composable
private fun NeighborhoodField(
    postalCode: String,
    options: List<CodigoPostal>,
    selectedId: String,
    isLoading: Boolean,
    error: String?,
    enabled: Boolean,
    onSelect: (String) -> Unit,
) {
    var expanded by remember(postalCode) { mutableStateOf(false) }
    val selected = options.firstOrNull { it.idCodigoPostal == selectedId }
    val canOpen = enabled && !isLoading && options.isNotEmpty()
    val placeholder =
        when {
            isLoading -> "Buscando colonias…"
            postalCode.length != POSTAL_CODE_LENGTH -> "Primero escribe tu código postal"
            options.isEmpty() -> "Sin colonias para este código"
            else -> "Selecciona tu colonia"
        }

    QLabeledSelectField(
        label = "Colonia",
        value = selected?.let { "${it.colonia}, ${it.municipio}" },
        onClick = { if (canOpen) expanded = true },
        modifier = Modifier.fillMaxWidth().testTag("register_colonia"),
        placeholder = placeholder,
        errorText = error,
        enabled = canOpen,
        expanded = expanded && canOpen,
        onDismissRequest = { expanded = false },
        options = options.map { "${it.colonia}, ${it.municipio}, ${it.estado}" },
        onOptionSelected = { index ->
            options.getOrNull(index)?.let { onSelect(it.idCodigoPostal) }
            expanded = false
        },
    )
}

@Composable
private fun ErrorCaption(text: String) {
    QText(
        text = text,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        style = QTextStyle.Caption,
        color = QTheme.colors.error,
    )
}

private const val DEFAULT_YEAR = 2000
private const val POSTAL_CODE_LENGTH = 5

private val previewNeighborhoods =
    listOf(
        CodigoPostal("1", "76000", "Centro", "Querétaro", "Querétaro"),
        CodigoPostal("2", "76000", "Las Campanas", "Querétaro", "Querétaro"),
    )

@Preview(showBackground = true, heightDp = 1600, name = "QRegistroPage")
@Composable
private fun QRegistroPagePreview() {
    QarinoTheme {
        QRegistroPage(
            data = Registro(nombre = "Persona", apellidos = "Ejemplo", idCodigoPostal = "1"),
            postalCode = "76000",
            neighborhoods = previewNeighborhoods,
            isLoadingNeighborhoods = false,
            neighborhoodError = null,
            fieldErrors = emptyMap(),
            errorMessage = null,
            isLoading = false,
            onFieldChange = { _, _ -> },
            onNeighborhoodSelected = {},
            onPrivacyChange = {},
            onRegister = {},
            onCancel = {},
        )
    }
}

@Preview(showBackground = true, heightDp = 1600, name = "QRegistroPage - errores")
@Composable
private fun QRegistroPageErrorPreview() {
    QarinoTheme {
        QRegistroPage(
            data = Registro(correo = "correo-mal"),
            postalCode = "760",
            neighborhoods = emptyList(),
            isLoadingNeighborhoods = false,
            neighborhoodError = null,
            fieldErrors =
                mapOf(
                    "nombre" to "Ingresa tu nombre.",
                    "correo" to "Ingresa un correo válido.",
                    "fecha_nacimiento" to "Debes ser mayor de edad.",
                    "privacidad" to "Debes aceptar el aviso de privacidad.",
                ),
            errorMessage = "No pudimos crear tu cuenta. Revisa los campos marcados.",
            isLoading = false,
            onFieldChange = { _, _ -> },
            onNeighborhoodSelected = {},
            onPrivacyChange = {},
            onRegister = {},
            onCancel = {},
        )
    }
}

// Aviso integral publicado en el sitio web
private const val AVISO_PRIVACIDAD_URL = BuildConfig.BASE_URL.trimEnd('/') + "/aviso-privacidad"