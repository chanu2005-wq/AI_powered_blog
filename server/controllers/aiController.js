const MODEL = "antdigital/lingdt-decision-fast-1.0:free";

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

    // 2. Validate OpenRouter API key
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      console.error("OPENROUTER_API_KEY is missing.");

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

    // 4. Call OpenRouter API
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
        signal: AbortSignal.timeout(60000),
      },
    );

    const data = await response.json();

    // 5. Handle API errors
    if (!response.ok) {
      const apiMessage = data.error?.message || "Unknown OpenRouter API error";

      console.error("OPENROUTER API ERROR:", {
        status: response.status,
        message: apiMessage,
      });

      if (response.status === 401) {
        return res.status(401).json({
          success: false,
          message: "OpenRouter authentication failed. Check your API key.",
        });
      }

      if (response.status === 403) {
        return res.status(403).json({
          success: false,
          message: "OpenRouter API permission denied.",
        });
      }

      if (response.status === 429) {
        return res.status(429).json({
          success: false,
          message: "OpenRouter rate limit exceeded. Try again later.",
        });
      }

      if (response.status === 408 || response.status === 504) {
        return res.status(504).json({
          success: false,
          message: "AI request timed out. Please try again.",
        });
      }

      if (response.status >= 500) {
        return res.status(503).json({
          success: false,
          message: "AI service is temporarily unavailable.",
        });
      }

      return res.status(502).json({
        success: false,
        message: apiMessage,
      });
    }

    // 6. Extract generated content
    const generatedText = data.choices?.[0]?.message?.content?.trim();

    if (!generatedText) {
      console.error("OpenRouter returned:", data);

      return res.status(502).json({
        success: false,
        message: "OpenRouter returned an empty response.",
      });
    }

    // 7. Clean generated JSON
    const jsonString = generatedText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    let parsed;

    try {
      parsed = JSON.parse(jsonString);
    } catch (error) {
      console.error("OpenRouter JSON parsing error:", error.message);

      return res.status(502).json({
        success: false,
        message: "AI returned an invalid JSON response.",
      });
    }

    // 8. Validate blog fields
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

    // 9. Return generated blog to frontend
    return res.status(200).json({
      success: true,
      title,
      subTitle: typeof subTitle === "string" ? subTitle : "",
      description,
      category,
    });
  } catch (error) {
    console.error("========== OPENROUTER ERROR ==========");
    console.error("Name:", error?.name);
    console.error("Message:", error?.message);
    console.error("======================================");

    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      return res.status(504).json({
        success: false,
        message: "AI request timed out. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "AI generation failed. Please try again.",
    });
  }
};
