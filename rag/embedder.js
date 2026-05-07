/**
 * Embedding Module
 * Uses @xenova/transformers with the all-MiniLM-L6-v2 model
 * to generate 384-dimensional embeddings locally (no API key needed).
 */
import { pipeline } from "@xenova/transformers";

let embedder = null;

/**
 * Lazily initialize the embedding pipeline.
 * The model (~80MB) is downloaded and cached on first use.
 */
async function getEmbedder() {
  if (!embedder) {
    console.log("⏳ Loading embedding model (first time may take a moment)...");
    embedder = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
    console.log("✅ Embedding model loaded");
  }
  return embedder;
}

/**
 * Generate embedding for a single text string.
 * @param {string} text - Input text
 * @returns {Promise<number[]>} 384-dimensional embedding vector
 */
export async function getEmbedding(text) {
  const model = await getEmbedder();
  const output = await model(text, { pooling: "mean", normalize: true });
  return Array.from(output.data);
}

/**
 * Generate embeddings for multiple texts.
 * Processes sequentially to manage memory.
 * @param {string[]} texts - Array of input texts
 * @returns {Promise<number[][]>} Array of embedding vectors
 */
export async function getEmbeddings(texts) {
  const model = await getEmbedder();
  const results = [];

  for (let i = 0; i < texts.length; i++) {
    const output = await model(texts[i], { pooling: "mean", normalize: true });
    results.push(Array.from(output.data));

    // Log progress for large batches
    if (texts.length > 10 && (i + 1) % 10 === 0) {
      console.log(`  Embedded ${i + 1}/${texts.length} chunks`);
    }
  }

  return results;
}

/** The dimensionality of the embedding vectors */
export const VECTOR_SIZE = 384;
