# SupportDesk AI

SupportDesk AI is an internship capstone for agents at Orbit, a fictional electronics store. An agent can search ticket and conversation history, assign work, update a ticket and draft a reply using the store handbook. Each AI suggestion includes the retrieved FAQ passages so the agent can check the policy and edit the answer before saving it to the conversation.

## Technology stack and architecture

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Frontend | React, Vite, React Router, Tailwind CSS, Axios and Lucide | Dashboard, searchable ticket queue, conversations, AI Assistant, knowledge base and system status |
| API | Node.js, Express, Zod and Mongoose | Validate requests, manage records and enforce demo access |
| Storage | MongoDB | Persist tickets, messages, agents, FAQs, vectors and AI interaction logs |
| Cache | Redis with the official Node client | Cache ticket details, dashboard totals, FAQ retrieval and generated replies |
| Inference | Cloudflare Workers AI for the deployment blueprint, with an Ollama adapter for compatible endpoints | Embed documents and queries, then generate a reply from retrieved evidence |
| Tests | Jest and Supertest | Exercise API behavior, access control, caching and inference contracts |

```text
Browser → React frontend (Vercel) → Express API (Render)
                                      ├─ MongoDB Atlas
                                      ├─ Upstash Redis over TLS
                                      └─ Inference provider
```

The diagram describes the deployment configuration in this repository. The capstone was also demonstrated with local MongoDB, Memurai and Ollama. Credentials, customer databases and model binaries are provisioned separately.

## How a reply is generated

1. Embed the FAQ questions and answers and store their vectors and model name in MongoDB.
2. Embed the customer question, calculate cosine similarity and select up to three relevant FAQs that pass the retrieval thresholds.
3. Give the language model the question, relevant ticket context and FAQ passages. Return the draft, sources, similarity scores, model, elapsed time and cache status.
4. Save a conversation message when the agent approves the reply. Ticket changes invalidate cached details. FAQ revisions change the cache keys for future retrievals and answers.

## Setup

Install a supported Node.js LTS release with npm. Run the following from the repository root.

```sh
git clone https://github.com/aathia2025aids-bit/ai-customer-support-desk.git
cd ai-customer-support-desk
npm ci
```

**Backend.** Use the settings in `render.yaml` to deploy the backend from the repository root. Provision an isolated Atlas database and an Upstash Redis database. Enter the server secrets in Render's environment settings using `backend/.env.example` as the checklist. Set the exact HTTPS frontend origin and a random demo password. The blueprint selects Cloudflare Llama 3.1 8B for generation and BGE Small with 384-dimensional vectors for retrieval. On the initial empty application database, run `npm run seed` with the server environment configured. Start the API with `npm start --workspace backend`.

**Frontend.** Set the Vercel project root to `frontend`, use the Vite preset and set `VITE_API_URL` to the deployed HTTPS Render origin followed by `/api`. Build with `npm run build` and serve `dist`. The browser receives only the API URL. The deployment guide covers database permissions, secret configuration, seeding and service verification. [Deployment guide](DEPLOYMENT_GUIDE.md)

## Testing

Start dedicated test services on the loopback interface with MongoDB on port **27387** and Redis or Memurai on port **6387**. From the repository root, run:

```sh
npm test
```

Supertest imports Express directly. The suite creates a randomly named MongoDB test database and uses a separate Redis namespace. It covers ticket creation, validation, search, status changes, messages, FAQ updates, cache invalidation, AI error handling, session checks and request limits. Provider tests use simulated inference responses. To verify live inference, ask a policy question through the running app, inspect the retrieved passages, then repeat the question and check for a cache hit.

For a production build check, set `VITE_API_URL` as described above and run `npm run build` from the repository root. The output is written to `frontend/dist`.

## Repository map

- `frontend/src/` contains pages, shared UI components and the API client.
- `backend/src/` contains routes, validation, database models, access checks, cache and retrieval services.
- `backend/data/` and `backend/scripts/seed.js` contain fictional demo fixtures.
- `backend/tests/` contains the API, security and Cloudflare adapter suites.

This is a training application. Replies are saved in the support conversation. Similarity scores measure how closely the question matches a source, and agents review the generated text for accuracy.
