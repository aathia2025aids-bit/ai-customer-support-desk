import Access from "./components/Access";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import {
  Headset,
  LayoutDashboard,
  Tickets,
  SquarePlus,
  Sparkles,
  BookOpen,
  Activity,
  Menu,
} from "lucide-react";
import { Dashboard, System } from "./pages/Dashboard";
import { Queue, Create, Detail } from "./pages/Tickets";
import { Chat, Knowledge } from "./pages/Knowledge";
import "./style.css";
const links = [
  ["/", "Dashboard", LayoutDashboard, Dashboard],
  ["/tickets", "All Tickets", Tickets, Queue],
  ["/new", "Create Ticket", SquarePlus, Create],
  ["/assistant", "AI Assistant", Sparkles, Chat],
  ["/knowledge", "Knowledge Base", BookOpen, Knowledge],
  ["/system", "System Status", Activity, System],
];
function App() {
  const [open, toggle] = useState(false),
    [notice, set] = useState("");
  useEffect(() => {
    let timer;
    function show(e) {
      set(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => set(""), 4000);
    }
    window.addEventListener("notice", show);
    return () => window.removeEventListener("notice", show);
  }, []);
  return (
    <BrowserRouter>
      <aside className={open ? "expanded" : ""}>
        <div className="brand">
          <i>
            <Headset />
          </i>
          SupportDesk <em>AI</em>
          <button aria-label="Menu" onClick={() => toggle(!open)}>
            <Menu />
          </button>
        </div>
        <nav>
          <small>WORKSPACE</small>
          {links.map(([path, name, Icon]) => (
            <NavLink
              end={path === "/"}
              key={path}
              to={path}
              onClick={() => toggle(false)}
            >
              <Icon />
              {name}
            </NavLink>
          ))}
        </nav>
        <footer>
          <i>OR</i>
          <div>
            Orbit Store<small>Demo workspace</small>
          </div>
        </footer>
      </aside>
      <main>
        {notice && (
          <div role="status" className="toast">
            {notice}
          </div>
        )}
        <Routes>
          {links.map(([path, , , Page]) => (
            <Route key={path} path={path} element={<Page />} />
          ))}
          <Route path="/tickets/:id" element={<Detail />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")).render(
  <Access>
    <App />
  </Access>,
);
