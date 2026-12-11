package com.app.android.presentation.designsystem.pages

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import com.app.android.domain.entities.entitiesPerfiles.Perfil
import com.app.android.presentation.designsystem.atoms.QButton
import com.app.android.presentation.designsystem.atoms.QButtonVariant
import com.app.android.presentation.designsystem.atoms.QCard
import com.app.android.presentation.designsystem.atoms.QDivider
import com.app.android.presentation.designsystem.atoms.QLoadingIndicator
import com.app.android.presentation.designsystem.atoms.QText
import com.app.android.presentation.designsystem.atoms.QTextLink
import com.app.android.presentation.designsystem.molecules.QErrorMessage
import com.app.android.presentation.designsystem.molecules.QSection
import com.app.android.presentation.designsystem.organisms.QStateMessage
import com.app.android.presentation.designsystem.organisms.QTopBar
import com.app.android.presentation.designsystem.templates.QScreenScaffold
import com.app.android.presentation.designsystem.theme.QIcons
import com.app.android.presentation.designsystem.theme.QSpacing
import com.app.android.presentation.designsystem.theme.QTextStyle
import com.app.android.presentation.designsystem.theme.QarinoTheme
import com.app.android.presentation.designsystem.organisms.QNavBar
import com.app.android.presentation.designsystem.organisms.QTab

/**
 * Mi cuenta: tipo de cuenta y datos del perfil, con acciones de ver catálogo y cerrar sesión. Si no hay
 * sesión ([hasSession] = false) invita a iniciar sesión sin mostrar datos anteriores.
 * El estado "comprobando sesión" NO va aquí: usa QSesionPage.
 *
 * Dueño: P5 (Páginas).
 * Usa (obligatorio): QScreenScaffold, QTopBar, QSection, QCard, QButton, QStateMessage.
 * Reemplaza a: CuentaScreen (cuerpo).
 */
@Composable
fun QCuentaPage(
    hasSession: Boolean,
    accountType: String,
    profile: Perfil?,
    isLoadingProfile: Boolean,
    isLoggingOut: Boolean,
    errorMessage: String?,
    onRetry: () -> Unit,
    onCatalog: () -> Unit,
    onLogout: () -> Unit,
    onLogin: () -> Unit,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    onTabSelected: (QTab) -> Unit = {},
    isDeletingAccount: Boolean = false,
    onDeleteAccount: (() -> Unit)? = null,
    onPrivacyClick: (() -> Unit)? = null,
) {
    QScreenScaffold(
        topBar = {
            QTopBar(
                title = "Mi cuenta",
                subtitle = if (hasSession) "¡Qué gusto tenerte aquí!" else null,
                onBack = onBack,
            )
        },
        modifier = modifier,
        bottomBar = { QNavBar(selected = QTab.Ajustes, onSelect = onTabSelected) },
    ) {
        if (!hasSession) {
            QStateMessage(
                message = "Inicia sesión para consultar tu cuenta.",
                icon = QIcons.Lock,
                actionText = "Iniciar sesión",
                onAction = onLogin,
            )
            if (errorMessage != null) {
                QErrorMessage(text = errorMessage)
            }
            QTextLink(
                text = "Volver al catálogo",
                onClick = onCatalog,
                modifier = Modifier.align(Alignment.CenterHorizontally),
            )
            return@QScreenScaffold
        }

        QSection(title = "Tu cuenta") {
            DataCard(rows = listOf(DataRow("Tipo de cuenta", accountType)))
        }

        QSection(title = "Mis datos") {
            when {
                isLoadingProfile -> {
                    QLoadingIndicator(
                        modifier = Modifier.align(Alignment.CenterHorizontally).padding(QSpacing.l),
                        contentDescription = "Cargando tus datos",
                    )
                }
                profile != null -> {
                    DataCard(
                        rows =
                            listOf(
                                DataRow("Nombre", "${profile.nombre} ${profile.apellidos}".trim(), "account_name"),
                                DataRow("Teléfono", profile.telefono),
                                DataRow("Fecha de nacimiento", birthDate(profile.fechaNacimiento)),
                                DataRow("Dirección", address(profile)),
                            ),
                    )
                }
            }
        }

        // No se puede reintentar mientras ya se está cargando o cerrando la sesión.
        if (errorMessage != null) {
            QErrorMessage(text = errorMessage)
            QTextLink(
                text = "Volver a consultar",
                onClick = onRetry,
                modifier = Modifier.align(Alignment.CenterHorizontally),
                enabled = !isLoadingProfile && !isLoggingOut,
            )
        }

        QButton(
            text = "Ver catálogo",
            onClick = onCatalog,
            icon = QIcons.Paw,
            enabled = !isLoggingOut,
            fillMaxWidth = true,
        )
        QButton(
            text = "Cerrar sesión",
            onClick = onLogout,
            modifier = Modifier.testTag("account_logout"),
            variant = QButtonVariant.Destructive,
            isLoading = isLoggingOut,
            fillMaxWidth = true,
        )
        if (accountType == "Cliente" && onDeleteAccount != null) {
            QButton(
                text = "Eliminar cuenta",
                onClick = onDeleteAccount,
                modifier = Modifier.testTag("account_delete"),
                variant = QButtonVariant.Destructive,
                enabled = !isLoggingOut && !isDeletingAccount,
                isLoading = isDeletingAccount,
                fillMaxWidth = true,
            )
        }
        
        if (onPrivacyClick != null) {
            QTextLink(
                text = "Aviso de privacidad",
                onClick = onPrivacyClick,
                modifier = Modifier.align(Alignment.CenterHorizontally).testTag("account_privacy"),
            )
        }
    }
}

