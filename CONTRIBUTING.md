# Contributing

Thank you for contributing to MassChecker. Follow these guidelines to keep the project clean, consistent, and easy to maintain.

## Prerequisites

- [Bun](https://bun.sh/) 1.5+
- An AbuseIPDB API key for testing live requests

## Local Setup

1. Fork the repository and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/masschecker.git
   cd masschecker
   ```
2. Install dependencies:
   ```bash
   bun install
   ```
3. Configure environment variables in a local `.env` file (never commit `.env`):
   ```env
   VITE_ABUSEIPDB_API_KEY=your_api_key_here
   ```
4. Start the dev server:
   ```bash
   bun run dev
   ```

## Before Opening a Pull Request

Run all checks and confirm they exit with status `0`:

```bash
bun run typecheck
bun run lint
bun run fmt:check
bun run build
```

## Commit and PR Guidelines

- Keep changes focused on a single problem or feature.
- Do not commit secrets, API keys, `.env` files, or build artifacts (`dist/`).
- Use clear commit messages (Conventional Commits recommended, for example `fix: preserve API error status` or `docs: update setup instructions`).
- Describe what changed, why it changed, and how you verified it.

## Reporting Issues

Include:

- A clear description of the bug or feature request
- Steps to reproduce
- Browser, OS, and Bun versions
- Relevant console output (redact any API keys)
