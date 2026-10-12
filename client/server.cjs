
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const MAX_IMAGE_LENGTH = 4.5 * 1024 * 1024;

// Allowed frontend origins
const allowedOrigins = [
  "https://taviro-ai.vercel.app",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

// Permit Vercel preview URLs for this project.
const isAllowedOrigin = (origin) => {
  if (allowedOrigins.includes(origin)) return true;

  // Local Vite development servers
  if (
    /^http:\/\/localhost:\d+$/.test(origin) ||
    /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)
  ) {
    return true;
  }

  // Taviro AI Vercel deployment/preview URLs
  if (
    /^https:\/\/taviro-ai(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)
  ) {
    return true;
  }

  return false;
};

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header, such as health checks
      if (!origin) return callback(null, true);

      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      console.warn("CORS blocked origin:", origin);
      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "30mb" }));

// OpenRouter uses the OpenAI-compatible API.
const ai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

app.get("/", (_req, res) => {
  res.json({
    name: "Taviro AI Backend",
    status: "running",
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    message: "Taviro AI backend is running",
  });
});

app.post("/api/chat", async (req, res) => {
  console.log("CHAT ROUTE REACHED");

  try {
    const {
      message,
      history = [],
      image = null,
    } = req.body || {};

    if (
      typeof message !== "string" ||
      (!message.trim() && !image)
    ) {
      return res.status(400).json({
        error: "Message or image is required.",
      });
    }

    if (
      message.length > 8000 ||
      !Array.isArray(history)
    ) {
      return res.status(400).json({
        error: "Invalid request.",
      });
    }

    let imageUrl = null;

    if (image !== null) {
      if (
        typeof image !== "string" ||
        image.length > MAX_IMAGE_LENGTH
      ) {
        return res.status(413).json({
          error: "Image is too large. Please choose a smaller image.",
        });
      }

      const imageMatch = image.match(
        /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/
      );

      if (!imageMatch) {
        return res.status(400).json({
          error: "Unsupported image. Use JPG, PNG, WEBP, or GIF.",
        });
      }

      imageUrl = image;
    }

    const messages = history
      .filter(
        (item) =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
      )
      .slice(-10)
      .map((item) => ({
        role: item.role,
        content: item.content.slice(0, 8000),
      }));

    const userContent = [
      {
        type: "text",
        text:
          message.trim() ||
          "Describe this image and help me understand it.",
      },
    ];

    if (imageUrl) {
      userContent.push({
        type: "image_url",
        image_url: { url: imageUrl },
      });
    }

    messages.push({
      role: "user",
      content: userContent,
    });

    const model =
      process.env.OPENAI_MODEL || "openai/gpt-4.1-mini";

    const completion = await ai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are Taviro AI, a friendly general-purpose assistant. Help with coding, studies, writing, ideas, everyday topics, and uploaded images. Be honest if details are unclear.",
        },
        ...messages,
      ],
      max_tokens: 1200,
    });

    const reply = completion.choices?.[0]?.message?.content;

    const normalizedReply =
      typeof reply === "string"
        ? reply
        : Array.isArray(reply)
          ? reply
              .filter((part) => part.type === "text")
              .map((part) => part.text)
              .join("\n")
          : "";

    if (!normalizedReply.trim()) {
      return res.status(502).json({
        error: "AI returned an empty reply. Check the configured model.",
      });
    }

    return res.json({ reply: normalizedReply });
  } catch (error) {
    console.error("AI error:", error.message || error);
    console.error("Status:", error.status);
    console.error("Code:", error.code);

    const status =
      Number(error.status) >= 400 &&
      Number(error.status) < 600
        ? Number(error.status)
        : 500;

    return res.status(status).json({
      error: error.message || "Unknown AI error",
      status,
      code: error.code || "unknown",
    });
  }
});

// Handle invalid JSON, oversized requests and CORS errors.
app.use((error, _req, res, _next) => {
  if (
    error?.type === "entity.too.large" ||
    error?.status === 413
  ) {
    return res.status(413).json({
      error: "Request too large. Please choose a smaller image.",
    });
  }

  if (error?.message === "Origin not allowed by CORS") {
    return res.status(403).json({
      error: "This frontend origin is not allowed by CORS.",
    });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({
      error: "Invalid JSON request.",
    });
  }

  console.error("Request error:", error?.message || error);

  return res.status(500).json({
    error: "Internal server error.",
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Taviro AI backend running on port ${PORT}`);
  console.log("Health endpoint: /api/health");
});
