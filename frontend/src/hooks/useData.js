import { useState, useEffect } from "react";
import { api } from "../services/api";
export function useData(path, interval = 0) {
  const [state, set] = useState({}),
    [rev, bump] = useState(0);
  useEffect(() => {
    let active = true;
    function load() {
      api
        .get(path)
        .then((data) => active && set({ data, path }))
        .catch((e) => active && set({ error: e.message, path }));
    }
    load();
    const timer = interval && setInterval(load, interval);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path, rev, interval]);
  return {
    ...(path === state.path ? state : {}),
    refresh: () => bump((x) => x + 1),
  };
}
