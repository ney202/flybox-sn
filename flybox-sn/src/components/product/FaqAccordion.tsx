"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

export function FaqAccordion({ items }: { items: { id: string; question: string; answer: string }[] }) {
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  return (
    <ul className="divide-y divide-mist-200 overflow-hidden rounded-2xl border border-mist-200 bg-white">
      {items.map((f) => {
        const isOpen = open === f.id;
        return (
          <li key={f.id}>
            <h3>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : f.id)}
                aria-expanded={isOpen}
                aria-controls={`faq-${f.id}`}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-bold text-night hover:bg-mist/60"
              >
                {f.question}
                <Plus className={`h-5 w-5 shrink-0 text-brand transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`} aria-hidden />
              </button>
            </h3>
            <div
              id={`faq-${f.id}`}
              role="region"
              className={`grid transition-all duration-300 ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden">
                <p className="whitespace-pre-line px-5 pb-5 text-sm leading-7 text-night/80">{f.answer}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
