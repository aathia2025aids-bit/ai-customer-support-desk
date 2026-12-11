import { useState } from "react";
import { Head, Wait, Answer } from "../components/UI";
import { api, notify, categories } from "../services/api";
import { useData } from "../hooks/useData";
import { Sparkles, RefreshCw, Plus, Pencil, Trash2 } from "lucide-react";
export function Chat() {
  const [chat, set] = useState([]),
    [query, type] = useState(""),
    [busy, work] = useState(false);
  async function ask(e) {
    e.preventDefault();
    work(true);
    try {
      const a = await api.post("/ai/ask", { query });
      set([...chat, { query, a }]);
      type("");
    } catch (e) {
      notify(e.message);
    } finally {
      work(false);
    }
  }
  return (
    <>
      <Head
        title="AI Assistant"
        sub="Ask a question about Orbit’s fictional store policies."
      >
        <button
          className="secondary"
          disabled={busy}
          onClick={() => {
            set([]);
            type("");
          }}
        >
          Clear chat
        </button>
      </Head>
      <section className="card max-w-4xl">
        {chat.map(({ query, a }, i) => (
          <div key={i}>
            <b>{query}</b>
            <Answer a={a} />
          </div>
        ))}
        {!chat.length && (
          <div className="space-y-3 mb-6">
            <h2>Try a question</h2>
            {[
              "How do I reset my password?",
              "What is the refund policy?",
              "How can I track my order?",
              "Why has my payment failed?",
            ].map((s) => (
              <button
                key={s}
                className="secondary block"
                onClick={() => type(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form className="actions" onSubmit={ask}>
          <input
            aria-label="Question"
            maxLength={2000}
            placeholder="Ask about a product or policy…"
            value={query}
            disabled={busy}
            onChange={(e) => type(e.target.value)}
          />
          <button disabled={busy || !query.trim()}>
            <Sparkles />
            {busy ? "Searching FAQs…" : "Ask AI"}
          </button>
        </form>
      </section>
    </>
  );
}
export function Knowledge() {
  const q = useData("/faqs"),
    [filter, set] = useState(""),
    [edit, open] = useState(null),
    [busy, work] = useState(false);
  async function run(fn) {
    work(true);
    try {
      await fn();
      open(null);
      q.refresh();
      notify("Knowledge base updated");
    } catch (e) {
      notify(e.message);
    } finally {
      work(false);
    }
  }
  const rows = q.data?.filter((f) =>
    [f.question, f.answer, f.category]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <>
      <Head title="Knowledge Base" sub="Orbit Store · fictional demo policies">
        <div className="actions">
          <button
            disabled={busy}
            className="secondary"
            onClick={() => run(() => api.post("/faqs/reindex"))}
          >
            <RefreshCw />
            Reindex Knowledge Base
          </button>
          <button disabled={busy} onClick={() => open({})}>
            <Plus />
            Add FAQ
          </button>
        </div>
      </Head>
      <input
        aria-label="Search FAQs"
        placeholder="Search questions and answers…"
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      {busy && <p>Updating FAQ index…</p>}
      <Wait q={q} />
      {edit && (
        <dialog open>
          <form
            className="card space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.target));
              run(() =>
                edit._id
                  ? api.patch("/faqs/" + edit._id, data)
                  : api.post("/faqs", data),
              );
            }}
          >
            <h2>{edit._id ? "Edit" : "Add"} FAQ</h2>
            <label>
              Question
              <input
                name="question"
                defaultValue={edit.question}
                required
                maxLength={300}
              />
            </label>
            <label>
              Answer
              <textarea
                rows={6}
                name="answer"
                defaultValue={edit.answer}
                required
                maxLength={2000}
              />
            </label>
            <label>
              Category
              <select name="category" defaultValue={edit.category}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <div className="actions">
              <button disabled={busy}>{busy ? "Indexing…" : "Save FAQ"}</button>
              <button
                type="button"
                className="secondary"
                onClick={() => open(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </dialog>
      )}
      <div className="grid gap-4 mt-5 xl:grid-cols-2">
        {rows?.length === 0 && <p>No matching FAQs.</p>}
        {rows?.map((f) => (
          <section className="card space-y-3" key={f._id}>
            <div className="row">
              <small>
                {f.category} · {f.embeddingModel ? "Indexed" : "Pending"}
              </small>
              <div className="actions">
                <button
                  aria-label="Edit FAQ"
                  className="secondary"
                  disabled={busy}
                  onClick={() => open(f)}
                >
                  <Pencil />
                </button>
                <button
                  className="danger"
                  aria-label="Delete FAQ"
                  disabled={busy}
                  onClick={() =>
                    confirm("Delete this FAQ?") &&
                    run(() => api.delete("/faqs/" + f._id))
                  }
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            <h2>{f.question}</h2>
            <p>{f.answer}</p>
          </section>
        ))}
      </div>
    </>
  );
}
