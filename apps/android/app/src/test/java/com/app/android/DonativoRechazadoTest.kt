package com.app.android

import com.app.android.data.dtos.dtosDonativos.DonativoDto
import com.app.android.data.dtos.dtosDonativos.toDomain
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// HU48: la app recibe el estado "Rechazado" y el motivo que escribió el admin
class DonativoRechazadoTest {
    private fun dto(
        estado: String,
        comentario: String?,
    ) = DonativoDto(
        idDonativo = "don-1",
        monto = 300.0,
        fecha = "2026-11-30T10:00:00",
        estado = estado,
        cfdiSolicitado = false,
        comentarioAdmin = comentario,
    )

    @Test
    fun rechazado_trae_su_motivo() {
        val donativo = dto("Rechazado", "  No encontramos la transferencia.  ").toDomain()

        assertTrue(donativo.rechazado)
        assertEquals("No encontramos la transferencia.", donativo.comentarioAdmin)
        assertFalse(donativo.puedePedirCfdi)
    }

    @Test
    fun comentario_vacio_queda_como_sin_motivo() {
        assertNull(dto("Rechazado", "   ").toDomain().comentarioAdmin)
        assertNull(dto("Rechazado", null).toDomain().comentarioAdmin)
    }

    @Test
    fun validado_y_pendiente_no_son_rechazados() {
        assertFalse(dto("Validado", null).toDomain().rechazado)
        assertFalse(dto("Pendiente de validación", null).toDomain().rechazado)
    }
}
