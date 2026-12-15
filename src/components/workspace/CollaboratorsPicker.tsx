"use client";

import React from "react";
import { X } from "lucide-react";
import { VISIT_COLLABORATORS_MAX, type Participant } from "@/modules/workspace";
import type { TeamMember } from "./api";
import { Avatar } from "./shared";

/**
 * Picks the people of a visit: the chosen ones appear as names that can be removed, and a selector adds more
 * (active users only). People already on the record stay listed even if deactivated since, marked as such.
 */
export function CollaboratorsPicker({
  id,
  team,
  selected,
  current = [],
  onChange,
  className,
}: {
  id: string;
  team: TeamMember[];
  selected: number[];
  current?: Participant[];
  onChange: (ids: number[]) => void;
  className: string;
}) {
  const nameOf = (personId: number) => team.find((m) => m.id === personId)?.name ?? current.find((p) => p.id === personId)?.name ?? `Colaborador nº ${personId}`;
  const deactivated = (personId: number) => !team.some((m) => m.id === personId);
  const available = team.filter((m) => !selected.includes(m.id));
  const full = selected.length >= VISIT_COLLABORATORS_MAX;

  return (
    <div>
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2 mb-2" aria-label="Colaboradores da visita">
          {selected.map((personId) => (
            <li key={personId} className="inline-flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-[12.5px] text-slate-800">
              <Avatar name={nameOf(personId)} />
              <span>
                {nameOf(personId)}
                {deactivated(personId) && team.length > 0 && <span className="text-slate-400"> (desativado)</span>}
              </span>
              <button
                type="button"
                aria-label={`Remover ${nameOf(personId)}`}
                onClick={() => onChange(selected.filter((x) => x !== personId))}
                className="p-0.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="text-[12px] text-slate-500">Limite de {VISIT_COLLABORATORS_MAX} colaboradores por visita.</p>
      ) : (
        <select id={id} value="" onChange={(e) => e.target.value && onChange([...selected, Number(e.target.value)])} className={className}>
          <option value="">
            {!team.length ? "Carregando equipe…" : selected.length ? "Adicionar outro colaborador…" : "Selecione o colaborador"}
          </option>
          {available.map((m) => (
            <option key={m.id} value={m.id}>{m.name}{m.role ? ` · ${m.role}` : ""}</option>
          ))}
        </select>
      )}
    </div>
  );
}
