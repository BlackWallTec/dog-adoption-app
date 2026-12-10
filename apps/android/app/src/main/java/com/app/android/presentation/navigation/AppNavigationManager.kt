package com.app.android.presentation.navigation

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.navigation
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import androidx.navigation.navDeepLink
import com.app.android.domain.entities.entitiesPerfiles.Sesion
import com.app.android.presentation.designsystem.organisms.LocalCampana
import com.app.android.presentation.designsystem.organisms.QCampana
import com.app.android.presentation.util.formatearMonto
import com.app.android.presentation.view.viewsCatalogo.CatalogoFiltrosRoute
import com.app.android.presentation.view.viewsCatalogo.DogDetailScreenView
import com.app.android.presentation.view.viewsConfiguracion.ConfiguracionScreen
import com.app.android.presentation.view.viewsDonativos.DatosFiscalesRoute
import com.app.android.presentation.view.viewsDonativos.DonarDineroRoute
import com.app.android.presentation.view.viewsDonativos.DonarEspecieRoute
import com.app.android.presentation.view.viewsDonativos.DonarRoute
import com.app.android.presentation.view.viewsDonativos.DonativoEnviadoScreen
import com.app.android.presentation.view.viewsDonativos.MisDonativosRoute
import com.app.android.presentation.view.viewsNotificaciones.NotificacionesRoute
import com.app.android.presentation.view.viewsPerfiles.CorreoScreen
import com.app.android.presentation.view.viewsPerfiles.CuentaScreen
import com.app.android.presentation.view.viewsPerfiles.InicioSesionScreen
import com.app.android.presentation.view.viewsPerfiles.LoginScreen
import com.app.android.presentation.view.viewsPerfiles.RegistroScreen
import com.app.android.presentation.view.viewsSolicitudes.CompromisoRoute
import com.app.android.presentation.view.viewsSolicitudes.ConfirmarRoute
import com.app.android.presentation.view.viewsSolicitudes.DatosGeneralesRoute
import com.app.android.presentation.view.viewsSolicitudes.EnviadaRoute
import com.app.android.presentation.view.viewsSolicitudes.MisSolicitudesRoute
import com.app.android.presentation.view.viewsSolicitudes.RequisitosRoute
import com.app.android.presentation.view.viewsSolicitudes.TuHogarRoute
import com.app.android.presentation.view.viewsSolicitudes.UploadDocumentsRoute
import com.app.android.presentation.view.viewsVoluntariado.ConfirmacionInscripcionRoute
import com.app.android.presentation.view.viewsVoluntariado.DetalleProgramaScreen
import com.app.android.presentation.view.viewsVoluntariado.MisProgramasScreen
import com.app.android.presentation.view.viewsVoluntariado.ProgramasScreen
import com.app.android.presentation.viewmodel.viewModelNotificaciones.ConteoNotificacionesViewModel
import com.app.android.presentation.viewmodel.viewModelPerfiles.SesionUiState
import com.app.android.presentation.viewmodel.viewModelPerfiles.SesionViewModel
import com.app.android.presentation.viewmodel.viewModelSolicitudes.SeccionSolicitud
import com.app.android.presentation.viewmodel.viewModelVoluntariado.DetalleProgramaViewModel

// Regreso al catálogo sin dejar pantallas anteriores encima(despues de login).
private fun NavController.reiniciarEnCatalogo() {
    navigate(Screen.Catalogo.ruta) {
        popUpTo(graph.id) { inclusive = false }
        launchSingleTop = true
    }
}

// Ir al catálogo apilándolo (pila lógica).
// quitarActual = true saca de la pila la pantalla de donde vengo (login, confirmaciones),
// para que "atrás" no regrese a ella.
private fun NavController.irAlCatalogo(quitarActual: Boolean = false) {
    val actual = currentDestination?.id
    navigate(Screen.Catalogo.ruta) {
        if (quitarActual && actual != null) {
            popUpTo(actual) { inclusive = true }
        }
        launchSingleTop = true
    }
}

