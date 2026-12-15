import java.net.URI
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.hilt.android)
    alias(libs.plugins.kotlin.ksp)
    id("com.google.android.libraries.mapsplatform.secrets-gradle-plugin")
    id("com.google.gms.google-services")
}

// Valores de tu máquina (no se suben al repo)
val localProps =
    Properties().apply {
        val f = rootProject.file("local.properties")
        if (f.exists()) f.inputStream().use { load(it) }
    }

// Valores por defecto de producción (sí se suben al repo)
val defaultProps =
    Properties().apply {
        val f = rootProject.file("local.defaults.properties")
        if (f.exists()) f.inputStream().use { load(it) }
    }

val keystoreProps =
    Properties().apply {
        val f = rootProject.file("keystore.properties")
        if (f.exists()) f.inputStream().use { load(it) }
    }

// Primero local.properties; si no existe la clave, local.defaults.properties
fun getProperty(key: String): String = localProps.getProperty(key) ?: defaultProps.getProperty(key, "")

// Dominio de los enlaces https que abren la app (sale de WEB_URL)
val appLinkHost: String =
    getProperty("BASE_URL")
        .let { runCatching { URI(it.trim()).host }.getOrNull() }
        .orEmpty()
        .ifBlank { "invalid.example" }

android {
    namespace = "com.app.android"
    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "org.qarinoanimal.app"
        minSdk = 29
        targetSdk = 37
        versionCode = 40
        versionName = "0.40.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        manifestPlaceholders["appLinkHost"] = appLinkHost

        buildConfigField("String", "BASE_URL", "\"${getProperty("BASE_URL")}\"")
        buildConfigField("String", "CORREO_PRIVACIDAD", "\"${getProperty("CORREO_PRIVACIDAD")}\"")
    }

    signingConfigs {
        create("release") {
            if (keystoreProps.isNotEmpty()) {
                storeFile = file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            optimization {
                enable = true
                packageScope = setOf("androidx.**", "kotlin.**", "kotlinx.**")
            }
            proguardFiles("proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
        isCoreLibraryDesugaringEnabled = true
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

secrets {
    ignoreList.add("sdk.*")
    defaultPropertiesFileName = "local.defaults.properties"
}

dependencies {
    implementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.foundation.layout)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.security.crypto) // EncryptedSharedPreferences (token cifrado)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.material.icons.extended)

    // Hilt (Inyección de dependencias)
    implementation(libs.hilt.android)
    ksp(libs.hilt.compiler)
    implementation(libs.androidx.hilt.navigation.compose)

    // Networking
    implementation(libs.retrofit)
    implementation(libs.converter.gson)
    implementation(libs.logging.interceptor) // Intercepta los json de llamadas HTTP

    // Firebase
    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-messaging")

    // Testing & Debug
    testImplementation(libs.junit)
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.9.0")
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.junit)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
    ksp(libs.hilt.compiler)

    // para las imagenes
    implementation("io.coil-kt.coil3:coil-compose:3.6.3") //
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.6.3") //
    implementation(libs.converter.gson)
    implementation(libs.logging.interceptor) // Intercepta los json de llamadas HTTP
    implementation("androidx.hilt:hilt-lifecycle-viewmodel-compose:1.3.0")
    implementation(libs.androidx.material.icons.extended)

    // Lifecycle + Navigation
    implementation(libs.androidx.lifecycle.runtime.compose)
    // Media3 ExoPlayer
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-ui:1.5.1")
    implementation(libs.androidx.navigation.compose)
    // Retrofit
    implementation(libs.retrofit)
    implementation(libs.converter.gson)
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")

    implementation("androidx.exifinterface:exifinterface:1.4.2")
}
