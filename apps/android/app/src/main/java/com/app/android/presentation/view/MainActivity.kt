package com.app.android.presentation.view

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.app.android.presentation.navigation.AppNavigation
import com.app.android.presentation.view.viewsPerfiles.LocalBackendAccess
import dagger.hilt.android.AndroidEntryPoint
import com.app.android.presentation.designsystem.theme.QarinoTheme
@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Pantalla completa con las barras del sistema transparentes: la app pinta el color de atrás.
        // Abajo se ve el color de la nav bar de la app (QNavBar lo extiende debajo de la barra del sistema).
        // Íconos oscuros en ambas barras (la top bar es amarillo claro y la nav bar beige), también en modo oscuro.
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
        )
        // Sin el velo que el sistema pone sobre la barra de 3 botones: así se ve el color de la nav bar.
        window.isNavigationBarContrastEnforced = false
        setContent {
            QarinoTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    // El enrutador toma el control total de la app desde aquí
                    // Pide el permiso de red local antes de consultar la API de desarrollo en Android 17.
                    LocalBackendAccess {
                        AppNavigation()
                    }
                }
            }
        }
    }
}
