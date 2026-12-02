import { GoogleGenAI } from "@google/genai";

// Initialize Gemini only when the function is called.
// This avoids initializing the client before environment variables load.
async function main(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A valid prompt is required.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: prompt,
    config: {
      maxOutputTokens: 8192,
      thinkingConfig: {
        thinkingLevel: "HIGH",
      },
    },
  });

  const generatedText = response.text?.trim();

  if (!generatedText) {
    throw new Error("Gemini returned an empty response.");
  }

  return generatedText;
}

export default main;
