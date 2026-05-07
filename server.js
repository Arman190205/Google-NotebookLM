/**
 * Google NotebookLM Clone — Server
 * Express server that serves the frontend and exposes the RAG API.
 */
import "dotenv/config";
import express from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { parseDocument } from "./rag/parser.js";
import { chunkText } from "./rag/chunker.js";
import { getEmbedding, getEmbeddings } from "./rag/embedder.js";
import {
  initCollection,
  addVectors,
  searchVectors,
  deleteDocumentVectors,
} from "./rag/vectorStore.js";
import { generateAnswer } from "./rag/generator.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// File upload config (in-memory, 20 MB max)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".pdf", ".txt", ".md"].includes(ext)) cb(null, true);
    else cb(new Error("Only PDF, TXT, and MD files are allowed"));
  },
});

// ── In-memory document registry ────────────────────────────
const documents = new Map();
let collectionReady = false;

// ── API Routes ─────────────────────────────────────────────

/** Upload & index a document */
app.post("/api/upload", upload.single("document"), async (req, res) => {
  try {
    if (!req.file)
      return res.status(400).json({ error: "No file uploaded" });
    if (!collectionReady)
      return res.status(503).json({ error: "Vector store initializing. Try again shortly." });

    const documentId = crypto.randomUUID();
    const fileName = req.file.originalname;
    const ext = path.extname(fileName).toLowerCase();

    // 1. Parse
    console.log(`📄 Parsing "${fileName}"...`);
    const rawText = await parseDocument(req.file.buffer, ext);
    if (!rawText?.trim())
      return res.status(400).json({ error: "Could not extract text from document" });

    // 2. Chunk
    console.log(`✂️  Chunking (${rawText.length} chars)...`);
    const chunks = chunkText(rawText, { chunkSize: 1000, chunkOverlap: 200 });
    console.log(`   → ${chunks.length} chunks`);

    // 3. Embed
    console.log(`🧠 Embedding ${chunks.length} chunks...`);
    const embeddings = await getEmbeddings(chunks.map((c) => c.text));

    // 4. Store in Qdrant
    console.log(`💾 Storing in Qdrant...`);
    const points = chunks.map((chunk, i) => ({
      id: crypto.randomUUID(),
      vector: embeddings[i],
      payload: {
        documentId,
        documentName: fileName,
        text: chunk.text,
        chunkIndex: i,
      },
    }));
    await addVectors(points);

    // Register document
    const doc = {
      id: documentId,
      name: fileName,
      chunkCount: chunks.length,
      uploadedAt: new Date().toISOString(),
      textLength: rawText.length,
    };
    documents.set(documentId, doc);
    console.log(`✅ "${fileName}" indexed successfully`);

    res.json({ success: true, document: doc });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message });
  }
});

/** Chat with a document */
app.post("/api/chat", async (req, res) => {
  try {
    const { query, documentId } = req.body;
    if (!query) return res.status(400).json({ error: "Query is required" });
    if (!documentId) return res.status(400).json({ error: "Document ID is required" });

    // 1. Embed the query
    const queryEmbedding = await getEmbedding(query);

    // 2. Retrieve relevant chunks from Qdrant
    const results = await searchVectors(queryEmbedding, documentId, 5);

    if (!results.length) {
      return res.json({
        answer: "I couldn't find relevant information in the document to answer your question.",
        sources: [],
      });
    }

    // 3. Generate grounded answer via Groq
    const contextTexts = results.map((r) => r.payload.text);
    const answer = await generateAnswer(query, contextTexts);

    res.json({
      answer,
      sources: results.map((r) => ({
        text: r.payload.text,
        chunkIndex: r.payload.chunkIndex,
        score: r.score,
      })),
    });
  } catch (err) {
    console.error("Chat error:", err);
    res.status(500).json({ error: err.message });
  }
});

/** List all uploaded documents */
app.get("/api/documents", (_req, res) => {
  res.json(Array.from(documents.values()));
});

/** Delete a document and its vectors */
app.delete("/api/documents/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!documents.has(id))
      return res.status(404).json({ error: "Document not found" });

    await deleteDocumentVectors(id);
    documents.delete(id);
    res.json({ success: true });
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── Startup ────────────────────────────────────────────────
async function start() {
  try {
    console.log("🔧 Initializing Qdrant collection...");
    await initCollection();
    collectionReady = true;
    console.log("✅ Qdrant ready");
  } catch (err) {
    console.error("❌ Qdrant init failed:", err.message);
    console.error("   Make sure QDRANT_URL and QDRANT_API_KEY are set in .env");
  }

  app.listen(PORT, () => {
    console.log(`\n🚀 NotebookLM running at http://localhost:${PORT}\n`);
  });
}

start();
