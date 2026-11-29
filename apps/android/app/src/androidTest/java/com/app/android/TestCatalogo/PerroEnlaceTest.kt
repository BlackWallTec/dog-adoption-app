package com.app.android.catalogo

import com.app.android.BuildConfig
import com.app.android.presentation.navigation.PerrosEnlace
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class EnlacesPerroTest {
    private val base = BuildConfig.BASE_URL.trimEnd('/') + "/"
    private val id = "1392a1c8-5b2e-4c7a-9d3f-0a1b2c3d4e5f"

    @Test
    fun armaElEnlaceExacto() {
        assertEquals(
            BuildConfig.BASE_URL.trimEnd('/') + "/perro?id=$id",
            PerrosEnlace.https(base, id),
        )
    }

    @Test
    fun elPatronDeNavegacionCoincideConElEnlace() {
        assertEquals(
            PerrosEnlace.https(base, id),
            PerrosEnlace.patronHttps(base).replace("{dogId}", id),
        )
    }

    @Test
    fun noDuplicaLaDiagonalDelDominio() {
        assertEquals(PerrosEnlace.https(base, id), PerrosEnlace.https(base.trimEnd('/'), id))
    }

    @Test
    fun elEnlaceEmpiezaConHttps() {
        assertTrue(PerrosEnlace.https(base, id).startsWith("https://"))
    }

    @Test
    fun codificaIdsConCaracteresRaros() {
        val enlace = PerrosEnlace.https(base, "a b&c=d")
        assertEquals("${base}perro?id=a+b%26c%3Dd", enlace)
    }
}