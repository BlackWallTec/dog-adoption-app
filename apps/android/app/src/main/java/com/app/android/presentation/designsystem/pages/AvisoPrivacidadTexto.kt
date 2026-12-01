package com.app.android.presentation.designsystem.pages

/**
 * Texto del aviso de privacidad de Qariño Animal.
 * Llena los datos marcados con TODO antes de publicar y pide revisión legal.
 * Si el texto cambia de fondo, sube VERSION aquí y AVISO_VERSION_VIGENTE en el API
 * (consentimiento.model.js): así se vuelve a pedir la aceptación.
 */
object AvisoPrivacidadTexto {
    const val VERSION = "2026-12"

    // TODO: completa estos datos con los de la organización responsable.
    private const val RESPONSABLE = "Qariño Animal A.C."
    private const val DOMICILIO =
        "San Pedro Zacatenco, Paseo Centenario del Ejército Mexicano, B/L-18"
    private const val CORREO = "qarinoanimalqro@gmail.com"
    private const val FECHA = "1 de diciembre de 2026"

    class Seccion(
        val titulo: String,
        val parrafos: List<String>,
    )

    // Se muestra en el registro, con un enlace al aviso integral.
    const val SIMPLIFICADO =
        "$RESPONSABLE (\"Qariño Animal\"), con domicilio en $DOMICILIO, es responsable de tus datos. " +
                "Para tu cuenta recabamos nombre, apellidos, fecha de nacimiento, correo, teléfono, domicilio y " +
                "contraseña. Según los trámites que hagas, también tratamos datos de tu solicitud de adopción, " +
                "INE, comprobante de domicilio, donativos, datos fiscales, voluntariado, notificaciones y datos " +
                "técnicos. No solicitamos intencionalmente datos sensibles.\n\n" +
                "Los usamos para administrar tu cuenta, gestionar y dar seguimiento a adopciones, donativos, " +
                "facturas y voluntariado, avisarte sobre tus trámites, proteger el servicio y cumplir la ley. " +
                "Con tu consentimiento, también para enviarte difusión y agradecimientos; puedes negarte sin " +
                "afectar tus trámites.\n\n" +
                "Para limitar el uso de tus datos, negarte a esas finalidades o ejercer tus derechos ARCO, " +
                "escribe a $CORREO. Consulta el aviso integral con el enlace de abajo."

    const val ENCABEZADO = "Última actualización: $FECHA"

