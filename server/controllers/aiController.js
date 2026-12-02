import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-3.8-flash";

export const generateBlogContent = async (req, res) => {
  try {
    const { topic } = req.body;

    if (typeof topic !== "string" || topic.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Topic is required (minimum 3 characters).",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error("GEMINI_API_KEY is missing.");

      return res.status(500).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
You are a professional blog writer.

Generate a complete, engaging blog post about:
"${topic.trim()}"

Return ONLY a valid JSON object.
Do not include Markdown or code fences.

The JSON must contain exactly these fields:

{
  "title": "An engaging SEO-friendly blog title",
  "subTitle": "A compelling one-line subtitle",
  "description": "The complete blog post in HTML using h2, p, ul, li and strong tags. Write at least 400 words with 4-6 sections.",
  "category": "One of: Technology, Startup, Business, Lifestyle"
}
`;

    // Gemini 3.8 Flash through the Interactions API
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
    });

    const generatedText = (
      interaction.output_text ||
      interaction.outputText ||
      ""
    ).trim();

    if (!generatedText) {
      return res.status(502).json({
        success: false,
        message: "Gemini returned an empty response. Please try again.",
      });
    }

    const jsonString = generatedText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    let parsed;

    try {
      parsed = JSON.parse(jsonString);
    } catch (error) {
      console.error("Gemini JSON parsing error:", error.message);

      return res.status(502).json({
        success: false,
        message: "Gemini returned an invalid response. Please try again.",
      });
    }

    const { title, subTitle, description, category } = parsed;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof category !== "string" ||
      !category.trim()
    ) {
      return res.status(502).json({
        success: false,
        message: "Gemini response is missing required blog fields.",
      });
    }

    return res.status(200).json({
      success: true,
      title,
      subTitle: typeof subTitle === "string" ? subTitle : "",
      description,
      category,
    });
  } catch (error) {
    const status = Number(error?.status || error?.statusCode) || 500;
    const message = String(error?.message || "Unknown Gemini error");

    console.error("========== GEMINI API ERROR ==========");
    console.error("Model:", MODEL);
    console.error("Name:", error?.name);
    console.error("Status:", status);
    console.error("Message:", message);
    console.error("======================================");

    if (status === 401) {
      return res.status(401).json({
        success: false,
        message: "Gemini authentication failed. Check your API key.",
      });
    }

    if (status === 403) {
      return res.status(403).json({
        success: false,
        message: "Gemini API permission denied.",
      });
    }

    if (status === 404) {
      return res.status(502).json({
        success: false,
        message: "The configured Gemini model or endpoint was not found.",
      });
    }

    if (status === 429) {
      return res.status(429).json({
        success: false,
        message: "Gemini quota or rate limit exceeded. Try again later.",
      });
    }

    if (status === 503 || message.includes("UNAVAILABLE")) {
      return res.status(503).json({
        success: false,
        message: "Gemini is temporarily overloaded. Please try again shortly.",
      });
    }

    if (status === 504) {
      return res.status(504).json({
        success: false,
        message: "Gemini request timed out. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "AI generation failed. Please try again.",
    });
  }
};
