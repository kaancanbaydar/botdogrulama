# CodderDragon Discord Verification Bot

A small Express server that provides every HTTP endpoint a Discord application needs for member verification: an interactions endpoint for slash commands and buttons, a Linked Roles verification flow, and hosted Terms of Service and Privacy Policy pages.

> The bot's in-server messages and legal pages are in Turkish because it serves a Turkish community. Code and documentation are in English.

## Features

- **Interactions endpoint** with request signature verification (`discord-interactions`)
  - `/dogrula` – verifies the member (ephemeral reply)
  - `/bilgi` – shows bot info
  - `verify_button` component and modal submit handling
- **Linked Roles** OAuth2 flow that writes `verified` and `joined_at` metadata to the user's role connection, with CSRF-protected `state` validation
- **Terms of Service** and **Privacy Policy** pages served from `/terms` and `/privacy`
- Static copies of the pages at the repository root so they can also be served by GitHub Pages
- No database: nothing is stored server-side

## Endpoints

| Path | Method | Purpose |
|---|---|---|
| `/interactions` | POST | Receives Discord interactions (PING, slash commands, components, modals) |
| `/linked-role` | GET | Starts the Linked Roles OAuth2 flow |
| `/linked-role/callback` | GET | OAuth2 callback, validates `state` and updates role connection metadata |
| `/terms` | GET | Terms of Service page |
| `/privacy` | GET | Privacy Policy page |
| `/` | GET | Landing page |

## Requirements

- Node.js 18 or newer (uses the built-in `fetch`)
- A Discord application from the [Developer Portal](https://discord.com/developers/applications)
- A public HTTPS URL for the server (a hosting provider, or a tunnel such as `cloudflared` for local testing)

## Installation

```bash
git clone https://github.com/kaancanbaydar/discord-verification-bot.git
cd discord-verification-bot
npm install
cp .env.example .env
```

Fill in `.env`:

| Variable | Where to find it |
|---|---|
| `DISCORD_APP_ID` | General Information → Application ID |
| `DISCORD_PUBLIC_KEY` | General Information → Public Key |
| `DISCORD_BOT_TOKEN` | Bot → Reset Token |
| `DISCORD_CLIENT_SECRET` | OAuth2 → Client Secret |
| `PORT` | Port the server listens on (default `3000`) |
| `BASE_URL` | Public HTTPS URL of your deployment |
| `DISCORD_REDIRECT_URI` | `BASE_URL` + `/linked-role/callback` (optional, this is the default) |

## Usage

Start the server:

```bash
npm start        # production
npm run dev      # restarts automatically on file changes
```

Register the Linked Roles metadata schema once per application:

```bash
npm run register
```

## Discord Developer Portal setup

After deploying, enter these URLs in your application settings:

| Setting | Value |
|---|---|
| General Information → Interactions Endpoint URL | `https://your-domain.com/interactions` |
| General Information → Linked Roles Verification URL | `https://your-domain.com/linked-role` |
| General Information → Terms of Service URL | `https://your-domain.com/terms` |
| General Information → Privacy Policy URL | `https://your-domain.com/privacy` |
| OAuth2 → Redirects | `https://your-domain.com/linked-role/callback` |

Discord sends a PING to the interactions URL when you save it; the server must be running for the save to succeed.

## Deployment

Any Node.js host works. Set the environment variables from `.env` in the host's dashboard.

- **Railway:** New Project → Deploy from GitHub repo → add variables → deploy.
- **Render:** New Web Service → select the repo → Build `npm install`, Start `npm start` → add variables.
- **Your own VPS:** run with a process manager such as `pm2 start server.js --name verify-bot` behind an HTTPS reverse proxy (Caddy or Nginx).

## Project Structure

```
.
├── server.js               # Express server with all endpoints
├── register-metadata.js    # One-time Linked Roles metadata registration
├── package.json
├── .env.example            # Environment variable template
├── public/                 # Pages served by the Express server
│   ├── index.html
│   ├── terms.html
│   └── privacy.html
├── index.html              # Same pages at the root for GitHub Pages
├── terms.html
└── privacy.html
```

## License

[MIT](LICENSE) © 2026 Kaan Can Baydar
