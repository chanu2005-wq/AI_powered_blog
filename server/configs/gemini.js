import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Generation config for Gemini 4 Hydrogen.
//
// Notes from the official Gemini 4 Hydrogen documentation:
// - Hydrogen ignores custom temperature / topP / topK sampling values.
// - thinking_budget and thinking_level="MINIMAL" return HTTP 400.
// - Supported thinking levels: LOW, MEDIUM, HIGH (default), XHIGH.
const GENERATION_CONFIG = {
  maxOutputTokens: 8192,
  thinkingConfig: {
    thinkingLevel: "HIGH",
  },
};

async function main(prompt) {
  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: prompt,
    config: GENERATION_CONFIG,
  });
  return response.text;
}

export default main;
