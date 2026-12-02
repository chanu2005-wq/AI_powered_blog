import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Generation config for Gemini 3.8 Flash.
//
// Notes from the official Gemini 3.8 Flash documentation:
// - Supported thinking levels: LOW, MEDIUM, HIGH.
// - Do not use thinking_level="MINIMAL" (unsupported).
// - Do not use thinking_budget (unsupported parameter).
// - Avoid unsupported custom sampling settings (temperature/topP/topK ignored).
const GENERATION_CONFIG = {
  maxOutputTokens: 8192,
  thinkingConfig: {
    thinkingLevel: "HIGH",
  },
};

async function main(prompt) {
  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: prompt,
    config: GENERATION_CONFIG,
  });
  return response.text;
}

export default main;
