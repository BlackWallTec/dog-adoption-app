package com.app.android

import com.app.android.presentation.view.viewsDonativos.errorDePeso
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PesoArchivoDonativoTest {
    private val mb = 1024L * 1024

    @Test
    fun pdfDeHastaDosMegasPasa() {
        assertNull(errorDePeso("application/pdf", 2 * mb))
    }

    @Test
    fun pdfDeMasDeDosMegasSeFrena() {
        assertEquals("El PDF pesa más de 2 MB.", errorDePeso("application/pdf", 2 * mb + 1))
    }

    @Test
    fun fotoDeCincoMegasPasaPorqueSeComprime() {
        assertNull(errorDePeso("image/jpeg", 5 * mb))
    }

    @Test
    fun fotoDeMasDeDiezMegasSeFrena() {
        assertEquals("La imagen pesa más de 10 MB.", errorDePeso("image/png", 10 * mb + 1))
    }
}
