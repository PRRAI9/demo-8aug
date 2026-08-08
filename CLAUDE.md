# CLAUDE.md

Project guidance for Claude Code when working in this repository.

## Tech Stack

- **Backend:** Express.js with TypeScript
- **Frontend:** Vanilla HTML, CSS, and JavaScript — no frontend frameworks (no React, Vue, etc.)
- **Static files:** Served from the `public/` directory

## TypeScript

- Strict mode is mandatory: `"strict": true` in `tsconfig.json`.
- No `any` — use precise types, generics, or `unknown` with narrowing.
- Prefer explicit return types on exported functions.

## Backend (Express.js)

- Use centralized error handling: route handlers pass errors to `next(err)`, and a single error-handling middleware (registered last) formats all error responses.
- Do not send error responses ad hoc from individual route handlers.
- Wrap async route handlers so rejected promises reach the error middleware.

## Logging

- **No `console.log`.** Use a proper logger (or `console.error` only inside the centralized error handler if no logger is set up).

## Frontend

- Plain HTML/CSS/JS only, placed in `public/`.
- **Responsive UI:** layouts must work on mobile and desktop (use flexible layouts, media queries; test at narrow widths).
- **Keyboard accessible:** all interactive elements must be reachable and operable via keyboard — use semantic elements (`<button>`, `<a>`, `<input>`) over clickable `<div>`s, manage focus states, and never remove focus outlines without a visible replacement.
