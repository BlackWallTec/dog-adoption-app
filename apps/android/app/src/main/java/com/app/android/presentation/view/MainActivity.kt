package com.app.android.presentation.view

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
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
