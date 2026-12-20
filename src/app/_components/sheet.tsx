"use client";

import { useEffect, useRef } from "react";

/**
 * Ein Panel für genau eine Aufgabe. Auf dem Handy kommt es von unten, sonst in der Mitte.
 * Schließen mit ×, Escape oder Tippen daneben.
 */
export function Sheet({ open, onClose, title, subtitle, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      heading.current?.focus(); // sonst landet der Fokusring auf dem ×
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-label={title}
    >
      <div className="sheet-head">
        <h2 ref={heading} tabIndex={-1}>{title}</h2>
        <button className="x" onClick={onClose} aria-label="Schließen">×</button>
      </div>
      <div className="sheet-body">
        {subtitle && <p className="sheet-sub">{subtitle}</p>}
        {open && children}
      </div>
    </dialog>
  );
}
