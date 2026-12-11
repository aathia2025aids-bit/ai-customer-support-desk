import { Link } from "react-router-dom";
import { ChevronRight, Plus, BookOpen } from "lucide-react";
export function Head({ title, sub, children }) {
  return (
    <header>
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {children}
    </header>
  );
}
export const New = () => (
  <Link className="btn" to="/new">
    <Plus />
    New Ticket
  </Link>
);
export function Wait({ q }) {
  return q.error ? (
    <div className="card error">
      {q.error} <button onClick={q.refresh}>Retry</button>
    </div>
  ) : !q.data ? (
    <p role="status">Loading…</p>
  ) : null;
}
export function Select({ options, label, value, onChange, all }) {
  return (
    <select
      aria-label={label}
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
    >
      {all && <option value="">{all}</option>}
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
export function Tag({ s }) {
  return <span className={"tag " + s.replaceAll(" ", "")}>{s}</span>;
}
export function Table({ rows, compact }) {
  return !rows.length ? (
    <p className="pad">No tickets found.</p>
  ) : (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {(compact
              ? ["Ticket", "Subject", "Customer", "Priority", "Status", ""]
              : [
                  "Ticket",
                  "Subject",
                  "Customer",
                  "Category",
                  "Priority",
                  "Status",
                  "Agent",
                  "Created",
                  "",
                ]
            ).map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.ticketId}>
              <td>
                <Link to={"/tickets/" + t.ticketId}>{t.ticketId}</Link>
              </td>
              <td>
                <Link className="subject" to={"/tickets/" + t.ticketId}>
                  {t.subject}
                </Link>
              </td>
              <td>{t.customerName}</td>
              {!compact && <td>{t.category}</td>}
              <td>
                <Tag s={t.priority} />
              </td>
              <td>
                <Tag s={t.status} />
              </td>
              {!compact && (
                <>
                  <td>{t.assignedTo || "Unassigned"}</td>
                  <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                </>
              )}
              <td>
                <Link
                  aria-label={"View " + t.ticketId}
                  to={"/tickets/" + t.ticketId}
                >
                  <ChevronRight />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Answer({ a, children }) {
  return (
    <section className="answer">
      <div className="row">
        <b>SupportDesk AI</b>
        <small>
          {a.model} · {a.responseTimeMs} ms · Cache {a.cached ? "HIT" : "MISS"}
        </small>
      </div>
      <div className="pre">{a.answer}</div>
      {a.sources.length ? (
        <small>FAQ similarity · not answer accuracy</small>
      ) : (
        <small>No matching FAQ. Escalate for review.</small>
      )}
      {a.sources.map((s) => (
        <details key={s.id}>
          <summary>
            <BookOpen /> {s.question} · {s.score.toFixed(3)}
          </summary>
          {s.answer}
          <p>{s.source}</p>
        </details>
      ))}
      {children}
    </section>
  );
}
