// Aviso flotante del modo demo: recuerda que los datos son ficticios y deja
// cambiar de rol sin buscar el menú.
import { Repeat } from "lucide-react";
import { DEMO, rolDemo, salirDemo, laboratorioDemo, perfilInternoDemo } from "@/lib/demo/demoState";

const DemoBanner = () => {
  if (!DEMO || !rolDemo()) return null;
  const r = rolDemo();
  const rol = r === "client" ? `cliente · ${laboratorioDemo().nombre}` : r === "disenador" ? "Paco (diseño)" : r === "interno" ? `${perfilInternoDemo().nombre} · ${perfilInternoDemo().rol.toLowerCase()}` : "administrador";
  return (
    // z-40: queda debajo de paneles y diálogos (z-50) para no tapar sus botones.
    <div className={`fixed bottom-20 left-4 z-40 md:bottom-6 ${r === "client" ? "" : "md:left-[17rem]"} flex items-center gap-3 rounded-full border border-border bg-card/95 py-1.5 pl-4 pr-1.5 text-xs shadow-card backdrop-blur`}>
      <span className="text-muted-foreground">
        Demo como <b className="text-foreground">{rol}</b> · datos ficticios
      </span>
      <button
        type="button"
        onClick={salirDemo}
        className="inline-flex items-center gap-1 rounded-full bg-[#E37439] px-3 py-1 font-semibold text-white hover:bg-[#C45B24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E37439]"
      >
        <Repeat className="h-3.5 w-3.5" />
        Cambiar rol
      </button>
    </div>
  );
};

export default DemoBanner;
