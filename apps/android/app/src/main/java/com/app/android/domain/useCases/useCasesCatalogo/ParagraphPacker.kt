package com.app.android.domain.useCases.useCasesCatalogo

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.pow
import kotlin.math.roundToInt

class ParagraphPacker(
    private val minWords: Int = 50,
    private val maxWords: Int = 75,
    private val targetWords: Int = 62,
) {
    init {
        require(minWords in 1..maxWords) { "minWords debe estar entre 1 y maxWords" }
        require(targetWords in minWords..maxWords) { "targetWords debe estar entre minWords y maxWords" }
    }

    private data class Chunk(
        val text: String,
        val words: Int,
        val startsLine: Boolean,
        val startsWithLabel: Boolean,
    )

    fun pack(sentences: List<Sentence>): List<String> {
        if (sentences.isEmpty()) return emptyList()
        return groupOptimally(glueShortFragments(sentences).flatMap { toChunks(it) })
    }

    // ---------- Fragmentos cortos: "¿Dosis?", "¡Cuidado!" no se separan de su pareja ----------

    private fun glueShortFragments(sentences: List<Sentence>): List<Sentence> {
        val result = mutableListOf<Sentence>()
        var pending: Sentence? = null
        for (s in sentences) {
            val waiting = pending
            if (waiting != null) { // un fragmento corto espera a la oración siguiente
                result.add(Sentence("${waiting.text} ${s.text}", waiting.startsLine))
                pending = null
                continue
            }
            if (!isShort(s)) {
                result.add(s)
                continue
            }
            val last = result.lastOrNull()
            if (last != null && !s.startsLine && endsWithQuestion(last.text)) {
                // respuesta corta ("¡Muchísimo!") -> se pega a su pregunta
                result[result.lastIndex] = Sentence("${last.text} ${s.text}", last.startsLine)
            } else {
                pending = s
            }
        }
        val dangling = pending
        if (dangling != null) {
            val last = result.lastOrNull()
            if (last != null) {
                result[result.lastIndex] = Sentence("${last.text} ${dangling.text}", last.startsLine)
            } else {
                result.add(dangling)
            }
        }
        return result
    }

    private fun isShort(s: Sentence): Boolean =
        s.text
            .trim()
            .split(whitespaceRegex)
            .size <= SHORT_FRAGMENT_WORDS

    private fun endsWithQuestion(text: String): Boolean = text.trimEnd { it in "\"”») " }.endsWith("?")

    // ---------- Oraciones más largas que maxWords ----------

    private fun toChunks(sentence: Sentence): List<Chunk> {
        val tokens = sentence.text.trim().split(whitespaceRegex)
        val label = labelRegex.containsMatchIn(sentence.text)
        if (tokens.size <= maxWords) return listOf(Chunk(sentence.text, tokens.size, sentence.startsLine, label))

        val parts = ceil(tokens.size / maxWords.toDouble()).toInt()
        val depth = bracketDepths(tokens)
        val bounds = mutableListOf(0)
        for (k in 1 until parts) bounds.add(chooseCut(tokens, depth, parts, k, bounds.last()))
        bounds.add(tokens.size)

        return bounds.zipWithNext().mapIndexed { index, (from, to) ->
            Chunk(
                text = tokens.subList(from, to).joinToString(" "),
                words = to - from,
                startsLine = sentence.startsLine && index == 0,
                startsWithLabel = label && index == 0,
            )
        }
    }

    private fun chooseCut(
        tokens: List<String>,
        depth: IntArray,
        parts: Int,
        k: Int,
        prev: Int,
    ): Int {
        val n = tokens.size
        val ideal = (k * n.toDouble() / parts).roundToInt()
        val lo = maxOf(prev + 1, n - maxWords * (parts - k))
        val hi = minOf(prev + maxWords, n - (parts - k))
        val radius = maxOf(3, n / parts / 3)

        var bestCut = ideal.coerceIn(lo, hi)
        var bestScore = Double.NEGATIVE_INFINITY
        for (c in maxOf(lo, ideal - radius)..minOf(hi, ideal + radius)) {
            val score = breakScore(tokens, depth, c) - abs(c - ideal) * 0.15
            if (score > bestScore) {
                bestScore = score
                bestCut = c
            }
        }
        return bestCut
    }

    private fun breakScore(
        tokens: List<String>,
        depth: IntArray,
        c: Int,
    ): Double {
        if (depth[c - 1] > 0) return -5.0 // dentro de paréntesis o comillas
        val last = tokens[c - 1]
        val next = tokens[c].stripAccents().lowercase().trim { !it.isLetter() }
        return when {
            last.endsWith(";") || last.endsWith(":") -> 3.0

            last.endsWith(",") -> 2.0

            last.endsWith("...") || last.endsWith("…") -> 1.5

            last.endsWith(".") -> -4.0

            // dentro de una oración, un punto es una abreviatura
            next in clauseStarters -> 1.0

            else -> 0.0
        }
    }

    private fun bracketDepths(tokens: List<String>): IntArray {
        val result = IntArray(tokens.size)
        var depth = 0
        var inQuote = false
        tokens.forEachIndexed { i, token ->
            for (ch in token) {
                when (ch) {
                    '(', '[', '«', '“' -> depth++
                    ')', ']', '»', '”' -> depth = (depth - 1).coerceAtLeast(0)
                    '"' -> inQuote = !inQuote
                }
            }
            result[i] = depth + if (inQuote) 1 else 0
        }
        return result
    }

    // ---------- Agrupación óptima (programación dinámica) ----------

    private fun groupOptimally(chunks: List<Chunk>): List<String> {
        val n = chunks.size
        val best = DoubleArray(n + 1) { Double.POSITIVE_INFINITY }
        val from = IntArray(n + 1)
        best[0] = 0.0

        for (i in 1..n) {
            var words = 0
            var crossedLineBreaks = 0
            var interiorLabels = 0
            for (j in i - 1 downTo 0) {
                words += chunks[j].words
                if (j < i - 1) {
                    if (chunks[j + 1].startsLine) crossedLineBreaks++
                    if (chunks[j + 1].startsWithLabel) interiorLabels++
                }
                if (words > maxWords && j < i - 1) break
                val total = best[j] + paragraphCost(words, isLast = i == n, crossedLineBreaks, interiorLabels)
                if (total < best[i]) {
                    best[i] = total
                    from[i] = j
                }
            }
        }

        val ranges = mutableListOf<Pair<Int, Int>>()
        var end = n
        while (end > 0) {
            val start = from[end]
            ranges.add(start to end)
            end = start
        }
        return ranges.reversed().map { (start, stop) ->
            chunks.subList(start, stop).joinToString(" ") { it.text }
        }
    }

    private fun paragraphCost(
        words: Int,
        isLast: Boolean,
        crossedLineBreaks: Int,
        interiorLabels: Int,
    ): Double {
        val span = (maxWords - minWords).coerceAtLeast(1).toDouble()
        val lengthCost =
            when {
                words > maxWords -> {
                    100.0 + (words - maxWords)
                }

                words >= minWords -> {
                    ((words - targetWords) / span).pow(2)
                }

                else -> {
                    val shortage = (minWords - words) / minWords.toDouble()
                    (1.0 + 3.0 * shortage) * (if (isLast) 0.3 else 1.0)
                }
            }
        return lengthCost + LINE_BREAK_PENALTY * crossedLineBreaks + LABEL_PENALTY * interiorLabels
    }

    private companion object {
        const val LINE_BREAK_PENALTY = 0.08
        const val LABEL_PENALTY = 0.15 // no enterrar una etiqueta ("Dieta:") a media de un párrafo
        const val SHORT_FRAGMENT_WORDS = 3

        // "Dieta:", "Medicación:", "Miedo / Fobia:" al inicio de una oración
        val labelRegex = Regex("""^\p{L}+(?:\s*/\s*\p{L}+)?\s*:""")
        val whitespaceRegex = Regex("""\s+""")
        val clauseStarters =
            setOf(
                "pero",
                "aunque",
                "mientras",
                "pues",
                "porque",
                "sino",
                "ademas",
                "tambien",
                "luego",
                "despues",
                "cuando",
                "donde",
                "entonces",
                "incluso",
            )
    }
}
