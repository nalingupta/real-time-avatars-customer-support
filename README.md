# Keyframe + ElevenLabs One-Click Demo

This project runs a local demo where clicking the avatar starts the Keyframe call, and clicking it again ends the call.

## Architecture

- `server.js`: local Express server
  - Serves the web UI
  - Keeps your Keyframe API key on the server
  - Creates ephemeral Keyframe sessions at `POST /api/session`
  - Generates ElevenLabs signed URLs server-side at `GET /api/voice-agent-details`
  - Returns readiness/config state at `GET /api/config`
- `public/index.html`: single-page demo app
  - Uses `@keyframelabs/elements` from ESM
  - One-click connect/disconnect on avatar click

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` from `.env.example` and fill in your real values:
   - `KEYFRAME_API_KEY`
   - `KEYFRAME_PERSONA_SLUG`
   - `ELEVEN_AGENT_ID`
   - `ELEVEN_API_KEY`
3. Start the demo:
   ```bash
   npm run dev
   ```
4. Open:
   - `http://localhost:8000`

## Demo behavior

- Click avatar once -> starts call
- Click avatar again -> ends call

Mic permission is requested by the browser when the call starts.

## ElevenLabs signed URL automation

This demo automatically generates a fresh ElevenLabs signed URL on each connection attempt using:

- `ELEVEN_API_KEY` (server only)
- `ELEVEN_AGENT_ID`

That means no manual signed URL copy/paste is needed during the demo.

Reference: [ElevenLabs signed URL docs](https://elevenlabs.io/docs/eleven-agents/customization/authentication#using-signed-urls)
