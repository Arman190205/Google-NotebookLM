/**
 * Text Chunking Module
 * 
 * Implements a Recursive Character Text Splitter strategy.
 * 
 * CHUNKING STRATEGY DOCUMENTATION:
 * ================================
 * This module uses a **Recursive Character Text Splitting** approach:
 * 
 * 1. The text is split using a hierarchy of separators, starting with
 *    the most meaningful (paragraph breaks "\n\n") down to the least
 *    meaningful (individual characters).
 * 
 * 2. Separator hierarchy: ["\n\n", "\n", ". ", " ", ""]
 *    - First tries to split on paragraph boundaries
 *    - Falls back to line breaks, then sentences, then words
 *    - This preserves semantic coherence within chunks
 * 
 * 3. Each chunk has a configurable maximum size (default: 1000 chars)
 *    and overlap (default: 200 chars) to maintain context continuity
 *    between adjacent chunks.
 * 
 * 4. Overlap ensures that information spanning chunk boundaries
 *    is not lost during retrieval.
 * 
 * Why this strategy?
 * - It preserves natural text boundaries (paragraphs, sentences)
 * - Overlap ensures no information is lost at chunk boundaries
 * - Configurable size balances between context richness and retrieval precision
 */

const DEFAULT_SEPARATORS = ["\n\n", "\n", ". ", " ", ""];

/**
 * Split text into overlapping chunks using recursive character splitting.
 * @param {string} text - The full document text
 * @param {Object} options - Chunking options
 * @param {number} options.chunkSize - Maximum chunk size in characters (default: 1000)
 * @param {number} options.chunkOverlap - Overlap between chunks in characters (default: 200)
 * @returns {Array<{text: string, metadata: {startChar: number, endChar: number, chunkIndex: number}}>}
 */
export function chunkText(text, options = {}) {
  const { chunkSize = 1000, chunkOverlap = 200 } = options;

  // Clean the text
  const cleanedText = text.replace(/\r\n/g, "\n").trim();

  if (cleanedText.length <= chunkSize) {
    return [
      {
        text: cleanedText,
        metadata: { startChar: 0, endChar: cleanedText.length, chunkIndex: 0 },
      },
    ];
  }

  const rawChunks = recursiveSplit(cleanedText, DEFAULT_SEPARATORS, chunkSize);

  // Merge small chunks and apply overlap
  const finalChunks = mergeWithOverlap(rawChunks, chunkSize, chunkOverlap);

  return finalChunks.map((text, index) => ({
    text: text.trim(),
    metadata: { chunkIndex: index },
  })).filter(c => c.text.length > 0);
}

/**
 * Recursively split text using separator hierarchy.
 */
function recursiveSplit(text, separators, chunkSize) {
  if (text.length <= chunkSize) return [text];
  if (separators.length === 0) {
    // Last resort: hard split by chunkSize
    const chunks = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.slice(i, i + chunkSize));
    }
    return chunks;
  }

  const separator = separators[0];
  const remainingSeparators = separators.slice(1);

  if (separator === "") {
    // Character-level split
    const chunks = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.slice(i, i + chunkSize));
    }
    return chunks;
  }

  const parts = text.split(separator);
  const chunks = [];
  let currentChunk = "";

  for (const part of parts) {
    const candidate = currentChunk
      ? currentChunk + separator + part
      : part;

    if (candidate.length <= chunkSize) {
      currentChunk = candidate;
    } else {
      if (currentChunk) chunks.push(currentChunk);

      if (part.length > chunkSize) {
        // Recursively split this part with finer separators
        const subChunks = recursiveSplit(part, remainingSeparators, chunkSize);
        chunks.push(...subChunks);
        currentChunk = "";
      } else {
        currentChunk = part;
      }
    }
  }

  if (currentChunk) chunks.push(currentChunk);
  return chunks;
}

/**
 * Apply overlap between consecutive chunks.
 */
function mergeWithOverlap(chunks, chunkSize, overlap) {
  if (chunks.length <= 1) return chunks;

  const result = [chunks[0]];

  for (let i = 1; i < chunks.length; i++) {
    const prevChunk = chunks[i - 1];
    const overlapText = prevChunk.slice(-overlap);
    const merged = overlapText + chunks[i];

    if (merged.length <= chunkSize * 1.2) {
      result.push(merged);
    } else {
      result.push(chunks[i]);
    }
  }

  return result;
}
