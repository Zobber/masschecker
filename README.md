<div align="center">

<img src="./assets/logo.svg" alt="MassChecker logo" width="84" height="84" />

# MassChecker

**Bulk IP reputation workbench powered by the AbuseIPDB v2 API, built with React, TypeScript, Vite, Tailwind CSS, and Bun.**

[![Version](https://img.shields.io/badge/version-1.0.0-d9411a?style=flat-square)](package.json)
[![Bun](https://img.shields.io/badge/bun-%3E%3D1.5-111110?style=flat-square)](package.json)
[![React](https://img.shields.io/badge/react-18-0284c7?style=flat-square)](package.json)
[![TypeScript](https://img.shields.io/badge/typescript-strict-3178c6?style=flat-square)](tsconfig.app.json)
[![License](https://img.shields.io/badge/license-MIT-5e5b53?style=flat-square)](LICENSE)

[Features](#features) · [Install](#install) · [Scripts](#scripts) · [Security & Production](#security--production) · [Contributing](#contributing)

</div>

<p align="center">
  <img src="./docs/preview.png" alt="MassChecker interface preview" width="860" />
</p>

Built with a two-column analyst workbench layout, zero third-party HTTP libraries (native `fetch`), flash-free light/dark theming, and strict IPv4/IPv6 validation.

> MassChecker is an independent open-source project and is not affiliated with, sponsored by, or endorsed by AbuseIPDB. It requires your own [AbuseIPDB](https://www.abuseipdb.com/) v2 API key.

## Features

| Area                        | Highlights                                                                                                                                                                                                                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Flexible IP Intake**      | Paste raw lists or drop `.txt`, `.csv`, and `.log` files (up to 2 MB). Extracts IPv4 and compressed or port-suffixed IPv6 addresses (`185.220.101.1:443`, `[2001:4860:4860::8888]:443`), deduplicates automatically, and optionally skips private/reserved ranges (RFC 1918, loopback, link-local, CGNAT, ULA). |
| **Configurable Risk Rules** | Classify results by confidence score (`Score >= 75%` malicious, `25-74%` warning, `< 25%` clean) or report volume (`Reports > 100`), switchable live over existing results.                                                                                                                                     |
| **Quota & Resilience**      | Live `X-RateLimit-Remaining` / `X-RateLimit-Limit` readout in the header, `1.5 s` interval between live requests, optional 30-minute `sessionStorage` cache, instant cancellation via `AbortController`, automatic halt on HTTP `429` or `401`, and one-click retry for failed or stopped addresses.            |
| **Sortable Analyst Grid**   | Accessible column sorting (`IP`, `Score`, `Reports`, `Country`, `ISP`, `Last seen`), visual country flags paired with ISO codes, `TOR`, `ALLOW`, and `cache` badges, direct AbuseIPDB lookup links, and one-click copy.                                                                                         |
| **Safe Exports**            | Export to **CSV** (all rows or malicious only) and **JSON**, keeping plain ISO country codes in search/exports and neutralizing CSV formula-injection prefixes (`=`, `+`, `-`, `@`).                                                                                                                            |
| **UI & Accessibility**      | Light and dark themes synced with `prefers-color-scheme` and zero-FOUC boot script, `tabular-nums`, keyboard-scrollable table region, and Forced Colors Mode support.                                                                                                                                           |

## Install

### Requirements

- [Bun](https://bun.sh/) `>= 1.5` (or Node.js `>= 20` for Vite)
- An [AbuseIPDB](https://www.abuseipdb.com/account/api) API key

### Local setup

```bash
git clone https://github.com/Zobber/masschecker.git
cd masschecker
bun install
```

Create a `.env` file in the repository root (never commit it):

```env
VITE_ABUSEIPDB_API_KEY=your_api_key_here
```

Start the development server:

```bash
bun run dev
```

Both `bun run dev` and `bun run preview` proxy `/api/v2` to `https://api.abuseipdb.com` via [vite.config.ts](vite.config.ts).

## Scripts

| Command             | Description                                                   |
| ------------------- | ------------------------------------------------------------- |
| `bun run dev`       | Start the Vite development server with the AbuseIPDB proxy    |
| `bun run build`     | Run `bun check` and build the production bundle with Vite     |
| `bun run preview`   | Preview the production build locally with the `/api/v2` proxy |
| `bun run typecheck` | Type check all TypeScript project references (`bun check`)    |
| `bun run lint`      | Lint JavaScript and TypeScript files (`bun lint --no-script`) |
| `bun run fmt`       | Format project files with Bun                                 |
| `bun run fmt:check` | Verify formatting without modifying files                     |

## Security & Production

- **Do not expose your API key on public static hosts:** environment variables prefixed with `VITE_` are embedded into the client bundle at build time. For shared or public deployments, place a backend reverse proxy or serverless endpoint in front of `/api/v2/check` so the `Key` header is injected server-side.
- **Local / internal usage:** the proxy configured in `vite.config.ts` handles CORS directly when running locally via `bun run dev` or `bun run preview`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup instructions, mandatory quality checks before opening a PR, and issue reporting guidelines.

## License

MIT License. See [LICENSE](LICENSE) for details.
