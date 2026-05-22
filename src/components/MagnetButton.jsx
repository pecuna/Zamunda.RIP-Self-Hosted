import { useState, useRef, useEffect } from "react";

// Opens the magnet link in the user's default torrent client.
// If Windows / OS has no handler registered (no client installed, or one is
// installed elsewhere like a web service / SaaS), copy the magnet to the
// clipboard and show "Copied!" feedback so the user can paste it themselves.
export default function MagnetButton({ link }) {
  const [state, setState] = useState("idle"); // idle | copied | error
  const timerRef = useRef(null);
  const valid = link && link.startsWith("magnet:");

  useEffect(() => () => clearTimeout(timerRef.current), []);

  if (!valid) {
    return (
      <span className="magnet-btn magnet-btn-dead" title="Изгубен магнит">
        Загубен
      </span>
    );
  }

  const flash = (s) => {
    setState(s);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setState("idle"), 2400);
  };

  const onClick = async (e) => {
    e.preventDefault();
    let opened = false;
    try {
      const res = await window.electron?.openExternal(link);
      opened = !!res?.ok;
    } catch {
      opened = false;
    }
    if (opened) return;

    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(link);
      flash("copied");
    } catch {
      flash("error");
    }
  };

  const label =
    state === "copied" ? "Копирано!" :
    state === "error"  ? "Грешка" :
                         "Банан";

  return (
    <a
      href={link}
      className={"magnet-btn" + (state === "copied" ? " is-copied" : "")}
      onClick={onClick}
      title="Отвори в торент клиент (или копирай магнита)"
    >
      {label}
    </a>
  );
}
