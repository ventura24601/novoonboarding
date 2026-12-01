import { describe, expect, it } from "vitest";
import type { OnboardingResumo } from "@/lib/session";
import { agruparPorCliente } from "./onboardings-vinculados";

const o = (id: string, cliente_id: string, status: string, data_inicio: string) =>
  ({ id, cliente_id, status, data_inicio }) as OnboardingResumo;

describe("agruparPorCliente", () => {
  it("agrupa por cliente, ignora cancelados e ordena do mais recente", () => {
    const m = agruparPorCliente([
      o("a", "c1", "em_andamento", "2026-10-01"),
      o("b", "c1", "concluido", "2026-11-01"),
      o("c", "c1", "cancelado", "2026-11-20"),
      o("d", "c2", "em_andamento", "2026-09-01"),
    ]);
    expect(m.get("c1")?.map((x) => x.id)).toEqual(["b", "a"]);
    expect(m.get("c2")?.length).toBe(1);
  });
});
