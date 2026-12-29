"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RequestError, type RoomAccess } from "@/lib/api";

const INTERVAL_MS = 3_000;

/**
 * Reads the room every 3 seconds. Stops while the tab is hidden, when `isDone` says so,
 * and when the room is gone.
 */
export function useRoom<T>(
  access: RoomAccess,
  fetchView: (access: RoomAccess) => Promise<T>,
  isDone: (view: T) => boolean,
) {
  const [view, setView] = useState<T | null>(null);
  const [gone, setGone] = useState("");
  const [offline, setOffline] = useState(false);
  const version = useRef(0); // ignores an old answer that arrives after a newer one
  const done = gone !== "" || (view !== null && isDone(view));

  const apply = useCallback((next: T) => {
    version.current++;
    setView(next);
    setOffline(false);
  }, []);

  const refresh = useCallback(async () => {
    const started = ++version.current;
    try {
      const next = await fetchView(access);
      if (started === version.current) apply(next);
    } catch (e) {
      const status = e instanceof RequestError ? e.status : 0;
      if (status === 404 || status === 401) setGone((e as Error).message);
      else setOffline(true);
    }
  }, [access, fetchView, apply]);

  useEffect(() => {
    if (done) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function loop() {
      clearTimeout(timer);
      if (document.hidden) return;
      await refresh();
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(loop, INTERVAL_MS);
    }
    const onVisibility = () => void loop();
    void loop();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [done, refresh]);

  return { view, gone, offline, refresh, apply };
}
