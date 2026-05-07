/**
 * Vector Store Module
 * Handles all interactions with Qdrant vector database.
 */
import { QdrantClient } from "@qdrant/js-client-rest";
import { VECTOR_SIZE } from "./embedder.js";

const COLLECTION_NAME = "notebooklm-docs";

/** Create Qdrant client from environment variables */
function getClient() {
  const url = process.env.QDRANT_URL || "http://localhost:6333";
  const apiKey = process.env.QDRANT_API_KEY;

  return new QdrantClient({
    url,
    ...(apiKey && { apiKey }),
    checkCompatibility: false,
  });
}

const client = getClient();

/**
 * Initialize the Qdrant collection if it doesn't exist.
 */
export async function initCollection() {
  const collections = await client.getCollections();
  const exists = collections.collections.some(
    (c) => c.name === COLLECTION_NAME
  );

  if (!exists) {
    await client.createCollection(COLLECTION_NAME, {
      vectors: { size: VECTOR_SIZE, distance: "Cosine" },
    });

    // Index documentId field for efficient filtering
    await client.createPayloadIndex(COLLECTION_NAME, {
      field_name: "documentId",
      field_schema: "keyword",
    });

    console.log(`  Created collection "${COLLECTION_NAME}"`);
  } else {
    console.log(`  Collection "${COLLECTION_NAME}" already exists`);
  }
}

/**
 * Upsert vectors into the collection in batches.
 * @param {Array<{id: string, vector: number[], payload: Object}>} points
 */
export async function addVectors(points) {
  const BATCH_SIZE = 100;
  for (let i = 0; i < points.length; i += BATCH_SIZE) {
    const batch = points.slice(i, i + BATCH_SIZE);
    await client.upsert(COLLECTION_NAME, { wait: true, points: batch });
  }
}

/**
 * Search for the most similar vectors filtered by documentId.
 * @param {number[]} queryVector - The query embedding
 * @param {string} documentId - Filter to this document
 * @param {number} limit - Number of results to return
 * @returns {Promise<Array>} Search results with payloads and scores
 */
export async function searchVectors(queryVector, documentId, limit = 5) {
  return client.search(COLLECTION_NAME, {
    vector: queryVector,
    limit,
    filter: {
      must: [{ key: "documentId", match: { value: documentId } }],
    },
    with_payload: true,
  });
}

/**
 * Delete all vectors belonging to a specific document.
 * @param {string} documentId
 */
export async function deleteDocumentVectors(documentId) {
  await client.delete(COLLECTION_NAME, {
    wait: true,
    filter: {
      must: [{ key: "documentId", match: { value: documentId } }],
    },
  });
}
