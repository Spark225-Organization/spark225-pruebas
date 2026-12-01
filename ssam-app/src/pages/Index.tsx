import { useAuth } from "@/lib/auth";
import { ManagementDashboard } from "./ManagementDashboard";
import { OperationalDashboard } from "./OperationalDashboard";
import { Composicion } from "@/components/Composicion";

const Index = () => {
  const { user } = useAuth();
  // Admin: dashboard de dirección. Roles operativos: dashboard operativo.
  // El modo programador (Bloque 9) puede poner bloques propios antes o después del tablero.
  return (
    <Composicion
      pagina="interno.inicio"
      className="space-y-6"
      secciones={{ contenido: user?.role === "admin" ? <ManagementDashboard /> : <OperationalDashboard /> }}
    />
  );
};

export default Index;
