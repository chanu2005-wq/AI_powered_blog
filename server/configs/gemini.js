import { GoogleGenAI } from "@google/genai";

async function main(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A valid prompt is required.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const interaction = await ai.interactions.create({
    model: "gemini-3.8-flash",
    input: prompt,
  });

  const generatedText = (
    interaction.output_text ||
    interaction.outputText ||
    ""
  ).trim();

  if (!generatedText) {
    throw new Error("Gemini returned an empty response.");
  }

  return generatedText;
}

export default main;
