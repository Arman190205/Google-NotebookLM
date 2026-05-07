/**
 * NotebookLM — Frontend Application Logic
 */

// ── State ──
let currentDocumentId = null;
let chatHistory = []; // { role, content, sources }
let isProcessing = false;

// ── DOM refs ──
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendBtn");
const uploadModal = document.getElementById("uploadModal");
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const documentsList = document.getElementById("documentsList");
const emptyState = document.getElementById("emptyState");
const welcomeScreen = document.getElementById("welcomeScreen");
const chatView = document.getElementById("chatView");
const chatDocName = document.getElementById("chatDocName");
const chunkBadge = document.getElementById("chunkBadge");
const sourcesOverlay = document.getElementById("sourcesOverlay");
const sourcesList = document.getElementById("sourcesList");
const dropZoneContent = document.getElementById("dropZoneContent");
const uploadProgress = document.getElementById("uploadProgress");
const uploadStatusText = document.getElementById("uploadStatusText");
const progressFill = document.getElementById("progressFill");

// ── Init ──
document.addEventListener("DOMContentLoaded", loadDocuments);

// Auto-resize textarea
chatInput.addEventListener("input", () => {
  chatInput.style.height = "auto";
  chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + "px";
});

// Drag & drop
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("drag-over");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) uploadFile(file);
});

// ── Upload Modal ──
function openUploadModal() {
  uploadModal.classList.add("active");
  resetUploadUI();
}

function closeUploadModal() {
  if (isProcessing) return;
  uploadModal.classList.remove("active");
}

function resetUploadUI() {
  dropZoneContent.style.display = "flex";
  uploadProgress.style.display = "none";
  progressFill.style.width = "0%";
  fileInput.value = "";
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) uploadFile(file);
}

// ── File Upload ──
async function uploadFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!["pdf", "txt", "md"].includes(ext)) {
    alert("Please upload a PDF, TXT, or MD file.");
    return;
  }

  if (file.size > 20 * 1024 * 1024) {
    alert("File size must be under 20 MB.");
    return;
  }

  isProcessing = true;
  dropZoneContent.style.display = "none";
  uploadProgress.style.display = "flex";

  // Simulate progress stages
  updateProgress("Parsing document...", 15);

  const formData = new FormData();
  formData.append("document", file);

  try {
    // Start a timer to animate progress
    let progress = 15;
    const progressInterval = setInterval(() => {
      if (progress < 85) {
        progress += Math.random() * 8;
        const stage =
          progress < 30
            ? "Parsing document..."
            : progress < 55
            ? "Chunking text..."
            : progress < 75
            ? "Generating embeddings..."
            : "Storing in vector database...";
        updateProgress(stage, Math.min(progress, 85));
      }
    }, 800);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    clearInterval(progressInterval);

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "Upload failed");
    }

    const data = await response.json();
    updateProgress("Done!", 100);

    // Wait a moment to show completion
    await new Promise((r) => setTimeout(r, 600));

    closeUploadModal();
    isProcessing = false;

    // Add to documents list & select it
    addDocumentCard(data.document);
    selectDocument(data.document.id, data.document.name, data.document.chunkCount);
  } catch (err) {
    isProcessing = false;
    updateProgress(`Error: ${err.message}`, 0);
    setTimeout(resetUploadUI, 2500);
  }
}

function updateProgress(text, percent) {
  uploadStatusText.textContent = text;
  progressFill.style.width = percent + "%";
}

// ── Documents List ──
async function loadDocuments() {
  try {
    const res = await fetch("/api/documents");
    const docs = await res.json();

    if (docs.length > 0) {
      emptyState.style.display = "none";
      docs.forEach(addDocumentCard);
    }
  } catch (err) {
    console.error("Failed to load documents:", err);
  }
}

function addDocumentCard(doc) {
  emptyState.style.display = "none";

  const card = document.createElement("div");
  card.className = "doc-card";
  card.id = `doc-${doc.id}`;
  card.onclick = () => selectDocument(doc.id, doc.name, doc.chunkCount);

  card.innerHTML = `
    <div class="doc-card-icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
      </svg>
    </div>
    <div class="doc-card-info">
      <div class="doc-card-name" title="${doc.name}">${doc.name}</div>
      <div class="doc-card-meta">${doc.chunkCount} chunks</div>
    </div>
    <button class="doc-card-delete" onclick="event.stopPropagation(); deleteDocument('${doc.id}')" title="Delete">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14H7L5 6"/>
        <path d="M10 11v6"/><path d="M14 11v6"/>
        <path d="M9 6V4h6v2"/>
      </svg>
    </button>
  `;

  documentsList.appendChild(card);
}

function selectDocument(id, name, chunkCount) {
  // Clear previous selection
  document.querySelectorAll(".doc-card").forEach((c) => c.classList.remove("active"));
  document.getElementById(`doc-${id}`)?.classList.add("active");

  currentDocumentId = id;
  chatDocName.textContent = name;
  chunkBadge.textContent = `${chunkCount} chunks`;

  // Switch to chat view
  welcomeScreen.style.display = "none";
  chatView.style.display = "flex";

  // Clear chat
  chatHistory = [];
  chatMessages.innerHTML = `
    <div class="chat-welcome-msg">
      <p>👋 Ask me anything about <strong>${name}</strong>!</p>
    </div>
  `;

  chatInput.focus();
}

