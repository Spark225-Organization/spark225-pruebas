import { useAuth } from "@/lib/auth";
import { ManagementDashboard } from "./ManagementDashboard";
import { OperationalDashboard } from "./OperationalDashboard";
import { Composicion } from "@/components/Composicion";

const Index = () => {
  const { user } = useAuth();
  // Admin, Medical y Creativo: Panorama de operación (acotado a sus clientes si no es admin). Veeva: dashboard operativo.
  // El modo programador (Bloque 9) puede poner bloques propios antes o después del tablero.
  return (
    <Composicion
      pagina="interno.inicio"
      className="space-y-6"
      secciones={{ contenido: user?.role === "admin" || user?.role === "medical" || user?.role === "creative" ? <ManagementDashboard /> : <OperationalDashboard /> }}
    />
  );
};

export default Index;
