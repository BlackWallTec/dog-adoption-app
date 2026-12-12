package com.app.android

import com.app.android.data.dtos.dtosDonativos.ContactoEntregaDto
import com.app.android.data.dtos.dtosDonativos.EspecieDataDto
import com.app.android.data.dtos.dtosDonativos.NecesidadEspecieDto
import com.app.android.data.dtos.dtosDonativos.toDomain
import com.app.android.domain.entities.entitiesDonativos.ContactoEntrega
import com.app.android.domain.entities.entitiesDonativos.ListaEspecie
import com.app.android.domain.entities.entitiesDonativos.NecesidadEspecie
import com.app.android.domain.entities.entitiesDonativos.formatearTelefono
import com.app.android.domain.entities.entitiesDonativos.linkWhatsApp
import com.app.android.domain.repoInterface.repoIntDonativos.NecesidadesEspecieRepositoryInt
import com.app.android.domain.useCases.useCasesDonativos.ObtenerNecesidadesEspecieUseCase
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

// Repo falso: regresa lo que se le pone o truena como si no hubiera red
private class NecesidadesEspecieRepoFake : NecesidadesEspecieRepositoryInt {
    var lista = ListaEspecie(necesidades = emptyList(), contacto = ContactoEntrega())
    var falla = false

    override suspend fun getNecesidadesEspecie(): ListaEspecie {
        if (falla) throw Exception("sin red")
        return lista
    }
}

// HU43: lista de necesidades en especie
class ObtenerNecesidadesEspecieUseCaseTest {
    private val repo = NecesidadesEspecieRepoFake()
    private val obtener = ObtenerNecesidadesEspecieUseCase(repo)

    @Test
    fun regresa_lo_que_da_el_repo() {
        repo.lista =
            ListaEspecie(
                necesidades = listOf(NecesidadEspecie(id = "1", nombre = "Croquetas", categoria = "Alimento")),
                contacto = ContactoEntrega(telefono = "8112345678"),
            )
        val resultado = runBlocking { obtener() }
        assertSame(repo.lista, resultado)
    }

    @Test
    fun si_el_repo_falla_el_error_sube() {
        repo.falla = true
        assertThrows(Exception::class.java) { runBlocking { obtener() } }
    }
}

// HU43: lo que llega del backend se pasa a entidades sin tronar con nulls
class NecesidadesEspecieDtoTest {
    @Test
    fun mapea_una_necesidad_completa() {
        val necesidad =
            NecesidadEspecieDto(idNecesidad = "abc", nombre = " Croquetas ", descripcion = "Costal de 20 kg", categoria = "Alimento")
                .toDomain()
        assertEquals(NecesidadEspecie(id = "abc", nombre = "Croquetas", descripcion = "Costal de 20 kg", categoria = "Alimento"), necesidad)
    }

    @Test
    fun descripcion_vacia_o_null_queda_en_null_y_sin_categoria_es_otro() {
        val vacia = NecesidadEspecieDto(idNecesidad = "1", nombre = "Cloro", descripcion = "  ", categoria = null).toDomain()
        assertNull(vacia.descripcion)
        assertEquals("Otro", vacia.categoria)
        val nula = NecesidadEspecieDto(idNecesidad = null, nombre = null, descripcion = null, categoria = "Limpieza").toDomain()
        assertNull(nula.descripcion)
        assertEquals("", nula.id)
        assertEquals("", nula.nombre)
    }

    @Test
    fun sin_data_queda_lista_vacia_y_contacto_sin_datos() {
        val lista = (null as EspecieDataDto?).toDomain()
        assertTrue(lista.necesidades.isEmpty())
        assertTrue(lista.contacto.sinDatos)
    }

    @Test
    fun contacto_null_o_con_vacios_queda_en_null() {
        val sinContacto = EspecieDataDto(necesidades = null, contacto = null).toDomain()
        assertTrue(sinContacto.contacto.sinDatos)
        val conVacios = ContactoEntregaDto(telefono = "", whatsapp = "8112345678", direccion = null).toDomain()
        assertNull(conVacios.telefono)
        assertEquals("8112345678", conVacios.whatsapp)
        assertNull(conVacios.direccion)
    }
}

// HU43: link de WhatsApp y teléfono para mostrar
class ContactoEntregaTest {
    @Test
    fun diez_digitos_se_le_pone_52() {
        assertEquals("https://wa.me/528112345678", linkWhatsApp("8112345678"))
    }

    @Test
    fun con_mas_se_quita_el_mas() {
        assertEquals("https://wa.me/528112345678", linkWhatsApp("+528112345678"))
    }

    @Test
    fun null_o_vacio_no_hay_link() {
        assertNull(linkWhatsApp(null))
        assertNull(linkWhatsApp(""))
    }

    @Test
    fun formatea_diez_digitos() {
        assertEquals("81 1234 5678", formatearTelefono("8112345678"))
    }

    @Test
    fun formatea_con_lada_de_mexico() {
        assertEquals("+52 81 1234 5678", formatearTelefono("+528112345678"))
    }

    @Test
    fun otro_largo_se_deja_como_viene() {
        assertEquals("+1234567890123", formatearTelefono("+1234567890123"))
    }
}
