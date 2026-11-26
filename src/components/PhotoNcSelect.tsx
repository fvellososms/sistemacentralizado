"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { joinPhotoNcs, splitPhotoNcs, togglePhotoNc } from "@/modules/rdo";

/** Multiple choice of the RDO non-conformities shown in a photo. */
export function PhotoNcSelect({
  value,
  options,
  onChange,
  className,
}: {
  value: string | null | undefined; // one non-conformity per line
  options: string[];
  onChange: (value: string) => void;
  className: string;
}) {
  const selected = splitPhotoNcs(value);
  // Linked items that are no longer in the list stay visible, so they can be unchecked.
  const all = splitPhotoNcs(joinPhotoNcs([...options, ...selected]));
  const summary = selected.length === 0 ? "Sem Não Conformidade" : selected.length === 1 ? `NC: ${selected[0]}` : `${selected.length} não conformidades`;

  return (
    <details className="relative group">
      <summary className={`${className} flex items-center justify-between gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <span className="truncate">{summary}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400 transition group-open:rotate-180" />
      </summary>
      {/* In the flow (not floating) so the list is never cut off by the modal. */}
      <div className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5">
        {all.length === 0 ? (
          <p className="px-2 py-1.5 text-[12px] text-slate-500">Cadastre as não conformidades na etapa 3.</p>
        ) : (
          all.map((option) => (
            <label key={option} className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-[12px] text-slate-700">
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={() => onChange(togglePhotoNc(value, option))}
                className="mt-0.5 rounded text-slate-900"
              />
              <span>{option}</span>
            </label>
          ))
        )}
      </div>
    </details>
  );
}
