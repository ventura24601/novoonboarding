import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useProdutos } from "@/lib/session";
import { FilterLabel } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

/** Copia fases, etapas e checklists de um modelo para um rascunho novo (mesmo ou outro produto). */
export function CopiarModeloDialog({
  modelo,
  onClose,
}: {
  modelo: { id: string; nome: string; produto_id: string };
  onClose: () => void;
}) {
  const { data: me } = useMe();
  const { data: produtos = [] } = useProdutos();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const disponiveis = useMemo(
    () => produtos.filter((p) => p.ativo && (me?.isAdmin || me?.produtosGeridos.includes(p.id))),
    [produtos, me],
  );
  const [produtoId, setProdutoId] = useState(
    disponiveis.some((p) => p.id === modelo.produto_id) ? modelo.produto_id : "",
  );
  const [nome, setNome] = useState(`${modelo.nome} (cópia)`);
  const [salvando, setSalvando] = useState(false);

  async function copiar() {
    setSalvando(true);
    const { data: id, error } = await supabase.rpc("copiar_modelo", {
      _modelo_id: modelo.id,
      _produto_id: produtoId,
      _nome: nome.trim(),
    });
    if (error || !id) {
      toast.error(error?.message ?? "Não foi possível copiar o modelo.");
      setSalvando(false);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["modelos-resumo"] });
    await qc.invalidateQueries({ queryKey: ["modelo"] });
    toast.success("Cópia criada em rascunho. Ajuste o que precisar e publique.");
    onClose();
    navigate({ to: "/modelos/$id", params: { id } });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Criar cópia do modelo</DialogTitle>
          <DialogDescription>
            Fases, etapas, equipes, SLAs e checklists são copiados para um novo rascunho. O modelo
            original não muda.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <FilterLabel>Produto de destino</FilterLabel>
            <Select value={produtoId} onValueChange={setProdutoId}>
              <SelectTrigger>
                <SelectValue placeholder="Escolha o produto" />
              </SelectTrigger>
              <SelectContent>
                {disponiveis.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Cada produto aceita um rascunho por vez.
            </p>
          </div>
          <div>
            <FilterLabel htmlFor="nome-copia">Nome da cópia</FilterLabel>
            <Input id="nome-copia" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={copiar} disabled={salvando || !produtoId}>
            Criar cópia
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
