# ratemy.music

Sunset-themed twin app to **ratemyvideo.xyz** built with Next.js App Router for **pre-release music feedback**, **audio uploads** (`.mp3`, `.wav`, `.flac`, `.m4a`, `.ogg`), **YouTube / YouTube Music links**, **cover art A/B tests**, **DAW marker CSV exports**, and **Solana / Base / Ethereum USDC listener bounties**.

Canonical public origin is **`https://ratemy.music`** (`www.ratemy.music` permanently 301-redirects to `https://ratemy.music`).

## Shared Privy App ID (Recommended for Twin Apps)

`ratemy.music` is configured to **share the same Privy App ID** as `ratemyvideo.xyz` / Streamy so artists and listeners keep the exact same embedded Ethereum & Solana wallets and USDC balances across both sites:

1. In your existing Privy Dashboard, add `https://ratemy.music`, `https://www.ratemy.music`, and any Vercel preview domains to **Allowed Origins** and OAuth redirect URLs.
2. *(Optional)* Rename the Privy app display name to an umbrella brand like **RateMy** so email OTPs and OAuth consent screens fit both apps.
3. Reuse `NEXT_PUBLIC_PRIVY_APP_ID` and `PRIVY_APP_SECRET` in this project's `.env.local` and Vercel environment variables. `components/AppProviders.jsx` overrides the modal `accentColor` to sunset rose-coral (`#d94664`) independently for `ratemy.music`.

## Infrastructure Isolation (`rmm_*`)

Even when sharing Neon Postgres, Vercel Blob, or Privy with `ratemyvideo.xyz`, all state in `ratemy.music` is namespaced cleanly:

- Postgres tables & indexes: `rmm_*`
- Signed session cookie & token type: `rmm_session`
- Private one-time access codes: `RMM-XXXX-XXXX` (cookie `rmm_unlock_*`)
- Vercel Blob upload prefix: `rmm/<userId>/...`
- Canonical share links & Comment Protocol targets: `https://ratemy.music/tracks/[id]` (app ID `ratemymusic`)
- Music review rubric dimensions: `hook`, `mix`, `melody`, `vibe`, `replay`

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and `/dashboard`.

## Environment

Copy `.env.example` to `.env.local`. Important variables:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Shared Privy client app ID (same as RateMyVideo/Streamy) |
| `PRIVY_APP_SECRET` | Server token verification |
| `REQUIRE_PRIVY_SERVER_VERIFICATION` | Set `true` in production when secret is set |
| `SESSION_SECRET` | HMAC for `rmm_session` cookie (min 32 random chars) |
| `DATABASE_URL` | Postgres (Neon). Tables use `rmm_*` prefix so the DB can be shared safely |
| `BLOB_READ_WRITE_TOKEN` | Required for real audio uploads (`.mp3`, `.wav`, `.flac`, `.m4a`, `.ogg`) |
| `RMM_ADMIN_PRIVY_USER_IDS` | Comma-separated Privy user IDs allowed to open `/admin` |
| `NEXT_PUBLIC_RMM_PUBLIC_ORIGIN` | Canonical origin (`https://ratemy.music`) |
| `NEXT_PUBLIC_RMM_COMMENT_PROTOCOL_APP_ID` | Comment Protocol app ID (`ratemymusic`) |

## Build, Test & Smoke Checks

```bash
npm test
npm run lint
npm run build
npm run smoke -- http://127.0.0.1:3000
```

`GET /api/health` returns JSON with `"stack":"nextjs"` and `"service":"ratemy-music"`.
