import main from "../configs/gemini.js";

export const generateBlogContent = async (req, res) => {
  try {
    const { topic } = req.body;

    // 1. Validate topic
    if (typeof topic !== "string" || topic.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Topic is required (minimum 3 characters).",
      });
    }

    // 2. Validate API key
    if (!process.env.GEMINI_API_KEY) {
      console.error("GEMINI_API_KEY is missing.");

      return res.status(500).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    // 3. Prepare prompt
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

    // 4. Generate content using Gemini
    const generatedText = await main(prompt);

    // 5. Clean generated JSON
    const jsonString = generatedText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    let parsed;

    try {
      parsed = JSON.parse(jsonString);
    } catch (error) {
      console.error("JSON parsing error:", error.message);

      return res.status(502).json({
        success: false,
        message: "AI returned an invalid JSON response.",
      });
    }

    // 6. Validate generated fields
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
        message: "AI response is missing required blog fields.",
      });
    }

    // 7. Send response to frontend
    return res.status(200).json({
      success: true,
      title,
      subTitle: typeof subTitle === "string" ? subTitle : "",
      description,
      category,
    });
  } catch (error) {
    console.error("GEMINI ERROR:", {
      name: error?.name,
      message: error?.message,
      status: error?.status,
      statusCode: error?.statusCode,
    });

    const status = error?.status || error?.statusCode || 500;
    const message = error?.message || "Unknown AI error";

    // Invalid / missing API key (do not expose the key or raw error text)
    if (
      status === 401 ||
      status === 403 ||
      message.includes("API_KEY_INVALID") ||
      message.includes("API key") ||
      message.includes("authentication")
    ) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid Gemini API key" });
    }

    // Permission denied
    if (
      status === 403 ||
      message.includes("permission") ||
      message.includes("PERMISSION_DENIED")
    ) {
      return res
        .status(403)
        .json({
          success: false,
          message: "AI service permission denied.",
        });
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

    // Service unavailable / temporary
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
          message: "AI service is temporarily unavailable. Please try again later.",
        });
    }

    // Request timeout
    if (status === 408 || status === 504) {
      return res
        .status(504)
        .json({
          success: false,
          message: "AI request timed out. Please try again.",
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
