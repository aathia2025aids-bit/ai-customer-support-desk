# SupportDesk AI

Orbit is a fictional electronics shop. Support agents need one place to find a customer’s earlier messages, assign work and draft consistent answers from the store handbook. This Windows training app keeps both data and inference on the laptop. All example policies, people and orders are fictional.

## Run on this laptop

Open PowerShell in the project directory.

```powershell
Set-Location "$HOME\Documents\intern project"
.\scripts\restart.ps1
.\scripts\check.ps1
```

The launcher starts missing services, starts the two development servers in the background when both ports are free and opens http://localhost:5173. It leaves already running services alone. The API is at http://localhost:3000/api/health. Read .runtime/dev.log and .runtime/errors.log if startup fails. To run in a terminal instead, with dependencies running and ports free, use npm.cmd run dev and stop with Ctrl+C.

## Setup on another Windows machine

1. Install Node with npm, MongoDB Community Server as the MongoDB service, Ollama, and a Redis-compatible server on port 6379. This laptop uses the verified Memurai Developer 4.1.2 files under .runtime/Memurai, launched on loopback. The runtime directory is local and excluded from git. On a new machine install Memurai Developer as a service or start a compatible Redis server first.
2. Start MongoDB, Redis and Ollama. Keep them on loopback. Run the following once from the project root. Skip the copy if you already have an environment file.

```powershell
if (!(Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
ollama pull qwen2.5:3b
ollama pull nomic-embed-text
npm.cmd run setup
npm.cmd run seed
npm.cmd run dev
```

The seed command inserts missing sample records by ticket ID, agent email and FAQ question. It embeds missing or outdated model vectors. Running seed after deliberately removing or renaming examples can restore those examples. Restart does not run seed.

## Architecture

```text
React + Router + Lucide + Tailwind     localhost:5173
            | Axios /api via Vite
Express + Zod                          127.0.0.1:3000
   |-- Mongoose --> MongoDB             27017
   |-- node-redis --> Memurai           6379
   +-- HTTP --> Ollama                 11434
               |-- nomic-embed-text    semantic vectors
               +-- qwen2.5:3b          reply generation
```

- frontend/src/App.jsx handles navigation. pages contains Dashboard, Tickets and Knowledge views. components contains shared UI, hooks loads data and services/api.js wraps Axios.
- backend/src/app.js builds Express. server.js opens the listener. config manages connections, models defines collections, routes maps URLs, controllers handles ticket operations, services implements retrieval and caching, middleware handles errors and utils holds shared checks.
- backend/data/faqs.json supplies demo policies. backend/scripts contains seed and live verification scripts. backend/tests contains Jest and Supertest. Root scripts contains Windows launchers.

## Storage

MongoDB database **ai_customer_support** contains tickets (unique public ID, customer, issue, owner, priority, status, timestamps), messages (ticket ObjectId, sender, content and AI flag), agents (name, email, role and availability), faqs (question, answer, source and vector), and ailogs (query, sources, model, answer, elapsed time and cache flag). Ticket references in messages and logs are internal ObjectIds. URLs use the human-readable SD identifier. Indexes cover ticket ID, status, priority, search text and message references. The small demo uses escaped substring matching for partial names, IDs and message history.

## API reference

All paths start with /api. Send JSON. Errors contain an error field. Creates return 201, successful deletes return 204.

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | /tickets | List or create. Supply customerName, customerEmail, subject, description, category and priority. assignedTo is an agent name or empty. |
| GET, PATCH, DELETE | /tickets/:id | Read, change fields or delete with conversation |
| GET, POST | /tickets/:id/messages | List by time or append a message with optional senderType, senderName and aiGenerated |
| POST | /ai/ask | Send a query string in the JSON query field |
| POST | /ai/suggest-reply/:ticketId | Create a reviewable draft without sending |
| GET, POST | /faqs | List or create with question, answer, category and optional source and title |
| PATCH, DELETE | /faqs/:id | Edit and embed again, or remove |
| POST | /faqs/reindex | Regenerate all FAQ vectors |
| GET | /agents | Available directory |
| GET | /dashboard/stats | Totals and recent tickets |
| GET | /health | Database pings, server and model availability and index count |
| GET | /cache/stats | Redis connectivity and per-process read counters |

List parameters include search, status, priority, category, assignedTo, page and limit (up to 100). Example at http://localhost:3000/api/tickets?status=Open&page=1 . Results contain items, total and page.

## From question to answer

1. Nomic embeds FAQ questions and answers with a document prefix. MongoDB stores vectors. A query uses a query prefix.
2. The server normalizes the query and hashes the ordered FAQ revisions into a knowledge version. A reply key includes model, ticket identity, ticket update time and recent messages. The general assistant treats each question independently.
3. On an answer miss, retrieve cached sources or calculate cosine similarity over stored vectors. Keep up to three at or above MIN_SCORE (default 0.52) within 0.11 of the top match. These scores indicate relatedness only.
4. Qwen receives the question, context and selected evidence as untrusted data. The prompt asks for escalation when evidence is insufficient. Temperature is 0.2, context 4096 tokens and generation is limited to 300 tokens. A cold model may take longer. Each Ollama inference request times out after 120 seconds.
5. Return answer, sources with scores, model, cached and responseTimeMs. Record the interaction in MongoDB. Only Save reply adds a conversation message.

## Redis and verification

Keys start with support and the database name. Dashboard stats expire in 60 seconds, ticket details in 120, retrieval in 600 and answers in 900. Ticket and message writes evict detail and dashboard keys. Changing FAQ revisions makes prior retrieval and answer keys unreachable until they expire. Redis failures allow database reads to continue. Counters reset with Express. A MISS may also mean cache unavailable, so check System Status.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run smoke
```

Jest imports Express without starting a server. The tests need real MongoDB and Redis, use a random support_test database and mock Ollama. Only that generated database is dropped. The live smoke command requires the running app, creates a temporary ticket and policy, checks Redis and Mongo reconnects, calls both models and removes the test ticket and policy. AI logs remain. Run it on demo data only. The production frontend build goes to frontend/dist and needs a separate /api reverse proxy if served outside Vite.

## Boundaries

This is a single-user localhost demo without authentication, email delivery or production access controls. Keep it off public networks. Use fictional data. Logs and cached replies may contain conversation text even after a ticket is deleted. Review sources before saving because models can misread policies. The first version uses linear vector scans and short conversation context. Memurai Developer is intended for development and may need restarting. If the Windows MongoDB service is stopped, starting it can require administrator permissions. The launcher assumes the default ports and will not terminate unrelated processes.
