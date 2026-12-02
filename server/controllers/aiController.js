import { GoogleGenAI } from "@google/genai";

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

// POST /api/ai/generate  (auth)
export const generateBlogContent = async (req, res) => {
  try {
    const { topic } = req.body;

    if (!topic || topic.trim().length < 3) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Topic is required (min 3 characters)",
        });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res
        .status(500)
        .json({
          success: false,
          message: "AI service is not configured (missing GEMINI_API_KEY)",
        });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const prompt = `You are a professional blog writer. Generate a complete, engaging blog post about: "${topic}"

Return ONLY a valid JSON object (no markdown, no code fences) with exactly these fields:
{
  "title": "An engaging, SEO-friendly blog title",
  "subTitle": "A compelling one-line subtitle or tagline",
  "description": "The full blog post content in HTML format using <h2>, <p>, <ul>, <li>, <strong> tags. Write at least 400 words with 4-6 sections.",
  "category": "One of: Technology, Startup, Business, Lifestyle"
}`;

    const result = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: prompt,
      config: GENERATION_CONFIG,
    });

    const text = (result.text || "").trim();

    if (!text) {
      return res.status(500).json({
        success: false,
        message: "AI returned an empty response. Please try again.",
      });
    }

    // Strip markdown code fences if model adds them
    const jsonStr = text
      .replace(/^```(?:json)?\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return res.status(500).json({
        success: false,
        message: "AI returned invalid JSON. Please try again.",
      });
    }

    const { title, subTitle, description, category } = parsed;
    if (!title || !description || !category) {
      return res.status(500).json({
        success: false,
        message: "AI response missing required fields. Please try again.",
      });
    }

    return res.json({ success: true, title, subTitle, description, category });
  } catch (error) {
    console.error("AI GENERATE ERROR:", error);
    const status = error.status || error.statusCode || 500;
    const message = error.message || "Unknown AI error";

    // Permission errors (check before generic 401/403 below)
    if (
      status === 403 &&
      (message.includes("permission") || message.includes("PERMISSION_DENIED"))
    ) {
      return res
        .status(403)
        .json({
          success: false,
          message: "AI service permission denied. Please check your API key permissions.",
        });
    }

    // Invalid / missing API key (do not expose the key or raw error text)
    if (
      status === 401 ||
      message.includes("API_KEY_INVALID") ||
      message.includes("API key") ||
      message.includes("authentication")
    ) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid Gemini API key" });
    }

    // Model not found / not available
    if (
      status === 404 ||
      (message.includes("model") && message.includes("not found"))
    ) {
      return res
        .status(503)
        .json({
          success: false,
          message: "AI model is not available. Please try again later.",
        });
    }

    // Quota exceeded / rate limited (HTTP 429)
    if (
      status === 429 ||
      message.includes("QUOTA_EXCEEDED") ||
      message.includes("quota")
    ) {
      return res
        .status(429)
        .json({
          success: false,
          message: "AI quota exceeded. Try again later.",
        });
    }

    // Service unavailable / high demand
    if (
      status === 503 ||
      message.includes("UNAVAILABLE") ||
      message.includes("high demand") ||
      message.includes("overloaded")
    ) {
      return res
        .status(503)
        .json({
          success: false,
          message: "AI service is temporarily unavailable due to high demand. Please try again in a moment.",
        });
    }

    // Network failure / request timeout (SDK error with no HTTP status)
    if (status === 500) {
      const isNetworkOrTimeout = /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ESOCKETTIMEOUT|network|timeout/i.test(message);
      if (isNetworkOrTimeout) {
        return res
          .status(503)
          .json({
            success: false,
            message: "Unable to reach the AI service. Please check your network and try again.",
          });
      }
    }

    // Unexpected / generic failure: do not leak internal details
    return res
      .status(500)
      .json({
        success: false,
        message: "AI generation failed. Please try again.",
      });
  }
};
