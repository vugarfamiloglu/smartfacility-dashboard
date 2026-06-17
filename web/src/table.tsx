import { useCallback, useRef } from "react";

export function useResizableColumns(key: string) {
  const ref = useRef<HTMLTableElement | null>(null);
  return useCallback(
    (el: HTMLTableElement | null) => {
      ref.current = el;
      if (!el) return;
      const ths = Array.from(el.querySelectorAll<HTMLTableCellElement>("thead th"));
      let saved: number[] = [];
      try { saved = JSON.parse(localStorage.getItem("cols:" + key) || "[]"); } catch { saved = []; }
      ths.forEach((th, i) => {
        if (saved[i]) th.style.width = saved[i] + "px";
        if (th.querySelector(".col-resizer") || i === ths.length - 1) return;
        const handle = document.createElement("span");
        handle.className = "col-resizer";
        th.appendChild(handle);
        handle.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          const startX = e.clientX;
          const startW = th.getBoundingClientRect().width;
          const move = (ev: PointerEvent) => { th.style.width = Math.max(64, startW + ev.clientX - startX) + "px"; };
          const up = () => {
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", up);
            localStorage.setItem("cols:" + key, JSON.stringify(ths.map((t) => Math.round(t.getBoundingClientRect().width))));
          };
          document.addEventListener("pointermove", move);
          document.addEventListener("pointerup", up);
        });
      });
    },
    [key]
  );
}
