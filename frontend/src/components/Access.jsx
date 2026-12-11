import { useState, useEffect } from "react";
import { api } from "../services/api";
export default function Access({ children }) {
  const [ready, set] = useState(false),
    [busy, work] = useState(true),
    [error, show] = useState("");
  useEffect(() => {
    const out = () => {
      set(false);
      work(false);
    };
    window.addEventListener("signed-out", out);
    if (sessionStorage.getItem("desk-session"))
      api
        .get("/agents")
        .then(() => set(true))
        .catch(out)
        .finally(() => work(false));
    else work(false);
    return () => window.removeEventListener("signed-out", out);
  }, []);
  async function login(e) {
    e.preventDefault();
    work(true);
    show("");
    try {
      const { token } = await api.post("/session", {
        password: e.currentTarget.elements.password.value,
      });
      sessionStorage.setItem("desk-session", token);
      set(true);
    } catch (err) {
      show(err.message);
    } finally {
      work(false);
    }
  }
  if (ready) return children;
  return (
    <div className="min-h-screen grid place-items-center p-5">
      <form onSubmit={login} className="card space-y-5 w-full max-w-sm">
        <h1>SupportDesk AI</h1>
        <p>Private training demo. Use fictional customer details only.</p>
        <label>
          Demo password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={256}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button disabled={busy}>{busy ? "Connecting…" : "Sign in"}</button>
      </form>
    </div>
  );
}
