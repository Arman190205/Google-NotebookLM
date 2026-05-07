/**
 * Document Parser Module
 * Handles parsing PDF and plain text files into raw text.
 */
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");

/**
 * Parse a document buffer into plain text.
 * @param {Buffer} buffer - The file buffer
 * @param {string} extension - File extension (.pdf, .txt, .md)
 * @returns {Promise<string>} Extracted text content
 */
export async function parseDocument(buffer, extension) {
  switch (extension) {
    case ".pdf":
      return parsePDF(buffer);
    case ".txt":
    case ".md":
      return buffer.toString("utf-8");
    default:
      throw new Error(`Unsupported file type: ${extension}`);
  }
}

/**
 * Parse PDF buffer to text using pdf-parse.
 */
async function parsePDF(buffer) {
  const data = await pdf(buffer);
  return data.text;
}
