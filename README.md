# Chess Realtime — Technical Test

Professional README for the project.

---

## Project Overview

Chess Realtime is a minimal full-stack chess demo built as a technical test. It demonstrates:

- Real-time multiplayer synchronization using WebSockets.
- Persistent move history and resume/replay after reconnects.
- Basic move validation and duplicate-move protection.
- Simple JWT-based authentication for player identity.
- A responsive Angular frontend with timer persistence across refresh.

The application is intentionally small and opinionated to focus on real-time flows and recoverability.

---

## Tech Stack

- Backend: Java 21, Spring Boot (Spring Framework 7.x), Spring Security, Spring Data JPA, H2 (dev), JWT (jjwt)
- Frontend: Angular (standalone components & signals), TypeScript, RxJS
- Dev & Infra: Docker, Docker Compose

---

## Repository Layout

- `backend/` — Spring Boot application
  - `src/main/java/com/example/backend` — backend sources
  - `pom.xml`, `mvnw` — Maven wrapper and build config
  - `docker/Dockerfile` — backend Dockerfile used by Compose
- `frontend/` — Angular SPA
  - `src/` — Angular code
  - `package.json` — frontend dependencies and scripts
  - `docker/Dockerfile` — frontend build Dockerfile
- `docker-compose.yml` — orchestration to build & run the stack

---

## Key Features & Message Shapes

- WebSocket messages are JSON objects carrying a `type` field. Examples:

  - Client -> Server
    - `init`: { type: 'init', token: string, resumeGameId?: number, lastMoveNumber?: number }
    - `move`: { type: 'move', gameId: number, from: 'e2', to: 'e4', piece: 'P' }
    - `resumeRequest`: { type: 'resumeRequest', gameId: number, lastMoveNumber: number }

  - Server -> Client
    - `gameStart`: { type: 'gameStart', gameId: number, white: string, black: string }
    - `move`: { type: 'move', gameId: number, from: string, to: string, moveNumber: number, piece: string }
    - `resume`: { type: 'resume', gameId: number, moves: Array<Move> }
    - `resumeError`: { type: 'resumeError', gameId: number, reason: string }
    - `moveResult`: { type: 'moveResult', accepted: boolean, reason?: string }

- REST endpoints (examples):
  - `GET /api/games/{id}/moves` — returns persisted move list for a game
  - `GET /api/games/{id}` — returns basic game metadata (white, black, status)

---

## Local Development (no Docker)

Prerequisites:
- Java 21
- Maven
- Node.js 18+ and npm

1. Start the backend (from project root):

```bash
cd backend
./mvnw spring-boot:run
```

Backend runs on `http://localhost:8080` by default.

2. Start the frontend:

```bash
cd frontend
npm install
npm run start
```

Frontend dev server typically runs on `http://localhost:4200`.

3. Open two browsers (or an incognito window) to act as two players. Use the UI to login and invite.

---

## Docker / Docker Compose (recommended)

Building and running both services with Docker Compose is convenient and reproducible.

From the project root:

```bash
# Build images and start both services in background
docker compose up --build -d

# View backend logs
docker logs --tail 200 -f $(docker ps -qf "name=technical_test-backend-1")

# View frontend logs
docker logs --tail 200 -f $(docker ps -qf "name=technical_test-frontend-1")
```

Notes:
- The frontend Dockerfile builds the Angular production bundle. If the build fails due to TypeScript AOT rules, the codebase needs small index-signature access fixes (already applied).
- The backend is configured for an in-memory H2 DB for quick testing. Data will not persist between container restarts.

---

## Configuration & Environment

- Backend configuration: `backend/src/main/resources/application.properties`
  - You can configure database URL and security settings there.

- JWT: The app uses JWT for identifying users on the WebSocket channel. In dev the JWT parsing is permissive; replace with a secure provider for production.

---

## Troubleshooting & Common Issues

- Angular build TS4111 errors (AOT):
  - Cause: accessing properties on objects with index signatures using dot notation.
  - Fix: convert dot access (`m.accepted`) to bracket access (`m['accepted']`) or add proper typings.

- WebSocket resume race:
  - The client may receive server-initiated resume data before it reconstructs local state. The app includes a client-driven `resumeRequest` after local rebuild to ensure missing moves are requested reliably.

- Presence/token mapping issues after refresh:
  - By default presence is tracked by token. If refresh issues occur, consider using a short-lived client session id persisted to `localStorage` to stabilize mapping across reconnects.

---

## Testing

- Manual testing: open two clients, create an invite, and play moves. Refresh one client mid-game and verify it resumes and receives missing moves.
- Automated tests: the repo contains a basic backend test scaffold (`backend/src/test/java/...`). Extend tests to assert move persistence and resume behavior.

---

## Contributing

This is a technical test codebase — small, focused, and intentionally simple. If you iterate on it:

- Keep changes minimal and focused on the feature being implemented.
- Add tests for backend persistence and resume behavior when you change server logic.
- Use the same code style and conventions used in this repo.

---

## Next Improvements (ideas)

- Use a persistent DB (Postgres) to preserve games between restarts.
- Harden WebSocket auth (validate token signature and expiry strictly).
- Add robust move validation with a chess rules engine.
- Add automated e2e tests for multi-client scenarios (Cypress / Playwright).

---

If you want, I can also add a short `MAKE` or `scripts/` helper to simplify common local tasks (start/stop/logs). Would you like that?