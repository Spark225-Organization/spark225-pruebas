// Dudas de contenido (retro del área médica, 16 dic 2026, punto 1): durante el diseño,
// el equipo pregunta aquí lo que no está claro (por ejemplo, diseño al médico) y la
// respuesta queda en el mismo hilo. Son comentarios internos con tipo 'duda'
// (SQL 20): el cliente nunca los ve. Mientras haya dudas abiertas, el checklist
// de envío no deja mandar el material al cliente.
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { HelpCircle, CheckCircle2, RotateCcw, Send, Loader2, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { commentsApi } from "@/lib/commentsApi";
import { mutateCreateComment } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/statusModel";
import type { Comment, TeamMember } from "@/lib/api-types";
import { cn } from "@/lib/utils";

export const esDuda = (c: Comment) => c.tipo === "duda";
/** Dudas principales (no respuestas) que siguen abiertas. */
export const dudasAbiertas = (cs: Comment[]) => cs.filter((c) => esDuda(c) && !c.parent_id && c.estado !== "resuelto");

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";

export function DudasContenido({
  materialId,
  comments,
  team,
  onCambio,
}: {
  materialId: string;
  comments: Comment[];
  team: TeamMember[];
  onCambio: () => void;
}) {
  const { user, can } = useAuth();
  const [texto, setTexto] = useState("");
  const [para, setPara] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [verResueltas, setVerResueltas] = useState(false);

  const equipo = useMemo(
    () => team.filter((t) => t.role !== "client" && t.id !== user?.id && t.status !== "inactivo" && t.status !== "inactive"),
    [team, user?.id],
  );
  const nombre = (id?: string | null) => (id ? team.find((t) => t.id === id)?.name ?? "Equipo" : null);

  const { abiertas, resueltas, respuestas } = useMemo(() => {
    const dudas = comments.filter(esDuda);
    const principales = dudas
      .filter((c) => !c.parent_id)
      .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
    const resp = new Map<string, Comment[]>();
    for (const c of dudas.filter((c) => c.parent_id)) {
      const l = resp.get(c.parent_id!) ?? [];
      l.push(c);
      resp.set(c.parent_id!, l);
    }
    for (const l of resp.values()) l.sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
    return {
      abiertas: principales.filter((c) => c.estado !== "resuelto"),
      resueltas: principales.filter((c) => c.estado === "resuelto").reverse(),
      respuestas: resp,
    };
  }, [comments]);

  const preguntar = async () => {
    if (!user || !texto.trim()) return;
    setEnviando(true);
    const res = await mutateCreateComment({
      material_id: materialId,
      author_id: user.id,
      body: texto.trim(),
      interno: true,
      tipo: "duda",
      dirigido_a: para || null,
    });
    setEnviando(false);
    if (res.error) {
      toast.error(/tipo|dirigido_a/.test(res.error) ? "Las dudas aún no están activas en la base (falta el SQL 20)." : res.error);
      return;
    }
    setTexto("");
    toast.success(para ? `Duda enviada a ${nombre(para)}.` : "Duda registrada.");
    onCambio();
  };

  const total = abiertas.length;

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-[#E37439]" />
              Dudas de contenido
            </CardTitle>
            <CardDescription>Pregunta al médico o al equipo mientras se diseña. El cliente no las ve.</CardDescription>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
              total ? "bg-[#F5C245]/20 text-[#8A5A00]" : "bg-[#2E9E5B]/10 text-[#2E9E5B]",
            )}
          >
            {total ? `${total} abierta${total === 1 ? "" : "s"}` : "Sin dudas abiertas"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {abiertas.map((d) => (
          <Duda key={d.id} d={d} respuestas={respuestas.get(d.id) ?? []} nombre={nombre} onCambio={onCambio} materialId={materialId} />
        ))}

        {can("comment") && (
          <div className="rounded-xl border border-dashed border-border p-3">
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={2}
              placeholder="Ej.: ¿La dosis de la lámina 3 va con la indicación nueva o la anterior?"
              className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Para
                <select
                  value={para}
                  onChange={(e) => setPara(e.target.value)}
                  className="h-8 rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-[#E37439]"
                >
                  <option value="">Todo el equipo</option>
                  {equipo.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={preguntar}
                disabled={!texto.trim() || enviando}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#E37439] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#C45B24] active:scale-[0.97] disabled:opacity-40"
              >
                {enviando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Preguntar
              </button>
            </div>
          </div>
        )}

        {resueltas.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setVerResueltas((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              aria-expanded={verResueltas}
            >
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", verResueltas && "rotate-180")} />
              {verResueltas ? "Ocultar" : "Ver"} resueltas ({resueltas.length})
            </button>
            {verResueltas && (
              <div className="mt-2 space-y-2">
                {resueltas.map((d) => (
                  <Duda key={d.id} d={d} respuestas={respuestas.get(d.id) ?? []} nombre={nombre} onCambio={onCambio} materialId={materialId} />
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Duda({
  d,
  respuestas,
  nombre,
  onCambio,
  materialId,
}: {
  d: Comment;
  respuestas: Comment[];
  nombre: (id?: string | null) => string | null;
  onCambio: () => void;
  materialId: string;
}) {
  const { user, can } = useAuth();
  const [resp, setResp] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const resuelta = d.estado === "resuelto";
  const para = nombre(d.dirigido_a);

  const responder = async () => {
    if (!user || !resp.trim()) return;
    setOcupado(true);
    const res = await mutateCreateComment({
      material_id: materialId,
      author_id: user.id,
      body: resp.trim(),
      interno: true,
      tipo: "duda",
      parent_id: d.id,
    });
    setOcupado(false);
    if (res.error) return toast.error(res.error);
    setResp("");
    onCambio();
  };

  const marcar = async (r: boolean) => {
    if (!user) return;
    setOcupado(true);
    const res = await commentsApi.resolverDuda(d.id, r, user.id);
    setOcupado(false);
    if (res.error) return toast.error(res.error);
    toast.success(r ? "Duda resuelta." : "Duda reabierta.");
    onCambio();
  };

  return (
    <div className={cn("rounded-xl border p-3", resuelta ? "border-border bg-muted/30" : "border-[#F5C245]/50 bg-[#F5C245]/[0.06]")}>
      <div className="flex items-start gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#4E5964] text-[10px] font-bold text-white">
          {iniciales(d.author_name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{d.author_name}</span>
            {para && <> → <span className="font-semibold text-foreground">{para}</span></>}
            {" · "}
            {formatDate(d.created_at)}
          </p>
          <p className={cn("mt-1 text-sm leading-relaxed", resuelta && "text-muted-foreground")}>{d.body}</p>

          {respuestas.length > 0 && (
            <div className="mt-2 space-y-1.5 border-l-2 border-border pl-3">
              {respuestas.map((r) => (
                <div key={r.id}>
                  <p className="text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">{r.author_name}</span> · {formatDate(r.created_at)}
                  </p>
                  <p className="text-sm leading-relaxed">{r.body}</p>
                </div>
              ))}
            </div>
          )}

          {resuelta && d.resuelto_at && (
            <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#2E9E5B]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Resuelta{nombre(d.resuelto_por) ? ` por ${nombre(d.resuelto_por)}` : ""} · {formatDate(d.resuelto_at)}
            </p>
          )}

          {can("comment") && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {!resuelta && (
                <>
                  <input
                    value={resp}
                    onChange={(e) => setResp(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && responder()}
                    placeholder="Responder…"
                    className="h-8 min-w-[160px] flex-1 rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-[#E37439]"
                  />
                  <button
                    type="button"
                    onClick={responder}
                    disabled={!resp.trim() || ocupado}
                    className="h-8 rounded-lg px-2.5 text-xs font-semibold text-[#E37439] hover:bg-[#E37439]/10 disabled:opacity-40"
                  >
                    Responder
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => marcar(!resuelta)}
                disabled={ocupado}
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors disabled:opacity-40",
                  resuelta ? "text-muted-foreground hover:bg-muted" : "bg-[#2E9E5B]/10 text-[#2E9E5B] hover:bg-[#2E9E5B]/15",
                )}
              >
                {resuelta ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {resuelta ? "Reabrir" : "Marcar resuelta"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
