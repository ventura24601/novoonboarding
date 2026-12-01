import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Link2 } from "lucide-react";
import type { OnboardingResumo } from "@/lib/session";
import { TIPO_ONBOARDING } from "@/lib/carteira";
import { ColorBadge, StatusBadge } from "@/components/app/ui";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Onboardings do mesmo cliente (sem os cancelados), mais recentes primeiro. */
export function agruparPorCliente(onbs: OnboardingResumo[]) {
  const mapa = new Map<string, OnboardingResumo[]>();
  for (const o of onbs) {
    if (!o.cliente_id || o.status === "cancelado") continue;
    const lista = mapa.get(o.cliente_id) ?? [];
    lista.push(o);
    mapa.set(o.cliente_id, lista);
  }
  for (const lista of mapa.values())
    lista.sort((a, b) => (b.data_inicio ?? "").localeCompare(a.data_inicio ?? ""));
  return mapa;
}

/**
 * Sinaliza que o cliente tem mais de um onboarding (outro produto, downgrade, reonboarding)
 * e lista todos para navegar entre eles. Não renderiza nada se houver só um.
 */
export function OnboardingsVinculados({
  atualId,
  doCliente,
}: {
  atualId: string | null | undefined;
  doCliente: OnboardingResumo[] | undefined;
}) {
  if (!doCliente || doCliente.length < 2) return null;
  const ativos = doCliente.filter((o) => o.status !== "concluido").length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Este cliente tem mais de um onboarding"
          className="inline-flex items-center gap-1 rounded bg-[#EDE9FE] px-1.5 py-px text-[10px] font-bold uppercase leading-4 tracking-wide text-[#6D28D9] transition hover:bg-[#DDD6FE]"
        >
          <Link2 className="h-3 w-3" strokeWidth={2.5} />
          {doCliente.length} onboardings
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 p-0" onClick={(e) => e.stopPropagation()}>
        <div className="border-b px-3 py-2">
          <div className="text-sm font-semibold">{doCliente[0]?.cliente_nome}</div>
          <div className="text-xs text-muted-foreground">
            {doCliente.length} onboardings · {ativos} em aberto
          </div>
        </div>
        <ul className="max-h-80 divide-y overflow-auto">
          {doCliente.map((o) => (
            <li key={o.id}>
              <Link
                to="/onboardings/$id"
                params={{ id: o.id! }}
                className={`flex items-center justify-between gap-3 px-3 py-2 text-sm transition hover:bg-[#F8FAFC] ${o.id === atualId ? "bg-[#F5F3FF]" : ""}`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ColorBadge color={o.produto_cor ?? "#7C3AED"}>{o.produto_nome}</ColorBadge>
                    {o.tipo && TIPO_ONBOARDING[o.tipo] && (
                      <span className="text-[10px] font-bold uppercase text-[#475569]">
                        {TIPO_ONBOARDING[o.tipo]}
                      </span>
                    )}
                    {o.id === atualId && (
                      <span className="text-[10px] font-semibold text-[#6D28D9]">este</span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {o.data_inicio ? `Início ${format(parseISO(o.data_inicio), "dd/MM/yyyy")}` : "—"}
                    {o.etapa_atual_nome && o.status !== "concluido" ? ` · ${o.etapa_atual_nome}` : ""}
                  </div>
                </div>
                <StatusBadge status={o.situacao} />
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