// Regresa una pantalla; si no hay a dónde (se abrió por push o enlace), va al catálogo.
private fun NavController.volver() {
    if (previousBackStackEntry != null) popBackStack() else irAlCatalogo(quitarActual = true)
}

// Después de guardar un paso, si viene de confirmar
private fun NavController.siguientePaso(
    desdeConfirmar: Boolean,
    siguiente: String,
) {
    if (desdeConfirmar) {
        popBackStack(Screen.Confirmar.ruta, inclusive = false)
    } else {
        navigate(siguiente)
    }
}

// Al perder la sesión, saco las pantallas privadas de la pila.
private fun NavController.irAlLogin() {
    navigate(Screen.Login.ruta) {
        popUpTo(Screen.Catalogo.ruta) { inclusive = false }
        launchSingleTop = true
    }
}

// La opción de ajustes abre la cuenta; ahí se revisa si hace falta iniciar sesión.
// Barra de abajo: 0 Catálogo, 1 Ayudar, 2 Donar, 3 Solicitudes, 4 Ajustes.
private fun NavController.irAOpcionBarra(opcion: Int) {
    // Pantalla que se ve al abrir la pestaña (Ayudar abre su grafo, que empieza en Programas)
    val (destino, pantallaInicial) =
        when (opcion) {
            0 -> Screen.Catalogo.ruta to Screen.Catalogo.ruta
            1 -> Screen.GrafoVoluntariado.ruta to Screen.Programas.ruta
            2 -> Screen.Donar.ruta to Screen.Donar.ruta
            3 -> Screen.MisSolicitudes.ruta to Screen.MisSolicitudes.ruta
            4 -> Screen.Configuracion.ruta to Screen.Configuracion.ruta
            else -> return
        }

    // Si ya estoy en el inicio de esa pestaña, no la vuelvo a apilar.
    if (currentDestination?.route == pantallaInicial) return

    navigate(destino) { launchSingleTop = true }
}

// Regresa al inicio de Donar; si no está en la pila (llegó tras el login), lo abre en lugar de la actual.
private fun NavController.volverADonar() {
    if (popBackStack(Screen.Donar.ruta, inclusive = false)) return
    val actual = currentDestination?.id
    navigate(Screen.Donar.ruta) {
        if (actual != null) popUpTo(actual) { inclusive = true }
        launchSingleTop = true
    }
}

// Ruta con sus argumentos ya sustituidos (p. ej. solicitud_requisitos/123), para volver a ella tras el login.
private fun NavBackStackEntry.rutaConcreta(): String? {
    var ruta = destination.route ?: return null
    val args = arguments ?: return ruta
    args.keySet().forEach { clave ->
        args.getString(clave)?.let { ruta = ruta.replace("{$clave}", Uri.encode(it)) }
    }
    return ruta
}

// Espero la revisión de sesión antes de mostrar datos de una cuenta.
@Composable
private fun ConSesion(
    estado: SesionUiState,
    navController: NavController,
    sesionViewModel: SesionViewModel,
    recordarDestino: (String?) -> Unit,
    content: @Composable (Sesion) -> Unit,
) {
    val sesion = estado.sesion
    when {
        estado.comprobando -> {
            InicioSesionScreen(
                state = estado,
                onRetry = sesionViewModel::restaurar,
                onGuest = { navController.irAlCatalogo(quitarActual = true) },
            )
        }

        sesion != null -> {
            content(sesion)
        }

        // No convertir un fallo de red al restaurar en una sesión cerrada.
        estado.error != null -> {
            InicioSesionScreen(
                state = estado,
                onRetry = sesionViewModel::restaurar,
                onGuest = { navController.irAlCatalogo(quitarActual = true) },
            )
        }

        // Esto también se ejecuta si la sesión vence o se cierra.
        else -> {
            LaunchedEffect(Unit) {
                // Recuerdo a dónde iba (salvo Cuenta, que es también el destino al cerrar sesión).
                val ruta = navController.currentBackStackEntry?.rutaConcreta()
                recordarDestino(ruta?.takeIf { it != Screen.Cuenta.ruta })
                navController.irAlLogin()
            }
        }
    }
}

