
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const MAX_IMAGE_LENGTH = Math.floor(4.5 * 1024 * 1024);
const MAX_MESSAGE_LENGTH = 8000;
const MAX_HISTORY_MESSAGES = 6;
const MAX_HISTORY_CONTENT_LENGTH = 4000;

const allowedOrigins = [
  "https://taviro-ai.vercel.app",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

function isAllowedOrigin(origin) {
  if (allowedOrigins.includes(origin)) {
    return true;
  }

  // Local development servers
  if (
    /^http:\/\/localhost:\d+$/i.test(origin) ||
    /^http:\/\/127\.0\.0\.1:\d+$/i.test(origin)
  ) {
    return true;
  }

  // Taviro AI production and preview deployments
  return /^https:\/\/taviro-ai(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(
    origin
  );
}

app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server requests and health checks.
      if (!origin || isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      console.warn("[CORS] Blocked origin:", origin);
      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "30mb" }));

const apiKey = process.env.OPENAI_API_KEY;

const ai = apiKey
  ? new OpenAI({
      apiKey,
      baseURL: "https://openrouter.ai/api/v1",
      timeout: 60000,
      maxRetries: 1,
    })
  : null;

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
    aiConfigured: Boolean(ai),
  });
});

app.post("/api/chat", async (req, res) => {
  const requestStartedAt = Date.now();

  try {
    if (!ai) {
      return res.status(503).json({
        error: "AI service is not configured. Check the backend environment variables.",
      });
    }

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
      message.length > MAX_MESSAGE_LENGTH ||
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
      .slice(-MAX_HISTORY_MESSAGES)
      .map((item) => ({
        role: item.role,
        content: item.content.slice(
          0,
          MAX_HISTORY_CONTENT_LENGTH
        ),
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
        image_url: {
          url: imageUrl,
        },
      });
    }

    messages.push({
      role: "user",
      content: userContent,
    });

    const model =
      process.env.OPENAI_MODEL || "openai/gpt-4.1-mini";

    const aiStartedAt = Date.now();

    console.log(
      `[Taviro AI] Request started | model=${model} | history=${messages.length - 1} | image=${Boolean(imageUrl)}`
    );

    const completion = await ai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are Taviro AI, a friendly general-purpose assistant. Help with coding, studies, writing, ideas, everyday topics, and uploaded images. Be clear and useful. Be honest if details are unclear.",
        },
        ...messages,
      ],
      max_tokens: 800,
    });

    console.log(
      `[Taviro AI] Model response time: ${Date.now() - aiStartedAt}ms`
    );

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

    console.log(
      `[Taviro AI] Request completed in ${Date.now() - requestStartedAt}ms`
    );

    return res.json({
      reply: normalizedReply,
    });
  } catch (error) {
    console.error("[Taviro AI] Request failed:", {
      message: error?.message || "Unknown error",
      status: error?.status,
      code: error?.code,
      elapsedMs: Date.now() - requestStartedAt,
    });

    const upstreamStatus = Number(error?.status);

    const status =
      upstreamStatus >= 400 && upstreamStatus < 600
        ? upstreamStatus
        : error?.name === "APIConnectionTimeoutError"
          ? 504
          : 502;

    return res.status(status).json({
      error:
        status === 504
          ? "The AI request timed out. Please try again."
          : error?.message || "Unable to get an AI response.",
      status,
      code: error?.code || "unknown",
    });
  }
});

// Handle invalid JSON, oversized requests, and CORS errors.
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

  console.error(
    "[Taviro AI] Request middleware error:",
    error?.message || error
  );

  return res.status(500).json({
    error: "Internal server error.",
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Taviro AI backend running on port ${PORT}`);
  console.log("Health endpoint: /api/health");

  if (!process.env.OPENAI_API_KEY) {
    console.warn(
      "[Taviro AI] OPENAI_API_KEY is missing. AI requests will return 503."
    );
  }
});