    val INTEGRAL: List<Seccion> =
        listOf(
            Seccion(
                "1. Responsable",
                listOf(
                    "$RESPONSABLE (en adelante, \"Qariño Animal\"), con domicilio en $DOMICILIO, es " +
                            "responsable del tratamiento de los datos personales que se recaban mediante la " +
                            "aplicación móvil y el sitio web de Qariño Animal.",
                    "Contacto de privacidad: Roselin Vazquez Morales, $CORREO.",
                ),
            ),
            Seccion(
                "2. Datos personales que tratamos",
                listOf(
                    "Los datos dependen de las funciones que uses:",
                    "• Cuenta: nombre, apellidos, fecha de nacimiento, correo electrónico, teléfono, " +
                            "contraseña (se guarda como hash), rol, fecha de registro y aceptación de este aviso.",
                    "• Domicilio: calle, número exterior e interior, código postal, colonia, municipio y estado.",
                    "• Solicitud de adopción: ocupación, motivo para adoptar, tipo de vivienda, lugar donde " +
                            "vivirá el animal, integrantes del hogar y su acuerdo, jardín o patio, autorización " +
                            "del arrendador, otras mascotas y experiencia previa, cuidados, opinión sobre la " +
                            "esterilización, datos sobre veterinario, tiempo que el animal estaría solo, rutina " +
                            "diaria y manejo de comportamiento.",
                    "• Documentos: identificación oficial (INE) y comprobante de domicilio, incluida la " +
                            "información visible en ellos, así como el resultado y los comentarios de su revisión.",
                    "• Seguimiento de la adopción: comentarios sobre la solicitud, periodo de prueba, " +
                            "observaciones y seguimiento.",
                    "• Donativos (datos financieros o patrimoniales): tipo, monto, descripción y comprobante.",
                    "• Facturación (CFDI): RFC, razón social, régimen fiscal, código postal, correo de " +
                            "facturación, constancia de situación fiscal y los datos y archivos de la factura.",
                    "• Voluntariado: inscripciones a programas y asistencia.",
                    "• Notificaciones y datos técnicos: mensajes que recibes y su estado de lectura, " +
                            "identificador del dispositivo para notificaciones push, dirección IP o identificador " +
                            "de usuario para limitar abusos del servicio e información de sesión.",
                    "Qariño Animal no solicita intencionalmente datos personales sensibles. Evita incluirlos " +
                            "en los campos de texto libre.",
                ),
            ),
            Seccion(
                "3. Finalidades",
                listOf(
                    "Finalidades necesarias:",
                    "1. Crear y administrar tu cuenta y verificar tu identidad y mayoría de edad.",
                    "2. Recibir, evaluar y resolver solicitudes de adopción.",
                    "3. Revisar tus documentos.",
                    "4. Dar seguimiento al periodo de prueba y a la adopción.",
                    "5. Registrar donativos y, cuando lo pidas, emitir y enviarte tu CFDI.",
                    "6. Gestionar tu participación en programas de voluntariado.",
                    "7. Contactarte y enviarte avisos sobre tus trámites.",
                    "8. Proteger la seguridad del servicio y prevenir abusos.",
                    "9. Cumplir obligaciones legales, incluidas las fiscales.",
                    "Finalidades secundarias (requieren tu consentimiento y no son necesarias para el servicio):",
                    "• Enviarte mensajes de difusión sobre actividades y campañas.",
                    "• Enviarte mensajes de agradecimiento no relacionados con un trámite en curso.",
                    "Puedes negarte a las finalidades secundarias, en cualquier momento, escribiendo a " +
                            "$CORREO. Tu negativa no afecta tus trámites.",
                ),
            ),
            Seccion(
                "4. Consentimiento",
                listOf(
                    "Antes de registrar un donativo o pedir una factura se te solicitará aceptar de forma " +
                            "expresa el tratamiento de tus datos financieros o patrimoniales.",
                    "Puedes revocar tu consentimiento en cualquier momento, sin efectos retroactivos, " +
                            "mediante el procedimiento de la sección 7. La revocación puede impedir continuar " +
                            "un trámite que dependa de esos datos.",
                ),
            ),
            Seccion(
                "5. Quién tiene acceso y con quién se comparten",
                listOf(
                    "El personal autorizado de Qariño Animal consulta la información necesaria para atenderte.",
                    "Usamos proveedores que tratan datos para operar el servicio: Supabase (base de datos y " +
                            "almacenamiento de archivos), Vercel (alojamiento), Google Firebase Cloud Messaging " +
                            "(notificaciones push), Upstash (limitación de solicitudes) y un proveedor de envío " +
                            "de correo. Algunos pueden tratar datos fuera de México.",
                    "Solo se harán transferencias a terceros con tu consentimiento o en los casos que la ley " +
                            "permite sin él, como un mandato legal. Cuando emitas un CFDI, los datos fiscales " +
                            "necesarios se tratarán para cumplir las obligaciones fiscales ante las autoridades " +
                            "competentes. No vendemos tus datos personales.",
                ),
            ),
            Seccion(
                "6. Cómo limitar el uso o la divulgación de tus datos",
                listOf(
                    "• Escribe a $CORREO indicando qué uso o comunicación quieres limitar.",
                    "• Desactiva las notificaciones push desde los ajustes de tu dispositivo. Esto no borra " +
                            "los datos ya guardados.",
                ),
            ),
            Seccion(
                "7. Derechos ARCO y revocación",
                listOf(
                    "Puedes solicitar el acceso, rectificación, cancelación u oposición al tratamiento de " +
                            "tus datos. Envía tu solicitud a $CORREO con:",
                    "1. Tu nombre y un medio para recibir la respuesta.",
                    "2. Un documento que acredite tu identidad y, en su caso, la de tu representante y su facultad.",
                    "3. El derecho que quieres ejercer o lo que solicitas.",
                    "4. Una descripción clara de los datos (no es necesaria para solicitudes de acceso).",
                    "5. Cualquier información que ayude a localizarlos. En rectificaciones, indica el cambio " +
                            "y acompaña el sustento.",
                    "Responderemos en un máximo de 20 días hábiles, ampliables una vez por un periodo igual " +
                            "cuando se justifique. Si la solicitud procede, la haremos efectiva dentro de los 15 " +
                            "días hábiles siguientes a la respuesta. El trámite es gratuito, salvo costos de " +
                            "reproducción o envío y los que la ley permite para solicitudes repetidas dentro de " +
                            "12 meses.",
                    "Si no recibes respuesta o no estás de acuerdo con ella, puedes acudir a la Secretaría " +
                            "Anticorrupción y Buen Gobierno dentro de los 15 días hábiles siguientes a la " +
                            "respuesta o al vencimiento del plazo para darla.",
                ),
            ),
            Seccion(
                "8. Eliminación de la cuenta y conservación",
                listOf(
                    "Las cuentas de cliente pueden solicitar su eliminación desde la función \"Eliminar " +
                            "cuenta\" o escribiendo a $CORREO. Si existen solicitudes de CFDI, la cuenta no se " +
                            "elimina automáticamente, porque se conserva el historial fiscal. Los datos se " +
                            "conservan solo durante el tiempo necesario para las finalidades descritas y las " +
                            "obligaciones legales aplicables.",
                ),
            ),
            Seccion(
                "9. Cambios a este aviso",
                listOf(
                    "Publicaremos cualquier cambio en la aplicación y en el sitio web, con su fecha de " +
                            "actualización. Si el cambio requiere un nuevo consentimiento, te lo pediremos antes " +
                            "de aplicarlo.",
                ),
            ),
        )
}
