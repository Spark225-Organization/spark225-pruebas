import { Link } from "react-router-dom";

const NotFound = () => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8F9FA] p-6 text-center">
    <p className="text-sm font-semibold uppercase tracking-wider text-[#E37439]">Error 404</p>
    <h1 className="text-2xl font-bold text-[#0E1E2A]">Página no encontrada</h1>
    <p className="max-w-sm text-sm text-[#4E5964]">La dirección no existe o cambió. Regrese al inicio para continuar.</p>
    <Link to="/" className="mt-2 rounded-xl bg-[#E37439] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C45B24]">Volver al inicio</Link>
  </div>
);

export default NotFound;
