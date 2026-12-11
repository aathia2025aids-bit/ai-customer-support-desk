import { Link } from "react-router-dom";
import {
  Tickets,
  Inbox,
  Clock3,
  CircleCheck,
  TriangleAlert,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { Head, New, Wait, Table } from "../components/UI";
import { useData } from "../hooks/useData";
import { states } from "../services/api";
const services = { mongodb: "MongoDB", redis: "Redis", ollama: "Cloudflare AI" };
function Lights({ q, full }) {
  return (
    <>
      <Wait q={q} />
      {q.data &&
        Object.entries(
          full
            ? {
                backend: "Backend",
                ...services,
                llm: q.data.modelName,
                embed: q.data.embeddingName,
              }
            : services,
        ).map(([k, v]) => (
          <div className="line" key={k}>
            {v}
            <span className={q.data[k] ? "online" : "error"}>
              ● &nbsp;{q.data[k] ? "Online" : "Unavailable"}
            </span>
          </div>
        ))}
    </>
  );
}
export function Dashboard() {
  const q = useData("/dashboard/stats", 30000),
    h = useData("/health", 15000),
    d = q.data;
  return (
    <>
      <Head title="Dashboard" sub="An overview of your support queue.">
        <New />
      </Head>
      <Wait q={q} />
      {d && (
        <div className="metrics">
          {["Total tickets", "Open", "In Progress", "Resolved", "Urgent"].map(
            (s, i) => {
              const Icon = [Tickets, Inbox, Clock3, CircleCheck, TriangleAlert][
                i
              ];
              return (
                <Link
                  key={s}
                  className="card metric"
                  to={
                    "/tickets" +
                    (i ? "?" + (i === 4 ? "priority" : "status") + "=" + s : "")
                  }
                >
                  <i>
                    <Icon />
                  </i>
                  <span>{s}</span>
                  <strong>
                    {
                      d[
                        ["total", "Open", "In Progress", "Resolved", "urgent"][
                          i
                        ]
                      ]
                    }
                  </strong>
                </Link>
              );
            },
          )}
        </div>
      )}
      <section className="card flush">
        <div className="row pad">
          <h2>Recent tickets</h2>
          <Link to="/tickets">
            View all <ArrowRight />
          </Link>
        </div>
        {d && <Table compact rows={d.recent} />}
      </section>
      <div className="grid md:grid-cols-[1.5fr_1fr] gap-5">
        <section className="card">
          <h2>Ticket distribution</h2>
          {d && (
            <>
              <div className="bar">
                {states.map((s) => (
                  <div
                    key={s}
                    style={{ width: (100 * d[s]) / (d.total || 1) + "%" }}
                  />
                ))}
              </div>
              <div className="legend">
                {states.map((s) => (
                  <div key={s}>
                    <span />
                    {s}
                    <strong>{d[s]}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
        <section className="card">
          <div className="row">
            <h2>System status</h2>
            <Link to="/system">
              Details <ArrowRight />
            </Link>
          </div>
          <Lights q={h} />
        </section>
      </div>
    </>
  );
}
export function System() {
  const q = useData("/health", 10000);
  return (
    <>
      <Head
        title="System Status"
        sub="Local services · refreshes every 10 seconds"
      >
        <button onClick={q.refresh}>
          <RefreshCw />
          Refresh Status
        </button>
      </Head>
      <section className="card">
        <Lights q={q} full />
      </section>
      {q.data && (
        <section className="card">
          {Object.entries({
            indexed: "Indexed FAQs",
            hits: "Cache hits",
            misses: "Cache misses",
            hitRate: "Hit rate (%)",
          }).map(([k, v]) => (
            <div className="line" key={k}>
              {v}
              <b>{q.data[k] ?? "Unknown"}</b>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