async function deleteDocument(id) {
  if (!confirm("Delete this document and all its data?")) return;

  try {
    await fetch(`/api/documents/${id}`, { method: "DELETE" });

    const card = document.getElementById(`doc-${id}`);
    if (card) card.remove();

    if (currentDocumentId === id) {
      currentDocumentId = null;
      chatView.style.display = "none";
      welcomeScreen.style.display = "flex";
    }

    // Check if list is empty
    const remaining = documentsList.querySelectorAll(".doc-card");
    if (remaining.length === 0) {
      emptyState.style.display = "flex";
    }
  } catch (err) {
    alert("Failed to delete document: " + err.message);
  }
}

// ── Chat ──
function handleKeyDown(e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

async function sendMessage() {
  const query = chatInput.value.trim();
  if (!query || !currentDocumentId || isProcessing) return;

  isProcessing = true;
  sendBtn.disabled = true;
  chatInput.value = "";
  chatInput.style.height = "auto";

  // Remove welcome message
  const welcomeMsg = chatMessages.querySelector(".chat-welcome-msg");
  if (welcomeMsg) welcomeMsg.remove();

  // Add user message
  appendMessage("user", query);

  // Add typing indicator
  const typingEl = appendTypingIndicator();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, documentId: currentDocumentId }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Chat request failed");
    }

    const data = await res.json();

    // Remove typing indicator
    typingEl.remove();

    // Add assistant message with sources
    appendMessage("assistant", data.answer, data.sources);
  } catch (err) {
    typingEl.remove();
    appendMessage(
      "assistant",
      `⚠️ Error: ${err.message}. Please try again.`
    );
  } finally {
    isProcessing = false;
    sendBtn.disabled = false;
    chatInput.focus();
  }
}

function appendMessage(role, content, sources = null) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;

  const avatarIcon =
    role === "user"
      ? "U"
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`;

  const renderedContent =
    role === "assistant" ? renderMarkdown(content) : escapeHtml(content);

  let sourcesHtml = "";
  if (sources && sources.length > 0) {
    const sourceId = "src-" + Date.now();
    sourcesHtml = `
      <button class="sources-btn" onclick='showSources(${JSON.stringify(sources).replace(/'/g, "&#39;")})'>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
        </svg>
        ${sources.length} sources
      </button>`;
  }

  wrapper.innerHTML = `
    <div class="message-avatar">${avatarIcon}</div>
    <div class="message-body">
      <div class="message-content">${renderedContent}</div>
      ${sourcesHtml}
    </div>
  `;

  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function appendTypingIndicator() {
  const wrapper = document.createElement("div");
  wrapper.className = "message assistant";
  wrapper.innerHTML = `
    <div class="message-avatar">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
      </svg>
    </div>
    <div class="message-body">
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return wrapper;
}

// ── Sources Drawer ──
function showSources(sources) {
  sourcesList.innerHTML = sources
    .map(
      (src, i) => `
    <div class="source-card">
      <div class="source-card-header">
        <span class="source-card-label">Chunk ${src.chunkIndex + 1}</span>
        <span class="source-card-score">Score: ${(src.score * 100).toFixed(1)}%</span>
      </div>
      <div class="source-card-text">${escapeHtml(src.text)}</div>
    </div>`
    )
    .join("");

  sourcesOverlay.classList.add("active");
}

function closeSources() {
  sourcesOverlay.classList.remove("active");
}

// ── Utilities ──
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Simple markdown renderer for assistant messages.
 * Handles: headers, bold, italic, code blocks, inline code, lists, links.
 */
function renderMarkdown(text) {
  if (!text) return "";

  let html = escapeHtml(text);

  // Code blocks (``` ... ```)
  html = html.replace(
    /```(\w*)\n([\s\S]*?)```/g,
    '<pre><code class="lang-$1">$2</code></pre>'
  );

  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Headers
  html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

  // Italic
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

  // Unordered lists
  html = html.replace(/^[\-\*] (.+)$/gm, "<li>$1</li>");
  html = html.replace(/((<li>.*<\/li>\n?)+)/g, "<ul>$1</ul>");

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, "<li>$1</li>");

  // Links
  html = html.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>'
  );

  // Line breaks → paragraphs
  html = html
    .split("\n\n")
    .map((p) => {
      p = p.trim();
      if (
        !p ||
        p.startsWith("<h") ||
        p.startsWith("<ul") ||
        p.startsWith("<ol") ||
        p.startsWith("<pre")
      )
        return p;
      return `<p>${p}</p>`;
    })
    .join("");

  // Single newlines → <br>
  html = html.replace(/([^>])\n([^<])/g, "$1<br/>$2");

  return html;
}
