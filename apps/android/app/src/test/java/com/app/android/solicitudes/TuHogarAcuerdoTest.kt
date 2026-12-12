package com.app.android.solicitudes

import com.app.android.domain.entities.entitiesSolicitudes.TuHogar
import com.app.android.domain.entities.entitiesSolicitudes.conAcuerdoPorDefecto
import com.app.android.domain.entities.entitiesSolicitudes.conPersonas
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

// "¿Todos están de acuerdo?" según cuántas personas viven en el hogar (peopleInHouse cuenta a quien solicita).
class TuHogarAcuerdoTest {
    @Test
    fun `al abrir - vive solo y sin respuesta queda en Si`() {
        assertEquals(true, TuHogar(peopleInHouse = 1, allAgree = null).conAcuerdoPorDefecto().allAgree)
    }

    @Test
    fun `al abrir - con mas personas no se responde por el usuario`() {
        assertNull(TuHogar(peopleInHouse = 3, allAgree = null).conAcuerdoPorDefecto().allAgree)
    }

    @Test
    fun `al abrir - no pisa una respuesta ya guardada`() {
        assertEquals(false, TuHogar(peopleInHouse = 1, allAgree = false).conAcuerdoPorDefecto().allAgree)
    }

    @Test
    fun `dejar de vivir solo borra el Si por defecto para que lo conteste`() {
        val r = TuHogar(peopleInHouse = 1, allAgree = true).conPersonas(2)
        assertEquals(2, r.peopleInHouse)
        assertNull(r.allAgree)
    }

    @Test
    fun `subir de 2 a 3 conserva la respuesta`() {
        assertEquals(false, TuHogar(peopleInHouse = 2, allAgree = false).conPersonas(3).allAgree)
    }

    @Test
    fun `volver a 1 persona deja Si aunque antes fuera No`() {
        val r = TuHogar(peopleInHouse = 2, allAgree = false).conPersonas(1)
        assertEquals(1, r.peopleInHouse)
        assertEquals(true, r.allAgree)
    }
}