private data class DataRow(
    val label: String,
    val value: String,
    val tag: String? = null,
)

// Datos de solo lectura. Un valor vacío se muestra como "Sin datos".
@Composable
private fun DataCard(rows: List<DataRow>) {
    QCard(modifier = Modifier.fillMaxWidth()) {
        rows.forEachIndexed { index, row ->
            Column(
                modifier = Modifier.semantics(mergeDescendants = true) {},
                verticalArrangement = Arrangement.spacedBy(QSpacing.xxs),
            ) {
                QText(text = row.label, style = QTextStyle.Caption)
                QText(
                    text = row.value.ifBlank { "Sin datos" },
                    modifier = if (row.tag != null) Modifier.testTag(row.tag) else Modifier,
                    style = QTextStyle.BodyStrong,
                )
            }
            if (index < rows.lastIndex) {
                QDivider(modifier = Modifier.padding(vertical = QSpacing.m))
            }
        }
    }
}

// "1995-03-15" -> "15/03/1995".
private fun birthDate(date: String): String = date.take(10).split('-').reversed().joinToString("/")

private fun address(p: Perfil): String =
    listOf(p.calle, p.numeroExterior, p.codigoPostal.takeIf { it.isNotBlank() }?.let { "C. P. $it" }.orEmpty())
        .filter { it.isNotBlank() }
        .joinToString(", ")

private val previewProfile =
    Perfil(
        nombre = "Persona",
        apellidos = "Ejemplo",
        fechaNacimiento = "1995-03-15",
        telefono = "442 000 0000",
        calle = "Calle Ejemplo",
        numeroExterior = "123",
        codigoPostal = "76000",
    )

@Composable
private fun PreviewCuenta(
    hasSession: Boolean = true,
    profile: Perfil? = previewProfile,
    isLoadingProfile: Boolean = false,
    errorMessage: String? = null,
) {
    QarinoTheme {
        QCuentaPage(
            hasSession = hasSession,
            accountType = "Cliente",
            profile = profile,
            isLoadingProfile = isLoadingProfile,
            isLoggingOut = false,
            errorMessage = errorMessage,
            onRetry = {},
            onCatalog = {},
            onLogout = {},
            onLogin = {},
        )
    }
}

@Preview(showBackground = true, heightDp = 800, name = "QCuentaPage")
@Composable
private fun QCuentaPagePreview() = PreviewCuenta()

@Preview(showBackground = true, heightDp = 800, name = "QCuentaPage - cargando perfil")
@Composable
private fun QCuentaPageLoadingPreview() = PreviewCuenta(profile = null, isLoadingProfile = true)

@Preview(showBackground = true, heightDp = 800, name = "QCuentaPage - error")
@Composable
private fun QCuentaPageErrorPreview() =
    PreviewCuenta(profile = null, errorMessage = "No pudimos cargar tus datos.")

@Preview(showBackground = true, heightDp = 800, name = "QCuentaPage - sin sesión")
@Composable
private fun QCuentaPageNoSessionPreview() = PreviewCuenta(hasSession = false, profile = null)
