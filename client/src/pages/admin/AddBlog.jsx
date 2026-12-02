const generateContent = async () => {
  if (!title.trim()) {
    setMessage({
      text: "Enter a blog title/topic first to generate content.",
      type: "error",
    });
    return;
  }

  setMessage({ text: "", type: "" });

  try {
    setLoading(true);

    console.log("Starting AI content generation...");

    const { data } = await axios.post("/api/ai/generate", {
      topic: title.trim(),
    });

    console.log("AI API response:", data);

    if (data.success) {
      setTitle(data.title);
      setSubtitle(data.subTitle || "");
      setCategory(data.category || "Technology");

      if (quillRef.current) {
        quillRef.current.root.innerHTML = data.description;
      }

      setMessage({
        text: "Content generated! Review and edit before publishing.",
        type: "success",
      });
    } else {
      setMessage({
        text: data.message || "AI generation failed.",
        type: "error",
      });
    }
  } catch (error) {
    console.error("========== FRONTEND AI ERROR ==========");
    console.error("Error message:", error.message);
    console.error("HTTP status:", error.response?.status);
    console.error("Backend response:", error.response?.data);
    console.error("Request URL:", error.config?.url);
    console.error("Request base URL:", error.config?.baseURL);
    console.error("========================================");

    const errorMessage =
      error.response?.data?.message ||
      (error.response
        ? `AI request failed with HTTP ${error.response.status}.`
        : error.request
          ? "No response received from the backend. Check the backend service and network."
          : error.message || "Unexpected AI generation error.");

    setMessage({
      text: errorMessage,
      type: "error",
    });
  } finally {
    setLoading(false);
  }
};
