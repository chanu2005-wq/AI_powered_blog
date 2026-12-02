import { GoogleGenAI } from "@google/genai";

// Gemini 3.8 Flash generation configuration
const GENERATION_CONFIG = {
  maxOutputTokens: 8192,
  thinkingConfig: {
    thinkingLevel: "HIGH",
  },
};

// POST /api/ai/generate (authenticated)
export const generateBlogContent = async (req, res) => {
  try {
    const { topic } = req.body;

    // Validate topic
    if (typeof topic !== "string" || topic.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Topic is required (min 3 characters).",
      });
    }

    // Validate API key configuration
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error("Gemini configuration error: GEMINI_API_KEY is missing.");

      return res.status(500).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    // Initialize Gemini
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a professional blog writer.

Generate a complete, engaging blog post about: "${topic.trim()}"

Return ONLY a valid JSON object without Markdown or code fences.

The JSON must contain exactly these fields:

{
  "title": "An engaging, SEO-friendly blog title",
  "subTitle": "A compelling one-line subtitle or tagline",
  "description": "The full blog post content in HTML format using <h2>, <p>, <ul>, <li>, and <strong> tags. Write at least 400 words with 4-6 sections.",
  "category": "One of: Technology, Startup, Business, Lifestyle"
}`;

    // Generate content
    const result = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: prompt,
      config: GENERATION_CONFIG,
    });

    const generatedText = (result.text || "").trim();

    // Validate generated response
    if (!generatedText) {
      console.error("Gemini returned an empty response.");

      return res.status(502).json({
        success: false,
        message: "AI returned an empty response. Please try again.",
      });
    }

    // Remove Markdown code fences if present
    const jsonString = generatedText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    let parsed;

    try {
      parsed = JSON.parse(jsonString);
    } catch (parseError) {
      console.error("Gemini JSON parsing error:", parseError.message);

      return res.status(502).json({
        success: false,
        message: "AI returned an invalid response. Please try again.",
      });
    }

    const { title, subTitle, description, category } = parsed;

    // Validate required fields
    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof category !== "string" ||
      !category.trim()
    ) {
      console.error("Gemini response is missing required blog fields.");

      return res.status(502).json({
        success: false,
        message: "AI response is missing required fields.",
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
    // Log diagnostic information without exposing API credentials
    const status = Number(error?.status || error?.statusCode) || 500;
    const message = String(error?.message || "Unknown Gemini error");

    console.error("========== GEMINI API ERROR ==========");
    console.error("Name:", error?.name);
    console.error("Status:", status);
    console.error("Code:", error?.code);
    console.error("Message:", message);
    console.error("Cause:", error?.cause);
    console.error("======================================");

    const normalizedMessage = message.toLowerCase();

    // Authentication errors
    if (
      status === 401 ||
      message.includes("API_KEY_INVALID") ||
      normalizedMessage.includes("invalid api key") ||
      normalizedMessage.includes("authentication")
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid Gemini API key. Check your backend configuration.",
      });
    }

    // Permission errors
    if (status === 403 || message.includes("PERMISSION_DENIED")) {
      return res.status(403).json({
        success: false,
        message:
          "Gemini API permission denied. Check your API key permissions.",
      });
    }

    // Model errors
    if (status === 404 || normalizedMessage.includes("model not found")) {
      return res.status(502).json({
        success: false,
        message: "The configured Gemini model is unavailable.",
      });
    }

    // Quota and rate-limit errors
    if (
      status === 429 ||
      message.includes("RESOURCE_EXHAUSTED") ||
      normalizedMessage.includes("quota")
    ) {
      return res.status(429).json({
        success: false,
        message:
          "Gemini API quota or rate limit exceeded. Please try again later.",
      });
    }

    // Temporary provider errors
    if (
      status === 503 ||
      message.includes("UNAVAILABLE") ||
      normalizedMessage.includes("overloaded")
    ) {
      return res.status(503).json({
        success: false,
        message:
          "Gemini service is temporarily unavailable. Please try again later.",
      });
    }

    // Request timeout
    if (status === 504 || /ETIMEDOUT|ESOCKETTIMEDOUT|timeout/i.test(message)) {
      return res.status(504).json({
        success: false,
        message: "Gemini request timed out. Please try again.",
      });
    }

    // Network errors
    if (/ECONNREFUSED|ENOTFOUND|ECONNRESET|network/i.test(message)) {
      return res.status(503).json({
        success: false,
        message: "Unable to connect to the Gemini service.",
      });
    }

    // Unexpected error
    return res.status(500).json({
      success: false,
      message: "AI generation failed. Please try again.",
    });
  }
};
