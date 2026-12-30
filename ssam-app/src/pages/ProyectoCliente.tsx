// «Mi proyecto»: una sola pantalla para el cliente, con su mismo usuario.
import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { VistaProyecto } from "@/components/portal/VistaProyecto";
import { useOperacion } from "@/data/operacion";
import { useAuth } from "@/lib/auth";
import { usePulso } from "@/lib/pulso";
import { cargarProyecto, useVeProyecto, type Proyecto } from "@/lib/proyectoCliente";

const ProyectoCliente = () => {
  const { user } = useAuth();
  const { businessUnits } = useOperacion();
  const ve = useVeProyecto();
  const pulso = usePulso();
  const [p, setP] = useState<{ data: Proyecto | null; error: string | null } | null>(null);
  const [unidad, setUnidad] = useState<string | null>(null);
  const cid = user?.clientId ?? null;
  useEffect(() => {
    if (!cid || !ve) return;
    let vivo = true;
    cargarProyecto(cid).then((r) => vivo && setP(r));
    return () => { vivo = false; };
  }, [cid, ve, pulso]);

  // Un laboratorio puede tener un proyecto por área; el selector solo sale si hay más de uno.
  const areas = useMemo(() => [...new Set([...(p?.data?.trabajos ?? []), ...(p?.data?.resultados ?? [])].map((x) => x.unidad_id ?? ""))], [p]);
  const actual = unidad != null && areas.includes(unidad) ? unidad : areas[0] ?? "";
  const nombreArea = (id: string) => (id ? businessUnits.find((u) => u.id === id)?.name ?? "Proyecto" : "General");

  if (ve === false || !cid) return <Navigate to="/portal" replace />;
  if (ve === null || !p) return <div className="space-y-6"><Skeleton className="h-16 rounded-2xl" /><Skeleton className="h-44 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;
  if (!p.data)
    return (
      <div className="rounded-2xl border border-[#E3E6EA] bg-white py-14 text-center">
        <p className="text-sm font-semibold text-[#0E1E2A]">No pudimos cargar su proyecto.</p>
        <button type="button" onClick={() => cargarProyecto(cid).then(setP)} className="mt-3 h-10 rounded-xl bg-[#E37439] px-4 text-sm font-semibold text-white">Intentar de nuevo</button>
      </div>
    );
  const deArea = <T extends { unidad_id: string | null; publicado?: boolean }>(xs: T[]) => xs.filter((x) => (x.unidad_id ?? "") === actual && x.publicado !== false);
  const proyecto: Proyecto = { trabajos: deArea(p.data.trabajos), resultados: deArea(p.data.resultados), comentarios: deArea(p.data.comentarios) };
  return (
    <div className="mx-auto max-w-6xl pb-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0E1E2A]">Mi proyecto{areas.length === 1 && actual ? `: ${nombreArea(actual)}` : ""}</h1>
          <p className="mt-1 text-[#4E5964]">Cómo van sus resultados y qué estamos haciendo por usted.</p>
        </div>
        {areas.length > 1 && (
          <label className="text-sm text-[#66717C]">Área{" "}
            <select value={actual} onChange={(e) => setUnidad(e.target.value)} className="ml-1 h-10 rounded-xl border border-[#E3E6EA] bg-white px-3 text-sm font-semibold text-[#0E1E2A]">
              {areas.map((a) => <option key={a} value={a}>{nombreArea(a)}</option>)}
            </select>
          </label>
        )}
      </div>
      <VistaProyecto key={actual} clienteId={cid} unidadId={actual || null} proyecto={proyecto} />
    </div>
  );
};
export default ProyectoCliente;
