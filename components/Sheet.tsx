"use client";
import { useEffect, useRef, type ReactNode } from "react";

export function Sheet({ title, close, children, tone = "" }: { title: string; close: () => void; children: ReactNode; tone?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`sheet ${tone}`} aria-label={title} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet-in">
        <header><h2 className="sign">{title}</h2>
          <button className="x" onClick={close} aria-label={`Close ${title}`}><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Stake({ value, set, max, label = "Stake" }: { value: number; set: (n: number) => void; max: number; label?: string }) {
  const clamp = (n: number) => Math.max(10, Math.min(Math.max(10, max), Math.floor(n) || 0));
  return (
    <div className="stake">
      <label>{label}<input type="number" inputMode="numeric" min={10} max={max} step={1} value={value || ""} onChange={(e) => set(Math.floor(+e.target.value) || 0)} onBlur={() => set(clamp(value))} /></label>
      <div>{[10, 50, 100].map((n) => <button type="button" key={n} onClick={() => set(clamp(value + n))} aria-label={`Add ${n}`}>+{n}</button>)}<button type="button" onClick={() => set(10)}>Reset</button></div>
    </div>
  );
}
