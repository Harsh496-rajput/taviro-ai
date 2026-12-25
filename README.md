# Taviro AI

A personal AI chat application with React, Vite, an Express API and Supabase authentication. The application demonstrates an AI chat interface, image attachments, conversation history and model integration.

## Features

- Email/password authentication and session handling via Supabase
- Conversation history stored in local browser storage
- Text conversations and image input (compressed before upload)
- Markdown rendering and light/dark theme
- OpenRouter model access through a server-side Express endpoint

## System architecture

```mermaid
flowchart TD
    N0["React chat interface"] --> N1
    N1["Supabase authentication / local chat history"] --> N2
    N2["Express API /api/chat"] --> N3
    N3["OpenRouter compatible model endpoint"] --> N4
    N4["Assistant response displayed in React"]
```

## Chat request flow

```mermaid
sequenceDiagram
    participant User
    participant UI as React frontend
    participant Auth as Supabase
    participant API as Express
    participant Model as OpenRouter
    User->>Auth: Sign in
    Auth-->>UI: Authentication session
    User->>UI: Send message or image
    UI->>UI: Prepare image and conversation
    UI->>API: POST /api/chat
    API->>Model: Model request
    Model-->>API: AI response
    API-->>UI: Return response or error
    UI->>UI: Render reply and update local history
```

## Technology stack

React, Vite, JavaScript, Express, OpenAI-compatible SDK, OpenRouter, Supabase Auth, React Markdown.

## Local setup

```bash
git clone https://github.com/Harsh496-rajput/taviro-ai.git
cd taviro-ai/client
npm ci
```

Create a local `.env` inside `client` and use your own values:

```dotenv
VITE_SUPABASE_URL=your_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_public_key
OPENAI_API_KEY=your_openrouter_api_key
OPENAI_MODEL=your_available_openrouter_model
PORT=3001
FRONTEND_URL=http://localhost:5173
```

The server variable is named OPENAI_API_KEY in the existing source but the configured provider base URL is OpenRouter. Never expose the private model API key in the client or commit `.env`.

For a completely local setup, change the existing hardcoded API_URL in `client/src/App.jsx` to `http://localhost:3001/api/chat` in your local checkout. Start the two services in separate terminals:

```bash
npm start
```

```bash
npm run dev
```

Open the URL printed by Vite. Supply valid Supabase credentials and a supported model to exercise authentication and chat. Production uses the configured hosted API endpoint.

## Project structure

```text
taviro-ai/
└── client/
    ├── src/App.jsx
    ├── src/AuthPage.jsx
    ├── supabaseClient.js
    ├── server.cjs
    ├── package.json
    └── vite.config.js
```

## Verification checklist

- [ ] Configure local auth and sign in/out with test credentials
- [ ] Send a text prompt and verify response and error states
- [ ] Attach a non-sensitive image
- [ ] Refresh and verify local conversation history
- [ ] Run npm run build and npm run lint

## Limitations

Chat history is stored in the browser, not a shared private cloud history database. Image and model requests transit the server and external provider; avoid sending sensitive content. The deployed frontend currently uses a hardcoded hosted API URL. Review server-side access enforcement, quotas and privacy before a public multi-user rollout. The documentation update does not claim production credentials or automated integration tests were verified.

[Live frontend](https://taviro-ai.vercel.app/) · [Developer portfolio](https://www.harshrajportfolio.in/)

## Privacy and API access

The chat server verifies the Bearer session with the fixed Supabase project before parsing chat content. The frontend supplies its session access token. `client/auth-public.json` contains only the already-public project URL and publishable key; it is not an admin credential. For another project, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the backend and matching `VITE_` variables on the frontend. Never use a service-role/secret key in the client.

Model quotas are 10 requests/minute and 100/hour per verified user, plus 300/hour across this server process. Authentication verification is capped at 120 requests/minute per process. Quotas reset on restart and are not shared across replicas; configure provider spend caps and a shared rate-limit store before scaling.

Temporary chat is memory-only. Saved history retains text without image previews. Sign out clears this account’s local history; Clear chats deletes it explicitly. Local deletion does not erase provider/hosting records. The in-app Privacy disclosure explains external processing.

Validation: `cd client && npm ci && npm test && npm run build`. Render should redeploy the same commit as the frontend; check `/api/health` reports `securityRevision: 2026-12-auth1`, then verify an unauthenticated chat POST returns 401.

## 3D workspace (December 2026)

- Responsive login and workspace with an animated canvas intelligence core, light/dark themes and reduced-motion support.
- Guided tools for writing, coding, learning, image analysis, research, planning, image-prompt writing and summarizing pasted transcripts/documents.
- Chat history and temporary mode use the original storage semantics; export an open conversation as a text file, or stop an in-flight request.
- Free offline Design Studio creates customizable poster PNGs in the browser. It is a template-based canvas editor, not a generative image model; it calls no image service or additional API.
- Existing Supabase Auth, configured OpenRouter chat model, web-search integration, CORS, authorization, provider credentials, rate limits and backend endpoints are unchanged. OAuth providers are shown as enabled only when the existing project reports them enabled.
