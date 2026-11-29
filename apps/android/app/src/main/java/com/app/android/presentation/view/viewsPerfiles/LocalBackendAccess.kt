package com.app.android.presentation.view.viewsPerfiles

import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import com.app.android.BuildConfig
import com.app.android.presentation.designsystem.pages.QRedLocalPage
import java.net.URI

/** Android 17 exige permiso para el servidor local usado durante desarrollo. */
@Composable
fun LocalBackendAccess(content: @Composable () -> Unit) {
    val host = URI(BuildConfig.BASE_URL).host.orEmpty()
    val local =
        host == "localhost" ||
            host.startsWith("10.") ||
            host.startsWith("127.") ||
            host.startsWith("192.168.") ||
            Regex("172\\.(1[6-9]|2[0-9]|3[01])\\..*").matches(host) ||
            host.endsWith(".local")
    if (!BuildConfig.DEBUG || Build.VERSION.SDK_INT < 37 || !local) {
        content()
        return
    }
    val context = LocalContext.current
    val permission = "android.permission.ACCESS_LOCAL_NETWORK"
    var granted by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED)
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
    if (granted) {
        content()
    } else {
        QRedLocalPage(onAllow = { launcher.launch(permission) })
    }
}
