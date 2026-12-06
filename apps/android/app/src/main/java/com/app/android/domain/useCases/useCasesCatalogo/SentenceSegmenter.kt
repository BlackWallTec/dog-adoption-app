package com.app.android.domain.useCases.useCasesCatalogo

import java.text.Normalizer

/** Oración del texto original. [startsLine] = true si abre una línea nueva del texto del backend. */
data class Sentence(
    val text: String,
    val startsLine: Boolean,
)

private val combiningMarksRegex = Regex("""\p{Mn}+""")

internal fun String.stripAccents(): String = Normalizer.normalize(this, Normalizer.Form.NFD).replace(combiningMarksRegex, "")

class SentenceSegmenter {
    fun segment(text: String): List<Sentence> =
        text
            .lines()
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .flatMap { line ->
                splitLine(line).mapIndexed { index, sentence -> Sentence(sentence, startsLine = index == 0) }
            }

    private fun splitLine(line: String): List<String> {
        val sentences = mutableListOf<String>()
        var start = 0
        for (match in sentenceEndRegex.findAll(line)) {
            if (!isRealBoundary(line, match)) continue
            val end = match.range.last + 1
            sentences.add(line.substring(start, end).trim())
            start = end
        }
        val tail = line.substring(start).trim()
        if (tail.isNotEmpty()) sentences.add(tail)
        return attachSymbolOnlyFragments(sentences)
    }

    /** Un fragmento sin letras ni dígitos (ej. "...") se pega al vecino: nunca se descarta. */
    private fun attachSymbolOnlyFragments(sentences: List<String>): List<String> {
        val merged = mutableListOf<String>()
        var carry = ""
        for (s in sentences) {
            if (s.none { it.isLetterOrDigit() }) {
                if (merged.isEmpty()) {
                    carry = "$carry $s".trim()
                } else {
                    merged[merged.lastIndex] = "${merged.last()} $s"
                }
            } else {
                merged.add(if (carry.isEmpty()) s else "$carry $s")
                carry = ""
            }
        }
        if (carry.isNotEmpty()) merged.add(carry)
        return merged
    }

    private fun isRealBoundary(
        line: String,
        match: MatchResult,
    ): Boolean {
        val terminator = match.groupValues[1]
        val next = line.getOrNull(match.range.last + 1) ?: return true

        // "!", "?", "..." o "…": solo continúan si lo siguiente es minúscula
        if (terminator.length > 1 || terminator[0] != '.') return !next.isLowerCase()

        // Punto simple: tras un punto real va mayúscula (o ¿ ¡ "). Minúscula => no corta.
        if (next.isLowerCase()) return false

        val rawToken =
            line
                .substring(0, match.range.first)
                .takeLastWhile { !it.isWhitespace() }
                .trim { !it.isLetterOrDigit() }
        if (rawToken.isEmpty()) return true

        val token = rawToken.stripAccents().lowercase()
        return when {
            token in alwaysContinue -> false

            rawToken.length == 1 && rawToken[0].isUpperCase() -> false

            // inicial: "J. López"
            next.isDigit() && token in beforeNumber -> false

            // "aprox. 650", "máx. 3.5"
            else -> true
        }
    }

    private companion object {
        // Terminador + cierres opcionales (comillas, paréntesis) + espacio
        val sentenceEndRegex = Regex("""([.!?…]+)["”»)']*\s+""")

        // Abreviaturas que nunca cierran oración (sin acentos)
        val alwaysContinue =
            setOf(
                "dr",
                "dra",
                "sr",
                "sra",
                "srta",
                "lic",
                "ing",
                "arq",
                "prof",
                "mvz",
                "m.v.z",
                "mtro",
                "mtra",
                "num",
                "tel",
                "av",
                "blvd",
                "col",
                "cd",
                "esq",
                "art",
                "pag",
                "sec",
                "cap",
                "inc",
                "mod",
                "fig",
                "vol",
                "ref",
                "ced",
                "hosp",
                "vet",
                "int",
                "depto",
                "nte",
                "dir",
                "vs",
            )

        // No cierran oración cuando lo siguiente es un número
        val beforeNumber = setOf("aprox", "max", "min", "hr", "hrs", "ej")
    }
}
