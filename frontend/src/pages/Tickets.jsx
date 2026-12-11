import { useState } from "react";
import {
  useNavigate,
  useParams,
  useSearchParams,
  Link,
} from "react-router-dom";
import { Sparkles, Send, Trash2, Search } from "lucide-react";
import { Head, New, Wait, Table, Answer, Select } from "../components/UI";
import { useData } from "../hooks/useData";
import { states, priorities, categories, api, notify } from "../services/api";
export function Queue() {
  const [params, set] = useSearchParams(),
    q = useData("/tickets?" + params),
    a = useData("/agents"),
    page = Number(params.get("page") || 1);
  function change(k, v) {
    const p = new URLSearchParams(params);
    p.delete("page");
    if (v) p.set(k, v);
    else p.delete(k);
    set(p, { replace: true });
  }
  return (
    <>
      <Head
        title="All Tickets"
        sub="Search customer details, ticket IDs and conversations."
      >
        <New />
      </Head>
      <section className="card flush">
        <div className="filters pad">
          <div className="search">
            <Search />
            <input
              aria-label="Search tickets"
              placeholder="Search tickets…"
              value={params.get("search") || ""}
              onChange={(e) => change("search", e.target.value)}
            />
          </div>
          {[
            ["status", states, "All statuses"],
            ["priority", priorities, "All priorities"],
            ["category", categories, "All categories"],
            ["assignedTo", a.data?.map((x) => x.name) || [], "All agents"],
          ].map(([k, options, all]) => (
            <Select
              key={k}
              label={k}
              {...{ options, all }}
              value={params.get(k)}
              onChange={(v) => change(k, v)}
            />
          ))}
        </div>
        <Wait q={q} />
        {q.data && (
          <>
            <Table rows={q.data.items} />
            <div className="row pad">
              <small>
                {q.data.total} tickets · Page {page}
              </small>
              <div className="actions">
                <button
                  className="secondary"
                  disabled={page <= 1}
                  onClick={() => change("page", page - 1)}
                >
                  Previous
                </button>
                <button
                  disabled={page * 10 >= q.data.total}
                  onClick={() => change("page", page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
export function Create() {
  const a = useData("/agents"),
    nav = useNavigate(),
    [busy, set] = useState(false);
  async function submit(e) {
    e.preventDefault();
    set(true);
    try {
      const t = await api.post(
        "/tickets",
        Object.fromEntries(new FormData(e.target)),
      );
      notify("Ticket created");
      nav("/tickets/" + t.ticketId);
    } catch (e) {
      notify(e.message);
      set(false);
    }
  }
  return (
    <>
      <Head title="Create Ticket" sub="Start a customer conversation." />
      <form
        className="card grid sm:grid-cols-2 gap-5 max-w-4xl"
        onSubmit={submit}
      >
        <label>
          Customer name
          <input name="customerName" required maxLength={150} />
        </label>
        <label>
          Customer email
          <input type="email" name="customerEmail" required maxLength={150} />
        </label>
        <label className="sm:col-span-2">
          Subject
          <input name="subject" required maxLength={150} />
        </label>
        <label className="sm:col-span-2">
          Description
          <textarea rows={6} required name="description" maxLength={4000} />
        </label>
        {[
          ["Category", "category", categories],
          ["Priority", "priority", priorities],
          ["Assigned agent", "assignedTo", a.data?.map((x) => x.name) || []],
        ].map(([label, k, opts]) => (
          <label key={k}>
            {label}
            <select
              name={k}
              defaultValue={k === "priority" ? "Medium" : undefined}
            >
              {k === "assignedTo" && <option value="">Unassigned</option>}
              {opts.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
        <div className="actions self-end justify-end">
          <Link to="/tickets">Cancel</Link>
          <button disabled={busy}>Create Ticket</button>
        </div>
      </form>
    </>
  );
}
export function Detail() {
  const { id } = useParams(),
    url = "/tickets/" + id,
    nav = useNavigate(),
    q = useData(url),
    m = useData(url + "/messages"),
    a = useData("/agents"),
    t = q.data;
  const [draft, set] = useState(""),
    [ai, setAI] = useState(null),
    [used, flag] = useState(false),
    [busy, work] = useState("");
  async function run(name, fn) {
    work(name);
    try {
      await fn();
    } catch (e) {
      notify(e.message);
    } finally {
      work("");
    }
  }
  if (!t) return <Wait q={q} />;
  return (
    <>
      <Link to="/tickets">← All Tickets</Link>
      <Head
        title={t.subject}
        sub={
          id +
          " · " +
          t.category +
          " · " +
          new Date(t.createdAt).toLocaleString()
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          <section className="card">
            <h2>Conversation</h2>
            <article>
              <b>{t.customerName}</b>
              <div className="pre">{t.description}</div>
            </article>
            <Wait q={m} />
            {m.data?.map((x) => (
              <article key={x._id} className={x.senderType}>
                <b>{x.senderName}</b>{" "}
                <small>
                  {new Date(x.createdAt).toLocaleString()}{" "}
                  {x.aiGenerated && "· AI assisted"}
                </small>
                <div className="pre">{x.message}</div>
              </article>
            ))}
          </section>
          <section className="card">
            <div className="row">
              <h2>Reply</h2>
              <button
                disabled={!!busy}
                className="secondary"
                onClick={() =>
                  run("ai", async () =>
                    setAI(await api.post("/ai/suggest-reply/" + id)),
                  )
                }
              >
                <Sparkles />
                {busy === "ai" ? "Generating…" : "Generate AI Reply"}
              </button>
            </div>
            {ai && (
              <Answer a={ai}>
                <div className="actions">
                  <button
                    onClick={() => {
                      set(draft ? draft + "\n" + ai.answer : ai.answer);
                      flag(true);
                    }}
                  >
                    Insert draft
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      run("copy", async () => {
                        await navigator.clipboard.writeText(ai.answer);
                        notify("Copied");
                      })
                    }
                  >
                    Copy
                  </button>
                </div>
              </Answer>
            )}
            <textarea
              aria-label="Reply"
              rows={6}
              placeholder="Write a reply…"
              value={draft}
              maxLength={6000}
              onChange={(e) => {
                set(e.target.value);
                if (!e.target.value) flag(false);
              }}
            />
            <div className="row">
              <small>Saved to this conversation only</small>
              <button
                disabled={!draft.trim() || !!busy}
                onClick={() =>
                  run("send", async () => {
                    await api.post(url + "/messages", {
                      message: draft,
                      aiGenerated: used,
                    });
                    set("");
                    flag(false);
                    setAI(null);
                    m.refresh();
                    q.refresh();
                    notify("Reply saved");
                  })
                }
              >
                <Send />
                Save reply
              </button>
            </div>
          </section>
        </div>
        <section className="card self-start space-y-5">
          <h2>Ticket details</h2>
          <div>
            <b>{t.customerName}</b>
            <p className="break-all">{t.customerEmail}</p>
          </div>
          <fieldset disabled={!!busy} className="space-y-4">
            {[
              ["Status", "status", states],
              ["Priority", "priority", priorities],
              [
                "Assigned agent",
                "assignedTo",
                a.data?.map((x) => x.name) || [],
              ],
            ].map(([label, k, options]) => (
              <label key={k}>
                {label}
                <Select
                  label={label}
                  options={options}
                  all={k === "assignedTo" ? "Unassigned" : null}
                  value={t[k]}
                  onChange={(v) =>
                    run("update", async () => {
                      await api.patch(url, { [k]: v });
                      q.refresh();
                      setAI(null);
                      notify("Ticket updated");
                    })
                  }
                />
              </label>
            ))}
          </fieldset>
          <button
            className="danger"
            disabled={!!busy}
            onClick={() =>
              confirm("Delete this ticket and its messages?") &&
              run("delete", async () => {
                await api.delete(url);
                nav("/tickets");
                notify("Ticket deleted");
              })
            }
          >
            <Trash2 />
            Delete ticket
          </button>
        </section>
      </div>
    </>
  );
}
