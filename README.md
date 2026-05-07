# 📓 NotebookLM — RAG-Powered Document Q&A

A full-stack RAG (Retrieval-Augmented Generation) application inspired by Google NotebookLM. Upload any PDF or text document and have a grounded AI conversation with it.

![NotebookLM Screenshot](https://img.shields.io/badge/Status-Live-brightgreen)

## ✨ Features

- **Document Upload** — Supports PDF, TXT, and Markdown files (up to 20 MB)
- **Full RAG Pipeline** — Ingestion → Chunking → Embedding → Vector Storage → Retrieval → Generation
- **Grounded Answers** — All responses are generated strictly from document content, not LLM memory
- **Source Citations** — View the exact document chunks used to generate each answer
- **Beautiful Dark UI** — Modern glassmorphism design with smooth animations
- **Multiple Documents** — Upload and switch between multiple documents

## 🏗️ Architecture

```
User uploads document
        ↓
   [1] PARSE — pdf-parse extracts text from PDF / raw text read
        ↓
   [2] CHUNK — Recursive Character Text Splitter (1000 chars, 200 overlap)
        ↓
   [3] EMBED — all-MiniLM-L6-v2 via @xenova/transformers (384-dim vectors)
        ↓
   [4] STORE — Qdrant vector database with document-level filtering
        ↓
User asks a question
        ↓
   [5] RETRIEVE — Top-5 most similar chunks via cosine similarity
        ↓
   [6] GENERATE — Groq LLM (Llama 3.3 70B) with strict grounding prompt
        ↓
   Answer + source citations returned
```

## 🔧 Chunking Strategy

**Recursive Character Text Splitting** — documented in [`rag/chunker.js`](./rag/chunker.js)

- Uses a hierarchy of separators: `\n\n` → `\n` → `. ` → ` ` → `""`
- Tries paragraph boundaries first, falls back to sentences, then words
- **Chunk size**: 1000 characters (balances context richness with retrieval precision)
- **Overlap**: 200 characters (ensures information at chunk boundaries isn't lost)
- This preserves semantic coherence — paragraphs stay together when possible

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- A [Groq API key](https://console.groq.com) (free)
- A [Qdrant Cloud](https://cloud.qdrant.io) cluster (free tier — 1 GB)

### Setup

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/google-notebooklm.git
cd google-notebooklm

# 2. Install dependencies
npm install

# 3. Create your .env file
cp .env.example .env
# Edit .env with your API keys

# 4. Start the server
npm start
```

### Environment Variables

| Variable | Description |
|----------|-------------|
| `GROQ_API_KEY` | Your Groq API key |
| `QDRANT_URL` | Qdrant Cloud cluster URL |
| `QDRANT_API_KEY` | Qdrant Cloud API key |
| `PORT` | Server port (default: 3000) |

## 📁 Project Structure

```
├── server.js              # Express server & API routes
├── rag/
│   ├── parser.js          # PDF & text document parsing
│   ├── chunker.js         # Recursive character text splitter
│   ├── embedder.js        # Local embeddings via transformers.js
│   ├── vectorStore.js     # Qdrant vector DB operations
│   └── generator.js       # Groq LLM answer generation
├── public/
│   ├── index.html         # Frontend markup
│   ├── style.css          # Dark theme design system
│   └── app.js             # Frontend application logic
├── .env.example           # Environment variables template
└── README.md
```

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| Server | Express.js |
| LLM | Groq (Llama 3.3 70B Versatile) |
| Embeddings | @xenova/transformers (all-MiniLM-L6-v2) |
| Vector DB | Qdrant Cloud |
| PDF Parsing | pdf-parse |
| Frontend | Vanilla HTML/CSS/JS |

## 📝 How It Works

1. **Upload**: User uploads a PDF or text file via drag-and-drop or file picker
2. **Parse**: `pdf-parse` extracts raw text from PDFs; plain text files are read directly
3. **Chunk**: Text is split into overlapping chunks using recursive character splitting
4. **Embed**: Each chunk is embedded into a 384-dimensional vector using all-MiniLM-L6-v2
5. **Store**: Vectors are stored in Qdrant with document metadata for filtered retrieval
6. **Query**: User's question is embedded and used to find the top 5 most similar chunks
7. **Generate**: Retrieved chunks are passed as context to Groq's Llama 3.3 70B model
8. **Respond**: The LLM generates a grounded answer, strictly based on the document content

## 🌐 Deployment

This app can be deployed to [Render](https://render.com):

1. Push to GitHub
2. Create a new **Web Service** on Render
3. Set the build command to `npm install`
4. Set the start command to `npm start`
5. Add environment variables (GROQ_API_KEY, QDRANT_URL, QDRANT_API_KEY)

## 📄 License

ISC
