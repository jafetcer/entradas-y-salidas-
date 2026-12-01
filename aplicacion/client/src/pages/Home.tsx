import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Bell, Download, BarChart3, Phone, Settings, HelpCircle, CheckCircle, AlertTriangle, Truck, Warehouse } from "lucide-react";
import { useEffect, useState } from "react";

export default function Home() {
  // The useAuth hook provides authentication state.
  // To implement login/logout, call logout(), or start login from an event
  // handler: onClick={() => startLogin()} (imported from "@/const"). Never call
  // startLogin() during render (no href={startLogin()}) — it mints a one-time
  // nonce cookie and must run only at the moment of navigation.
  let { user, loading, error, isAuthenticated, logout } = useAuth();

  const [currentTime, setCurrentTime] = useState<string>("");
  const [currentDate, setCurrentDate] = useState<string>("");

  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      const time = now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
      const date = now.toLocaleDateString("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      setCurrentTime(time);
      setCurrentDate("Hoy, " + date.charAt(0).toUpperCase() + date.slice(1));
    };

    updateDateTime();
    const interval = setInterval(updateDateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* HEADER */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-2">Control de Inventario</h1>
            <p className="text-lg text-slate-600">Equipos Quirúrgicos en Centros de Trabajo</p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold text-slate-900">{currentTime}</div>
            <div className="text-sm text-slate-600 mt-1">{currentDate}</div>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6 text-center">
              <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
              <div className="text-3xl font-bold text-slate-900 mb-1">24</div>
              <p className="text-sm text-slate-600">Equipos en Circulación</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6 text-center">
              <Warehouse className="w-10 h-10 text-blue-500 mx-auto mb-3" />
              <div className="text-3xl font-bold text-slate-900 mb-1">8</div>
              <p className="text-sm text-slate-600">En Almacén</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6 text-center">
              <Truck className="w-10 h-10 text-amber-500 mx-auto mb-3" />
              <div className="text-3xl font-bold text-slate-900 mb-1">3</div>
              <p className="text-sm text-slate-600">En Tránsito</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow bg-red-50">
            <CardContent className="p-6 text-center">
              <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
              <div className="text-3xl font-bold text-slate-900 mb-1">1</div>
              <p className="text-sm text-slate-600">Requiere Atención</p>
            </CardContent>
          </Card>
        </div>

        {/* MAIN CONTENT GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* TABLA DE EQUIPOS */}
          <div className="lg:col-span-2">
            <Card className="border-0 shadow-lg">
              <CardHeader className="border-b border-slate-200 pb-4">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  Estado de Equipos
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">ID del Equipo</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">Ubicación</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">Estado</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">Última Actualización</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { id: "SET-RODILLA-001", location: "Hospital Central - Quirófano 3", status: "En Hospital", time: "Hace 2 horas", statusColor: "bg-blue-100 text-blue-700" },
                        { id: "SET-CADERA-012", location: "Hospital San José", status: "En Hospital", time: "Hace 4 horas", statusColor: "bg-blue-100 text-blue-700" },
                        { id: "SET-COLUMNA-005", location: "En tránsito a Hospital del Sur", status: "En Tránsito", time: "Hace 30 min", statusColor: "bg-amber-100 text-amber-700" },
                        { id: "SET-RODILLA-008", location: "Almacén Central", status: "En Almacén", time: "Hace 1 hora", statusColor: "bg-emerald-100 text-emerald-700" },
                        { id: "SET-CADERA-003", location: "Hospital Central - Quirófano 1", status: "⚠️ Alerta", time: "Hace 18 horas", statusColor: "bg-red-100 text-red-700 animate-pulse" },
                        { id: "SET-COLUMNA-010", location: "Almacén Central", status: "En Almacén", time: "Hace 3 horas", statusColor: "bg-emerald-100 text-emerald-700" },
                      ].map((row) => (
                        <tr key={row.id} className="border-b border-slate-200 hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 text-sm font-semibold text-blue-600">{row.id}</td>
                          <td className="px-6 py-4 text-sm text-slate-700">{row.location}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${row.statusColor}`}>
                              {row.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">{row.time}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ALERTAS SIDEBAR */}
          <div>
            <Card className="border-0 shadow-lg">
              <CardHeader className="border-b border-slate-200 pb-4">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Bell className="w-5 h-5 text-blue-600" />
                  Alertas Activas
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-lg">
                  <div className="flex gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm text-red-900">Equipo sin retiro</p>
                      <p className="text-xs text-red-700 mt-1">SET-CADERA-003 lleva 18 horas en Hospital Central.</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-amber-50 border-l-4 border-amber-500 rounded-lg">
                  <div className="flex gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm text-amber-900">Equipo en tránsito</p>
                      <p className="text-xs text-amber-700 mt-1">SET-COLUMNA-005 en camino. Llegada: 30 min.</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg">
                  <div className="flex gap-3">
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm text-emerald-900">Todos rastreados</p>
                      <p className="text-xs text-emerald-700 mt-1">100% de equipos actualizados en 24 horas.</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* BOTTOM SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* CHART */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="border-b border-slate-200 pb-4">
              <CardTitle className="flex items-center gap-2 text-xl">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                Distribución por Ubicación
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex items-end justify-around h-64 gap-4">
                {[
                  { label: "Hospital Central", value: 18, height: "75%" },
                  { label: "Hospital San José", value: 8, height: "45%" },
                  { label: "Almacén", value: 12, height: "60%" },
                  { label: "En Tránsito", value: 3, height: "25%" },
                ].map((bar) => (
                  <div key={bar.label} className="flex flex-col items-center gap-2 flex-1">
                    <div className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-lg hover:from-blue-700 hover:to-blue-500 transition-colors" style={{ height: bar.height }}></div>
                    <p className="text-xs text-slate-600 text-center">{bar.label}</p>
                    <p className="text-sm font-bold text-slate-900">{bar.value}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* ACTION BUTTONS */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="border-b border-slate-200 pb-4">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Phone className="w-5 h-5 text-blue-600" />
                Acciones Rápidas
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-3">
              <Button className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base rounded-lg flex items-center justify-center gap-2">
                <Phone className="w-5 h-5" />
                Contactar Técnico
              </Button>
              <Button className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base rounded-lg flex items-center justify-center gap-2">
                <Download className="w-5 h-5" />
                Descargar Reporte
              </Button>
              <Button variant="outline" className="w-full h-12 border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-base rounded-lg flex items-center justify-center gap-2">
                <Settings className="w-5 h-5" />
                Configuración
              </Button>
              <Button variant="outline" className="w-full h-12 border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-base rounded-lg flex items-center justify-center gap-2">
                <HelpCircle className="w-5 h-5" />
                Ayuda
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* FOOTER */}
        <div className="text-center mt-12 text-sm text-slate-600">
          <p>Dashboard de Control de Inventario | Actualización automática cada 5 minutos</p>
        </div>
      </div>
    </div>
  );
}
