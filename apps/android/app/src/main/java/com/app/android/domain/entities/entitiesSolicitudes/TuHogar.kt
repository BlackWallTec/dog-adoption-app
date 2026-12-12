package com.app.android.domain.entities.entitiesSolicitudes

data class TuHogar(
    // Paso 3 del Formulario | "Tu hogar"
    val hadPet: Boolean? = null, // Pregunta: ¿Has tenido mascotas antes?
    val otherPets: Boolean? = null, // Opción: ¿Tienes otros animales en casa?
    val whyAdopt: String = "", // Pregunta: ¿Por qué deseas adoptar?
    val whereLive: String = "", // Pregunta: ¿Donde vivirá y dormirá el perrito?
    val peopleInHouse: Int = 1, // Cantidad de personas en el hogar
    val allAgree: Boolean? = null, // Pregunta: ¿Todos están de acuerdo?
    val houseType: HouseType = HouseType.CASA, // Opción (Casa, Departamento, Otro): Casa o Departamento
    val hasGarden: String = "", // Pregunta: ¿Tienes jardin o patio?
    val petAccept: Boolean? = null, // Opción (Si, No): Si rentas, ¿tu casero acepta mascotas?
    val aboutPets: String = "", // Pregunta: Cuéntanos sobre tus mascotas
)

// "¿Todos están de acuerdo?" cuando vive una sola persona (peopleInHouse cuenta a quien solicita): no hay a quién
// preguntarle, así que se marca Sí por defecto. Solo rellena la respuesta si está vacía (al abrir el paso).
fun TuHogar.conAcuerdoPorDefecto(): TuHogar =
    if (peopleInHouse == 1 && allAgree == null) copy(allAgree = true) else this

// Cambia cuántas personas viven en el hogar y ajusta "¿Todos están de acuerdo?":
//  - queda 1 persona -> Sí (vive solo);
//  - deja de vivir solo y la respuesta era Sí (la de por defecto) -> se borra para que la conteste de verdad.
fun TuHogar.conPersonas(personas: Int): TuHogar =
    when {
        personas == 1 -> copy(peopleInHouse = personas, allAgree = true)
        peopleInHouse == 1 && allAgree == true -> copy(peopleInHouse = personas, allAgree = null)
        else -> copy(peopleInHouse = personas)
    }

enum class HouseType {
    CASA,
    DEPARTAMENTO,
    OTRO,
}
