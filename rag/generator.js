/**
 * Answer Generation Module
 * Uses Groq LLM to generate grounded answers from retrieved context.
 */
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Generate an answer grounded in the provided document context.
 * @param {string} query - User's question
 * @param {string[]} contextChunks - Retrieved document chunks
 * @returns {Promise<string>} Generated answer in markdown
 */
export async function generateAnswer(query, contextChunks) {
  const context = contextChunks
    .map((chunk, i) => `[Chunk ${i + 1}]:\n${chunk}`)
    .join("\n\n---\n\n");

  const systemPrompt = `You are a precise AI assistant that answers questions based STRICTLY on the provided document context.

RULES:
1. Answer ONLY using information found in the context below. Do NOT use prior knowledge.
2. If the context does not contain enough information, clearly state: "The document does not contain enough information to answer this question."
3. Reference specific parts of the context when answering.
4. Be thorough but concise.
5. Format your response using markdown for readability (headings, lists, bold, code blocks as appropriate).

DOCUMENT CONTEXT:
${context}`;

  const response = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: query },
    ],
    temperature: 0.3,
    max_tokens: 2048,
  });

  return response.choices[0].message.content;
}