@Composable
fun AppNavigation() {
    // 1. El NavController que controla el estado de la navegación
    val navController = rememberNavController()
    val context = LocalContext.current
    var destinoTrasLogin by rememberSaveable { mutableStateOf<String?>(null) }
    // Sesión compartida entre las pantallas de la aplicación.
    val sesionViewModel: SesionViewModel = hiltViewModel()
    val estadoSesion by sesionViewModel.state.collectAsStateWithLifecycle()
    val isClienteLoggedIn = estadoSesion.sesion != null && estadoSesion.sesion?.usuario?.rol == "Cliente"
    // Campana (bloque 8): un solo contador para toda la app.
    // Se refresca al cambiar de pantalla (incluye volver de Avisos) y se limpia al cerrar sesión.
    val conteoViewModel: ConteoNotificacionesViewModel = hiltViewModel()
    val noLeidas by conteoViewModel.noLeidas.collectAsStateWithLifecycle()
    val entradaActual by navController.currentBackStackEntryAsState()
    LaunchedEffect(entradaActual?.destination?.route, estadoSesion.sesion) {
        if (estadoSesion.sesion != null) conteoViewModel.refrescar() else conteoViewModel.limpiar()
    }

    // Avisos de la cuenta (p. ej. al eliminarla): se muestran una vez y se limpian.
    LaunchedEffect(estadoSesion.avisoCuenta) {
        val aviso = estadoSesion.avisoCuenta ?: return@LaunchedEffect
        Toast.makeText(context, aviso, Toast.LENGTH_LONG).show()
        sesionViewModel.limpiarAvisoCuenta()
    }

    // Notificaciones push
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val launcher =
            rememberLauncherForActivityResult(
                contract = ActivityResultContracts.RequestPermission(),
            ) { granted ->
                if (granted) {
                    Log.d("NotificationPermission", "Permission granted successfully")
                } else {
                    Log.d("NotificationPermission", "Permission denied by user")
                }
            }

        LaunchedEffect(isClienteLoggedIn) {
            if (isClienteLoggedIn) {
                val permission = Manifest.permission.POST_NOTIFICATIONS
                val hasPermission = ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
                if (!hasPermission) {
                    launcher.launch(permission)
                }
            }
        }
    }
    // Campana de la top bar para todas las pantallas (QTopBar la lee de LocalCampana).
    CompositionLocalProvider(
        LocalCampana provides
            QCampana(
                noLeidas = noLeidas,
                alTocar = { navController.navigate(Screen.Notificaciones.ruta) { launchSingleTop = true } },
            ),
    ) {
        // 2. El NavHost donde defines la pantalla de inicio (startDestination)
        NavHost(
            navController = navController,
            // startDestination = Screen.DetallePerro.crearRuta("0edfe707-cc43-4bcf-bd43-a7f61e312e17"),
            startDestination = Screen.Catalogo.ruta,
        ) {
            // El login entrega la sesión al mismo ViewModel que usa la cuenta.
            composable(route = Screen.Login.ruta) {
                LoginScreen(
                    onBackToCatalog = {
                        destinoTrasLogin = null
                        navController.irAlCatalogo(quitarActual = true)
                    },
                    onExploreWithoutAccount = {
                        destinoTrasLogin = null
                        navController.irAlCatalogo(quitarActual = true)
                    },
                    onRegister = {
                        navController.navigate(Screen.Registro.ruta) { launchSingleTop = true }
                    },
                    onRecoverPassword = { correo -> navController.navigate(Screen.Correo.crearRuta(correo, true)) },
                    onConfirmEmail = { correo -> navController.navigate(Screen.Correo.crearRuta(correo, false)) },
                    onAuthenticated = { sesion ->
                        sesionViewModel.autenticado(sesion)
                        // Después de iniciar sesión siempre se regresa al catálogo, con la pila limpia.
                        destinoTrasLogin = null
                        navController.reiniciarEnCatalogo()
                    },
                )
            }

            // El registro no inicia sesión: primero confirma el correo si está habilitado; después vuelve al login.
            composable(route = Screen.Registro.ruta) {
                RegistroScreen(
                    onCancel = navController::irAlLogin,
                    onRegistered = { correo, requiereConfirmacion, correoEnviado ->
                        if (requiereConfirmacion) {
                            if (!correoEnviado) {
                                Toast
                                    .makeText(
                                        context,
                                        "Cuenta creada. Solicita otro código para confirmar tu correo.",
                                        Toast.LENGTH_LONG,
                                    ).show()
                            }
                            navController.navigate(Screen.Correo.crearRuta(correo, false)) {
                                popUpTo(Screen.Registro.ruta) { inclusive = true }
                            }
                        } else {
                            Toast
                                .makeText(context, "Cuenta creada. Inicia sesión.", Toast.LENGTH_LONG)
                                .show()
                            navController.irAlLogin()
                        }
                    },
                )
            }

            // Ajustes: menú que lleva a la cuenta (Perfiles) y a las pantallas de cada módulo.
            composable(route = Screen.Configuracion.ruta) {
                // Ajustes necesita una sesión válida; sin sesión se va al login.
                ConSesion(estadoSesion, navController, sesionViewModel, { destinoTrasLogin = it }) {
                    ConfiguracionScreen(
                        onNavSelect = navController::irAOpcionBarra,
                        onMiCuenta = { navController.navigate(Screen.Cuenta.ruta) },
                        onMisSolicitudes = { navController.navigate(Screen.MisSolicitudes.ruta) { launchSingleTop = true } },
                        onMisProgramas = {
                            navController.navigate(Screen.MisVoluntariados.ruta) { launchSingleTop = true }
                        },
                        onDatosFiscales = { navController.navigate(Screen.DatosFiscales.ruta) },
                        onMisDonativos = { navController.navigate(Screen.MisDonativos.ruta) },
                    )
                }
            }

            composable(
                Screen.Correo.ruta,
                arguments =
                    listOf(
                        navArgument("correo") {
                            type = NavType.StringType
                            defaultValue = ""
                        },
                        navArgument("recuperar") {
                            type = NavType.BoolType
                            defaultValue = false
                        },
                    ),
            ) {
                CorreoScreen(onCancel = navController::irAlLogin, onFinished = { recuperar ->
                    Toast
                        .makeText(
                            context,
                            if (recuperar) "Contraseña actualizada. Inicia sesión." else "Correo confirmado. Inicia sesión.",
                            Toast.LENGTH_LONG,
                        ).show()
                    navController.irAlLogin()
                })
            }

            // Conecto los botones de cuenta sin meter peticiones de red en la vista.
            composable(route = Screen.Cuenta.ruta) {
                ConSesion(estadoSesion, navController, sesionViewModel, { destinoTrasLogin = it }) {
                    CuentaScreen(
                        state = estadoSesion,
                        onRetry = sesionViewModel::consultarPerfil,
                        onCatalog = { navController.irAlCatalogo() },
                        onLogout = {
                            destinoTrasLogin = null
                            sesionViewModel.salir()
                        },
                        onLogin = navController::irAlLogin,
                        onDelete = sesionViewModel::eliminarCuenta,
                        onNavSelect = navController::irAOpcionBarra,
                        onBack = { navController.volver() },
                    )
                }
            }

            // ========= Pantallas Catalogo ========
            composable(route = Screen.Catalogo.ruta) {
                CatalogoFiltrosRoute(
                    onDogClick = { dogId ->
                        navController.navigate(
                            Screen.DetallePerro.crearRuta(dogId),
                        )
                    },
                    // Ajustes abre la cuenta o pide login según el estado de sesión.
                    onNavSelect = navController::irAOpcionBarra,
                )
            }
            // PANTALLA 2: El detalle del perro
            composable(
                route = Screen.DetallePerro.ruta,
                arguments =
                    listOf(
                        navArgument("dogId") { type = NavType.StringType },
                    ),
                deepLinks = listOf(navDeepLink { uriPattern = "qarino://perro/{dogId}" }),
            ) { backStackEntry ->
                // Extraemos de forma segura el ID que viaja en la ruta
                val dogId = backStackEntry.arguments?.getString("dogId") ?: ""

                // Llamamos a la función composable de la pantalla pasándole el ID extraído
                DogDetailScreenView(
                    dogId = dogId,
                    onBackClick = { navController.volver() },
                    onAdoptClick = { dogId ->
                        navController.navigate(Screen.Requisitos.crearRuta(dogId))
                    },
                    onNavSelect = navController::irAOpcionBarra,
                )
            }

            // ========= Pantallas Solicitudes ========

            // SOLICITUDES - HU06: Mis solicitudes

            // SOLICITUDES: Paso 1 - Requisitos
            composable(
                route = Screen.Requisitos.ruta,
                arguments =
                    listOf(
                        navArgument("idPerro") { type = NavType.StringType },
                    ),
            ) { backStackEntry ->
                // Estos datos necesitan una sesión válida.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { sesion ->
                    val idPerro = backStackEntry.arguments?.getString("idPerro") ?: ""

                    RequisitosRoute(
                        idUsuario = sesion.usuario.id, // El id sale de la sesión actual.
                        idPerro = idPerro,
                        onBack = { navController.navigateUp() },
                        onIrADatosGenerales = { navController.navigate(Screen.DatosGenerales.crearRuta()) },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // SOLICITUDES: Paso 2 - Datos generales
            composable(
                route = Screen.DatosGenerales.ruta,
                arguments =
                    listOf(
                        navArgument("desdeConfirmar") {
                            type = NavType.BoolType
                            defaultValue = false
                        },
                    ),
            ) { backStackEntry ->
                val desdeConfirmar = backStackEntry.arguments?.getBoolean("desdeConfirmar") ?: false
                // Estos datos necesitan una sesión válida.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    DatosGeneralesRoute(
                        onBack = { navController.navigateUp() },
                        onIrATuHogar = {
                            navController.siguientePaso(desdeConfirmar, Screen.TuHogar.crearRuta())
                        },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // SOLICITUDES: Paso 3 - Tu Hogar
            composable(
                route = Screen.TuHogar.ruta,
                arguments =
                    listOf(
                        navArgument("desdeConfirmar") {
                            type = NavType.BoolType
                            defaultValue = false
                        },
                    ),
            ) { backStackEntry ->
                val desdeConfirmar = backStackEntry.arguments?.getBoolean("desdeConfirmar") ?: false
                ConSesion(estadoSesion, navController, sesionViewModel, { destinoTrasLogin = it }) { _ ->
                    TuHogarRoute(
                        onBack = { navController.navigateUp() },
                        onIrACompromiso = {
                            navController.siguientePaso(desdeConfirmar, Screen.Compromiso.crearRuta())
                        },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // SOLICITUDES: Paso 4 - Compromiso
            composable(
                route = Screen.Compromiso.ruta,
                arguments =
                    listOf(
                        navArgument("desdeConfirmar") {
                            type = NavType.BoolType
                            defaultValue = false
                        },
                    ),
            ) { backStackEntry ->
                val desdeConfirmar = backStackEntry.arguments?.getBoolean("desdeConfirmar") ?: false
                // Estos datos necesitan una sesión válida.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    CompromisoRoute(
                        onBack = { navController.navigateUp() },
                        onIrADocumentoss = {
                            navController.siguientePaso(desdeConfirmar, Screen.Documentos.crearRuta())
                        },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // SOLICITUDES Paso 5 - Documentos
            composable(
                route = Screen.Documentos.ruta,
                arguments =
                    listOf(
                        navArgument("desdeConfirmar") {
                            type = NavType.BoolType
                            defaultValue = false
                        },
                    ),
            ) { backStackEntry ->
                val desdeConfirmar = backStackEntry.arguments?.getBoolean("desdeConfirmar") ?: false
                ConSesion(estadoSesion, navController, sesionViewModel, { destinoTrasLogin = it }) { _ ->
                    UploadDocumentsRoute(
                        onBackClick = { navController.navigateUp() },
                        onContinuarClick = {
                            navController.siguientePaso(desdeConfirmar, Screen.Confirmar.ruta)
                        },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // Paso 6 - Confirmar
            composable(route = Screen.Confirmar.ruta) {
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    ConfirmarRoute(
                        onBack = { navController.navigateUp() },
                        onEditarSeccion = { seccion, modoEdicion ->
                            if (modoEdicion) {
                                // Viene de Mis solicitudes: no hay pasos atrás en la pila, se navega al paso
                                val ruta =
                                    when (seccion) {
                                        SeccionSolicitud.DATOS_GENERALES -> Screen.DatosGenerales.crearRuta(desdeConfirmar = true)
                                        SeccionSolicitud.TU_HOGAR -> Screen.TuHogar.crearRuta(desdeConfirmar = true)
                                        SeccionSolicitud.COMPROMISO -> Screen.Compromiso.crearRuta(desdeConfirmar = true)
                                        SeccionSolicitud.DOCUMENTOS -> Screen.Documentos.crearRuta(desdeConfirmar = true)
                                    }
                                navController.navigate(ruta)
                            } else {
                                val rutaDestino =
                                    when (seccion) {
                                        SeccionSolicitud.DATOS_GENERALES -> Screen.DatosGenerales.ruta
                                        SeccionSolicitud.TU_HOGAR -> Screen.TuHogar.ruta
                                        SeccionSolicitud.COMPROMISO -> Screen.Compromiso.ruta
                                        SeccionSolicitud.DOCUMENTOS -> Screen.Documentos.ruta
                                    }
                                navController.popBackStack(rutaDestino, inclusive = false)
                            }
                        },
                        onEnviarExitoso = { solicitudId ->
                            navController.navigate(Screen.SolicitudEnviada.crearRuta(solicitudId)) {
                                popUpTo(Screen.Catalogo.ruta) { inclusive = false }
                            }
                        },
                        onUnauthorized = {
                            navController.irAlLogin()
                        },
                        onNoEditable = {
                            navController.popBackStack(Screen.MisSolicitudes.ruta, inclusive = false)
                        },
                    )
                }
            }

            // Paso 7 - Enviado
            composable(
                route = Screen.SolicitudEnviada.ruta,
                arguments =
                    listOf(
                        navArgument("idSolicitud") { type = NavType.StringType },
                    ),
            ) { backStackEntry ->
                val solicitudId = backStackEntry.arguments?.getString("idSolicitud") ?: ""

                ConSesion(
                    estado = estadoSesion,
                    navController = navController,
                    sesionViewModel = sesionViewModel,
                    recordarDestino = { destinoTrasLogin = it },
                ) { _ ->
                    EnviadaRoute(
                        solicitudId = solicitudId,
                        onBack = { navController.irAlCatalogo(quitarActual = true) },
                        onVerSolicitudes = { navController.irAOpcionBarra(3) },
                        onNavSelect = navController::irAOpcionBarra,
                        onVerCatalogo = { navController.irAlCatalogo(quitarActual = true) },
                    )
                }
            }

            // SOLICITUDES - HU04: Mis solicitudes (solo lectura)
            composable(route = Screen.MisSolicitudes.ruta) {
                // Las solicitudes son del usuario con sesión; sin sesión se va al login.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { sesion ->
                    // <- antes era solo ") {"
                    MisSolicitudesRoute(
                        idUsuario = sesion.usuario.id,
                        onIrAConfirmar = { navController.navigate(Screen.Confirmar.ruta) },
                        onVerCatalogo = { navController.irAlCatalogo() },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // ========= Pantallas Donativos ========

            // DONATIVOS - HU43: inicio de la pestaña Donar (dinero, especie o mis donaciones)
            composable(route = Screen.Donar.ruta) {
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    DonarRoute(
                        onDonarDinero = { navController.navigate(Screen.DonarDinero.ruta) { launchSingleTop = true } },
                        onDonarEspecie = { navController.navigate(Screen.DonarEspecie.ruta) { launchSingleTop = true } },
                        onMisDonativos = { navController.navigate(Screen.MisDonativos.ruta) { launchSingleTop = true } },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // DONATIVOS - HU43: lo que necesita el refugio en especie y cómo entregarlo
            composable(route = Screen.DonarEspecie.ruta) {
                // El endpoint es solo para clientes con sesión
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    DonarEspecieRoute(
                        onBack = { navController.volverADonar() },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // DONATIVOS - HU46: registrar donativo económico
            composable(route = Screen.DonarDinero.ruta) {
                // Estos datos necesitan una sesión válida.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    // El backend saca el usuario del token, ya no se manda el id
                    DonarDineroRoute(
                        onBack = { navController.volverADonar() },
                        onNavSelect = navController::irAOpcionBarra,
                        onEnviado = { monto ->
                            navController.navigate(Screen.DonativoEnviado.crearRuta(monto)) {
                                // saca el formulario de la pila para que "atrás" no deje mandarlo dos veces
                                popUpTo(Screen.DonarDinero.ruta) { inclusive = true }
                            }
                        },
                    )
                }
            }

            composable(
                route = Screen.DonativoEnviado.ruta,
                arguments =
                    listOf(
                        navArgument("monto") { type = NavType.StringType },
                    ),
            ) { backStackEntry ->
                // Estos datos necesitan una sesión válida.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    val monto = backStackEntry.arguments?.getString("monto") ?: ""
                    DonativoEnviadoScreen(
                        monto = formatearMonto(monto),
                        onBackClick = {
                            navController.navigate(Screen.MisDonativos.ruta) {
                                popUpTo(Screen.DonativoEnviado.ruta) { inclusive = true }
                                launchSingleTop = true
                            }
                        },
                        // HU43: "Volver a donar" regresa al inicio de la pestaña Donar
                        onVolverDonarClick = { navController.volverADonar() },
                        onVerMisDonativosClick = { navController.navigate(Screen.MisDonativos.ruta) },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // DONATIVOS - HU49: mis donativos y pedir CFDI
            composable(route = Screen.MisDonativos.ruta) {
                // Los donativos son del usuario con sesión; sin sesión se va al login.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) {
                    MisDonativosRoute(
                        onBack = { navController.navigateUp() },
                        onNavSelect = navController::irAOpcionBarra,
                        onDatosFiscales = { navController.navigate(Screen.DatosFiscales.ruta) },
                    )
                }
            }

            // DONATIVOS - HU45: datos fiscales del donante
            composable(route = Screen.DatosFiscales.ruta) {
                // Estos datos necesitan una sesión válida.
                ConSesion(
                    estadoSesion,
                    navController,
                    sesionViewModel,
                    { destinoTrasLogin = it },
                ) { _ ->
                    // El backend saca el usuario del token, ya no se manda el id
                    DatosFiscalesRoute(
                        onBack = { navController.navigateUp() },
                        onNavSelect = navController::irAOpcionBarra,
                    )
                }
            }

            // NOTIFICACIONES - bloque 13: avisos del usuario (necesita sesión)
            composable(route = Screen.Notificaciones.ruta) {
                ConSesion(estadoSesion, navController, sesionViewModel, { destinoTrasLogin = it }) { _ ->
                    NotificacionesRoute(onBack = { navController.volver() })
                }
            }

            // ========= Pantallas Voluntariado ========

// Programas, Detalle y Confirmación comparten la misma instancia de ProgramasViewModel
            navigation(
                startDestination = Screen.Programas.ruta,
                route = Screen.GrafoVoluntariado.ruta,
            ) {
                composable(route = Screen.Programas.ruta) { entry ->
                    ConSesion(
                        estadoSesion,
                        navController,
                        sesionViewModel,
                        { destinoTrasLogin = it },
                    ) { _ ->
                        val grafo =
                            remember(entry) { navController.getBackStackEntry(Screen.GrafoVoluntariado.ruta) }
                        ProgramasScreen(
                            viewModel = hiltViewModel(grafo),
                            onBackClick = { navController.navigateUp() },
                            onNavSelect = navController::irAOpcionBarra,
                            onInscripcionExitosa = {
                                navController.navigate(Screen.ConfirmacionInscripcion.ruta) {
                                    launchSingleTop = true
                                }
                            },
                            onMisVoluntariados = {
                                navController.navigate(Screen.MisVoluntariados.ruta) {
                                    launchSingleTop = true
                                }
                            },
                            // HU36: al tocar una tarjeta abre su detalle
                            onVerDetalle = { idPrograma ->
                                navController.navigate(Screen.DetallePrograma.crearRuta(idPrograma))
                            },
                        )
                    }
                }

                composable(route = Screen.ConfirmacionInscripcion.ruta) { entry ->
                    ConSesion(
                        estadoSesion,
                        navController,
                        sesionViewModel,
                        { destinoTrasLogin = it },
                    ) { _ ->
                        val grafo =
                            remember(entry) { navController.getBackStackEntry(Screen.GrafoVoluntariado.ruta) }
                        ConfirmacionInscripcionRoute(
                            viewModel = hiltViewModel(grafo),
                            onBack = { navController.navigateUp() },
                            onExplorarProgramas = {
                                navController.popBackStack(Screen.Programas.ruta, inclusive = false)
                            },
                            onNavSelect = navController::irAOpcionBarra,
                            onVerMisVoluntariados = {
                                // HU40
                                navController.navigate(Screen.MisVoluntariados.ruta) {
                                    launchSingleTop = true
                                }
                            },
                            onVerDetalle = { idPrograma ->
                                navController.navigate(Screen.DetallePrograma.crearRuta(idPrograma))
                            },
                        )
                    }
                }

                composable(route = Screen.MisVoluntariados.ruta) {
                    ConSesion(
                        estadoSesion,
                        navController,
                        sesionViewModel,
                        { destinoTrasLogin = it },
                    ) { _ ->
                        MisProgramasScreen(
                            onBackClick = { navController.volver() },
                            onNavSelect = navController::irAOpcionBarra,
                            onVerDetalle = { idPrograma ->
                                navController.navigate(Screen.DetallePrograma.crearRuta(idPrograma))
                            },
                        )
                    }
                }

                // HU36: detalle del programa. Comparte ProgramasViewModel para inscribirse (HU33)
                composable(
                    route = Screen.DetallePrograma.ruta,
                    arguments =
                        listOf(
                            navArgument(DetalleProgramaViewModel.ARG_ID_PROGRAMA) { type = NavType.StringType },
                        ),
                ) { entry ->
                    ConSesion(
                        estadoSesion,
                        navController,
                        sesionViewModel,
                        { destinoTrasLogin = it },
                    ) { _ ->
                        val grafo =
                            remember(entry) { navController.getBackStackEntry(Screen.GrafoVoluntariado.ruta) }
                        DetalleProgramaScreen(
                            programasViewModel = hiltViewModel(grafo),
                            onBackClick = { navController.navigateUp() },
                            onNavSelect = navController::irAOpcionBarra,
                            onInscripcionExitosa = {
                                navController.navigate(Screen.ConfirmacionInscripcion.ruta) {
                                    popUpTo(Screen.DetallePrograma.ruta) { inclusive = true }
                                    launchSingleTop = true
                                }
                            },
                        )
                    }
                }

                // Plantilla para nueva pantalla
                // composable(
                //     route = Screen.EditarPerro.ruta,
                //     arguments =
                //         listOf(
                //             navArgument("dogId") { type = NavType.StringType },
                //             navArgument("categoria") { type = NavType.StringType },
                //         ),
                // ) { backStackEntry ->
                // val dogId = backStackEntry.arguments?.getString("dogId") ?: ""
                // val categoria = backStackEntry.arguments?.getString("categoria") ?: ""
                // editDogScreen(dogId = dogId, categoria = categoria) // <- Page/View Composable
                // }
            }
        }
    }
}
