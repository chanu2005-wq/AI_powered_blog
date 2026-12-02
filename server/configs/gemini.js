import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Generation config for Gemini 3.6 Flash.
//
// Supported thinking levels: LOW, MEDIUM, HIGH.
// Do not use thinking_level="MINIMAL" (unsupported).
// Do not use thinking_budget (unsupported parameter).
// Avoid unsupported custom sampling settings (temperature/topP/topK ignored).
const GENERATION_CONFIG = {
  maxOutputTokens: 8192,
  thinkingConfig: {
    thinkingLevel: "HIGH",
  },
};

/**
 * Reusable Gemini text-generation service.
 *
 * @param {string} prompt - The text prompt to send to the model.
 * @returns {Promise<string>} The generated text response.
 * @throws {Error} If the API key is missing, the prompt is invalid,
 *   the response is empty, or the Gemini API returns an error.
 */
async function main(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A valid prompt is required.");
  }

  const response = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: prompt,
    config: GENERATION_CONFIG,
  });

  const generatedText = response.text;

  if (!generatedText) {
    throw new Error("Gemini returned an empty response.");
  }

  return generatedText;
}

export default main;
