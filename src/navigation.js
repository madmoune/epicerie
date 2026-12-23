import { useEffect, useEffectEvent } from "react";

const key = "panierFrais.view";

// Only restore a reload in this tab, never a fresh visit.
export function readView() {
  if (performance.getEntriesByType("navigation")[0]?.type !== "reload")
    return {};
  try {
    return JSON.parse(sessionStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}

export function useRememberView(view) {
  const save = useEffectEvent(() => {
    const groceryView = {
      ...view,
      top: window.scrollY,
      dialogTop: document.querySelector("dialog")?.scrollTop,
      categoriesLeft: document.querySelector(".categories")?.scrollLeft,
    };
    try {
      sessionStorage.setItem(key, JSON.stringify(groceryView));
    } catch {
      // Navigation still works when browser storage is disabled.
    }
  });
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const remember = () => save();
    window.addEventListener("pagehide", remember);
    return () => {
      window.removeEventListener("pagehide", remember);
      history.scrollRestoration = previous;
    };
  }, []);
}

// Lists and dialog contents grow as their data arrives. Stop if the user interacts.
export function restoreScroll(container, content, top) {
  if (!top) return;
  const events = new AbortController();
  const observer = new ResizeObserver(() => {
    container.scrollTop = top;
    if (Math.abs(container.scrollTop - top) < 1) stop();
  });
  const timeout = setTimeout(stop, 15000);
  function stop() {
    clearTimeout(timeout);
    observer.disconnect();
    events.abort();
  }
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    window.addEventListener(event, stop, {
      signal: events.signal,
      passive: true,
    });
  }
  document.fonts.ready.then(() => {
    if (!events.signal.aborted) observer.observe(content);
  });
  return stop;
}
