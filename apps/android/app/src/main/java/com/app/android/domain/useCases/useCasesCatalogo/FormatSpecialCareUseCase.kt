package com.app.android.domain.useCases.useCasesCatalogo

import com.app.android.domain.entities.entitiesCatalogo.CareParagraph
import com.app.android.domain.entities.entitiesCatalogo.FormattedSpecialCare
import javax.inject.Inject

class FormatSpecialCareUseCase
    @Inject
    constructor() {
        private val segmenter = SentenceSegmenter()
        private val packer = ParagraphPacker(MIN_WORDS, MAX_WORDS, TARGET_WORDS)

        operator fun invoke(rawText: String?): FormattedSpecialCare {
            val cleanInput = normalizeInput(rawText)
            if (cleanInput.isEmpty()) {
                return FormattedSpecialCare(hasContent = false, paragraphs = emptyList())
            }

            val paragraphs =
                packer
                    .pack(segmenter.segment(cleanInput))
                    .map { CareParagraph(text = it) }

            return FormattedSpecialCare(hasContent = paragraphs.isNotEmpty(), paragraphs = paragraphs)
        }

        /** Solo espacio en blanco: el contenido no se toca. */
        private fun normalizeInput(rawText: String?): String {
            val trimmed = rawText?.trim().orEmpty()
            if (trimmed.isEmpty() || trimmed.equals("null", ignoreCase = true)) return ""
            return trimmed.replace(horizontalSpaceRegex, " ")
        }

        private companion object {
            const val MIN_WORDS = 50
            const val MAX_WORDS = 75
            const val TARGET_WORDS = 62
            val horizontalSpaceRegex = Regex("""[ \t\u00A0]+""")
        }
    }
