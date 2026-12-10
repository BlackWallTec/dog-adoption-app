package com.app.android.presentation.navigation

// Equivalente a un singletone de preloads en Godot.
// En otras palabras: Script estatico con las rutas de las pantallas.
// Para no equivocarte al escribirlas.
sealed class Screen(
    val ruta: String,
) {
    object Catalogo : Screen("catalogo_screen")

    // Pantallas de perfiles
    object Login : Screen("login_screen")

    object Registro : Screen("registro_screen")

    object Cuenta : Screen("cuenta_screen")

    object Correo : Screen("correo_screen?recuperar={recuperar}&correo={correo}") {
        fun crearRuta(
            correo: String,
            recuperar: Boolean,
        ) = "correo_screen?recuperar=$recuperar&correo=${android.net.Uri.encode(correo)}"
    }

    object Configuracion : Screen("configuracion_screen")

    object DetallePerro : Screen("detalle_perro_screen/{dogId}") {
        // Esta función ayuda a construir la ruta cuando quieres pasarle un ID
        fun crearRuta(dogId: String) = "detalle_perro_screen/$dogId"
    }

    // Donativos - HU43: inicio de la pestaña Donar y donar en especie
    object Donar : Screen("donar_screen")

    object DonarEspecie : Screen("donar_especie_screen")

    // Donativos - HU46
    object DonarDinero : Screen("donar_dinero_screen")

    object DonativoEnviado : Screen("donativo_enviado_screen/{monto}") {
        fun crearRuta(monto: String) = "donativo_enviado_screen/$monto"
    }

    // Donativos - HU45
    object DatosFiscales : Screen("datos_fiscales_screen")

    // Donativos - HU49
    object MisDonativos : Screen("mis_donativos_screen")

    // catálogo de programas de voluntariado
    object Programas : Screen("programas_screen")

    // confirmación de inscripción (lee el programa del ViewModel compartido, sin argumentos)
    object ConfirmacionInscripcion : Screen("voluntariado_confirmacion")

    // "Mis Voluntariados" (programas vigentes en los que el usuario está inscrito)
    object MisVoluntariados : Screen("mis_voluntariados_screen")

    // HU36: detalle de un programa (dentro del grafo de voluntariado)
    object DetallePrograma : Screen("voluntariado_detalle/{idPrograma}") {
        fun crearRuta(idPrograma: String) = "voluntariado_detalle/$idPrograma"
    }

    // Grafo que agrupa Programas y Confirmación para que compartan ProgramasViewModel
    object GrafoVoluntariado : Screen("voluntariado_graph")

    // ===== Solicitudes de adopción =====

    // HU04 · Mis solicitudes (entra por la barra de abajo, no lleva parámetros)
    object MisSolicitudes : Screen("mis_solicitudes_screen")

    // llega desde el detalle del perro (Catálogo) con el id del perro
    object Requisitos : Screen("solicitud_requisitos/{idPerro}") {
        fun crearRuta(idPerro: String) = "solicitud_requisitos/$idPerro"
    }

    // Paso 2 · Datos generales (todo sale del borrador, no lleva parámetros)
    object DatosGenerales : Screen("solicitud_datos_generales?desdeConfirmar={desdeConfirmar}") {
        fun crearRuta(desdeConfirmar: Boolean = false) = "solicitud_datos_generales?desdeConfirmar=$desdeConfirmar"
    }

    // Paso 3 · Tu hogar
    object TuHogar : Screen("solicitud_tu_hogar?desdeConfirmar={desdeConfirmar}") {
        fun crearRuta(desdeConfirmar: Boolean = false) = "solicitud_tu_hogar?desdeConfirmar=$desdeConfirmar"
    }

    // Paso 4 · Compromiso (todo sale del borrador, no lleva parámetros)
    // object Compromiso : Screen("solicitud_compromiso")

    object Compromiso : Screen("solicitud_compromiso?desdeConfirmar={desdeConfirmar}") {
        fun crearRuta(desdeConfirmar: Boolean = false) = "solicitud_compromiso?desdeConfirmar=$desdeConfirmar"
    }

    // Paso 5 · Documentos
    object Documentos : Screen("solicitud_documentos?desdeConfirmar={desdeConfirmar}") {
        fun crearRuta(desdeConfirmar: Boolean = false) = "solicitud_documentos?desdeConfirmar=$desdeConfirmar"
    }

    // Paso 6 · Confirmar (aquí está el único botón que escribe en la BD: Enviar solicitud)
    object Confirmar : Screen("solicitud_confirmar")

    // Después de enviar con éxito
    object SolicitudEnviada : Screen("solicitud_enviada/{idSolicitud}") {
        fun crearRuta(idSolicitud: String) = "solicitud_enviada/$idSolicitud"
    }
    // Avisos del usuario (bloque 13)
    object Notificaciones : Screen("notificaciones")
    // Patrón para nueva pantalla
    // Object nombrePantalla: Screen("ruta_pantalla"){
    // fun crearRuta(dogId: String, categoria: String) = "editar_perro_screen/$dogId/$categoria"
    // }
}
