const path = require("path");
const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 8000);

const requiredEnv = ["KEYFRAME_API_KEY", "KEYFRAME_PERSONA_SLUG", "ELEVEN_AGENT_ID"];

function missingEnvVars() {
  return requiredEnv.filter((name) => !process.env[name]);
}

function hasElevenAuthConfig() {
  return Boolean(process.env.ELEVEN_API_KEY || getStaticSignedUrlIfValid());
}

function getStaticSignedUrlIfValid() {
  const value = process.env.ELEVEN_SIGNED_URL;
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("replace_with_")) return null;
  return trimmed;
}

async function generateElevenSignedUrl(agentId) {
  const staticSignedUrl = getStaticSignedUrlIfValid();
  if (staticSignedUrl) {
    return staticSignedUrl;
  }

  if (!process.env.ELEVEN_API_KEY) {
    throw new Error(
      "Missing ElevenLabs auth. Set ELEVEN_API_KEY for automatic signed URL generation."
    );
  }

  const endpoint = new URL(
    "https://api.elevenlabs.io/v1/convai/conversation/get-signed-url"
  );
  endpoint.searchParams.set("agent_id", agentId);

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "xi-api-key": process.env.ELEVEN_API_KEY,
    },
  });

  const payload = await response.json();
  if (!response.ok) {
    const errorMessage = payload?.detail || payload?.message || "Unknown ElevenLabs error";
    throw new Error(`ElevenLabs signed URL generation failed: ${errorMessage}`);
  }

  if (!payload?.signed_url) {
    throw new Error("ElevenLabs response did not include signed_url");
  }

  return payload.signed_url;
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/config", (_req, res) => {
  const missing = missingEnvVars();
  if (missing.length > 0 || !hasElevenAuthConfig()) {
    return res.status(500).json({
      error: "Missing required environment variables",
      missing: hasElevenAuthConfig() ? missing : [...missing, "ELEVEN_API_KEY or ELEVEN_SIGNED_URL"],
    });
  }

  return res.json({
    ready: true,
    eleven: {
      agent_id: process.env.ELEVEN_AGENT_ID,
      signed_url_mode: process.env.ELEVEN_API_KEY
        ? "auto"
        : getStaticSignedUrlIfValid()
          ? "static"
          : "missing",
    },
  });
});

app.get("/api/voice-agent-details", async (_req, res) => {
  const missing = missingEnvVars();
  if (missing.length > 0 || !hasElevenAuthConfig()) {
    return res.status(500).json({
      error: "Missing required environment variables",
      missing: hasElevenAuthConfig() ? missing : [...missing, "ELEVEN_API_KEY or ELEVEN_SIGNED_URL"],
    });
  }

  try {
    const signedUrl = await generateElevenSignedUrl(process.env.ELEVEN_AGENT_ID);
    return res.json({
      type: "elevenlabs",
      agent_id: process.env.ELEVEN_AGENT_ID,
      signed_url: signedUrl,
    });
  } catch (error) {
    return res.status(502).json({
      error: "Failed to generate ElevenLabs signed URL",
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

app.post("/api/session", async (req, res) => {
  const missing = missingEnvVars();
  if (missing.length > 0) {
    return res.status(500).json({
      error: "Missing required environment variables",
      missing,
    });
  }

  const persona_slug = req.body?.persona_slug || process.env.KEYFRAME_PERSONA_SLUG;

  try {
    const response = await fetch("https://api.keyframelabs.com/v1/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.KEYFRAME_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ persona_slug }),
    });

    const payload = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Failed to create Keyframe session",
        details: payload,
      });
    }

    return res.json(payload);
  } catch (error) {
    return res.status(500).json({
      error: "Unexpected server error while creating Keyframe session",
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  const missing = missingEnvVars();
  console.log(`Demo server listening on http://localhost:${PORT}`);
  if (missing.length > 0) {
    console.warn("Missing required env vars:", missing.join(", "));
  }
  if (!hasElevenAuthConfig()) {
    console.warn("Set ELEVEN_API_KEY (recommended) or ELEVEN_SIGNED_URL.");
  }
});
