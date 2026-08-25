import React, { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";

const legacyScripts = [
  "/js/store.js",
  "/js/tasks.js",
  "/js/calendar.js",
  "/js/stats.js",
  "/js/pomodoro.js",
  "/js/app.js"
];

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${src}`));
    document.body.appendChild(script);
  });
}

function StudyPlanner() {
  const hostRef = useRef(null);

  useEffect(() => {
    const template = document.getElementById("legacy-template");
    if (!template || !hostRef.current) return undefined;

    hostRef.current.replaceChildren(template.content.cloneNode(true));
    let cancelled = false;

    legacyScripts.reduce(
      (chain, src) => chain.then(() => (cancelled ? undefined : loadScript(src))),
      Promise.resolve()
    ).catch(error => console.error("Study Planner startup failed", error));

    return () => {
      cancelled = true;
      legacyScripts.forEach(src => {
        document.querySelectorAll(`script[src="${src}"]`).forEach(script => script.remove());
      });
    };
  }, []);

  return <div ref={hostRef} />;
}

createRoot(document.getElementById("root")).render(
  <StudyPlanner />
);
