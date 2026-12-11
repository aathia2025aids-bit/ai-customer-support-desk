# SupportDesk AI · internship guide

## Restart after a shutdown

Open PowerShell and run these lines. The browser should open automatically.

```powershell
Set-Location "$HOME\Documents\intern project"
.\scripts\restart.ps1
```

For a quick diagnostic run .\scripts\check.ps1 from the same folder. Look for true values and an HTTP 200. If a service fails, check the .runtime logs. Use ollama list to check model names. Reindex from Knowledge Base after replacing the embedding model. Avoid running seed as a normal restart because it restores missing demo records.

## Trace one ticket

Imagine a shopper writes “I lost my password.” React displays the form and manages what you type. Axios posts JSON to Express through Vite. The server validates the data with Zod, assigns a ticket ID and uses Mongoose to save it. The browser navigates to the new ticket. Try refreshing the page. MongoDB can retrieve that record independently of the React page.

When you request a draft, the backend retrieves matching FAQ text, then asks Qwen to write an answer. The reply editor is separate from the message history. You can check sources and rewrite the text. Save reply creates a permanent message. It does not email anyone.

## Why two databases?

| Question | MongoDB | Redis through Memurai |
| --- | --- | --- |
| What goes here? | Tickets, people, messages, FAQ vectors and AI logs | Temporary copies of frequently used results |
| How is it read? | Document queries, indexes and aggregation | A key retrieves a serialized result |
| How long does it last? | Until changed or removed | Until expiry or invalidation |
| What if unavailable? | Ticket operations depend on it | The server can read from MongoDB directly |

A **cache hit** means the server reused a stored result. A **miss** means it had to do the work again. A ticket update deletes its cached details. FAQ changes alter a revision hash, so even if the old answer still exists its key no longer matches.

## RAG in plain English

Retrieval-augmented generation gives a model reference material while it writes. There is no fine-tuning. The model weights stay the same when you edit a policy.

An embedding is a list of numbers representing meaning. Nomic converts both FAQ text and the query into vectors in the same space. “Parcel location” and “track my order” can be related despite different words.

Cosine similarity equals the dot product divided by the product of the two vector lengths. For [1,0] and [0.8,0.6], the dot product is 0.8 and both lengths are 1, giving 0.8. A high score indicates aligned directions. It cannot certify truth. The code sorts scores and keeps up to three close matches above the configured cutoff.

Ollama runs the models locally. Qwen predicts the next tokens using the question, recent conversation, system instructions and retrieved passages. Low temperature reduces variation. Review the draft for irrelevant advice, promises, amounts and timing. For example, a link that expires in 30 minutes says nothing about email delivery time.

## How testing works

Read backend/tests/api.test.js alongside backend/src/routes/index.js. Supertest gives an HTTP request to the Express app in the test process. Jest compares the response and saved data with expected values. A random database keeps tests away from development records. Ollama is mocked for predictable outputs and a simulated failure. Redis is real. The separate smoke script calls the running API, uses real Ollama and checks a policy edit and a repeated query.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run smoke
```

## Two-minute presentation

“Imagine that customers keep asking how to track an order, reset a password or return a product. An agent has to find the right store policy, check previous messages and write a consistent answer. I built SupportDesk AI to put those steps in one place.

This dashboard shows our support queue. I can filter urgent cases, open a conversation, assign an agent and update its status. React runs the interface. Express validates requests and stores the records in MongoDB. If I refresh the page, the ticket is still there.

Now I’ll ask for a draft. The backend uses a local model called Nomic to turn my question into numbers. It compares those numbers with vectors for the store FAQs. The closest relevant passages go to Qwen through Ollama. That process is called retrieval-augmented generation. Here are the passages that the model saw. I can open them, check the instructions and edit the draft. Nothing is added to the conversation until I choose Save reply.

Repeated questions can use Redis. I’ll ask the same question twice and point out the cache indicator. When the handbook changes, a new version changes the cache key, so the next request uses fresh information.

I tested the API with Jest and Supertest against a separate database. I also tested the live models and Redis because simulated responses cannot prove that a service is running. This version is designed for local training. Before a real deployment I would add authentication, access controls, data retention rules and quality evaluation for AI answers.”

## Live demo checklist

1. Open System Status. Check all six service and model indicators and the indexed count.
2. On Dashboard open Urgent, then return to All Tickets and search for a customer.
3. Create a ticket for demo@example.com asking “How can I track my order?” Choose Order tracking and assign an agent.
4. Record the new ID. Change status to In Progress and refresh to show persistence.
5. Click Generate AI Reply. Expand the top source and compare the instructions.
6. Insert the draft, edit a sentence, save it and refresh. Explain that it stays in the app.
7. In AI Assistant ask the refund question twice. Check HIT on the repeated request and compare response times.
8. Add a fictional FAQ about a unique pickup point. Ask about it, edit its policy and ask again. Check the new source and MISS.
9. Run npm.cmd test. Explain why the Ollama failure case is intentional. Run npm.cmd run smoke to demonstrate live services.
10. Return to System Status to show the cache counters. Remove only your own demo records if desired.

## Trainer questions

1. **Why React?** Components let the queue and dashboard share the same ticket table.
2. **What does Vite do?** It serves the React code during development, proxies API calls and builds optimized assets.
3. **Why Express?** It maps HTTP methods and URLs to JavaScript handlers and centralizes error responses.
4. **Why Zod and Mongoose together?** Zod checks incoming JSON. Mongoose defines database fields, indexes and relationships.
5. **Why two ticket identifiers?** A short SD code is readable. MongoDB ObjectIds connect messages to records.
6. **How do you search replies?** The API finds matching message references and includes those tickets in the search.
7. **What is TTL?** Time to live is the maximum remaining lifetime of a cached value.
8. **Can two customers share a private draft?** Ticket identity and conversation context enter the hash, separating their cache keys. Access control would still be required in production.
9. **What happens when Redis stops?** Cached reads miss, MongoDB remains available and the status panel reports the outage.
10. **Why store embeddings?** A query needs only one new vector instead of embedding every document again.
11. **Why cosine similarity?** It measures direction independent of vector length.
12. **Why limit retrieval?** Unrelated passages can distract the model and consume its context window.
13. **How do policy edits work?** Re-embed the changed FAQ, save it and let the new revision change future cache keys.
14. **Can RAG hallucinate?** Yes. Check the original text and escalate when evidence is weak.
15. **How do you handle prompt injection?** System instructions treat messages and sources as untrusted. The generation route has no authority to send replies or close tickets. Human review remains essential.
16. **Why run locally?** The app needs no paid keys and sends inference requests to the laptop. Model downloads still need internet.
17. **Why separate app.js from server.js?** Tests import the app without opening the development listener.
18. **Why an isolated test database?** Tests can create, change and remove records without touching the agent’s queue.
19. **How would this scale?** Add indexed vector retrieval, paged message history, background indexing and monitored workers.
20. **What would you secure first?** Add authentication, authorization per ticket, secret handling and retention limits for logs.
