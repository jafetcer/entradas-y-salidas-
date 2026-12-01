import { KeyLogin } from './TeamAccess';
import { InstallApp } from './InstallApp';
import { profileLabels } from '@shared/access';
import { useAuth } from '@/_core/hooks/useAuth';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { startLogin } from '@/const';
import { useLocation, Link } from 'wouter';
import { LayoutDashboard, PackageOpen, History, QrCode, Settings2, ShieldCheck, LogOut, ScanLine, LockKeyhole } from 'lucide-react';
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';

const menuItems=[
  {icon:LayoutDashboard,label:'Inicio',path:'/'},
  {icon:PackageOpen,label:'Equipos fuera',path:'/fuera'},
  {icon:History,label:'Registro diario',path:'/registro'},
  {icon:QrCode,label:'Equipos y etiquetas',path:'/equipos'},
  {icon:Settings2,label:'Configuración',path:'/configuracion'},
];
export default function DashboardLayout({children}:{children:React.ReactNode}) {
  const {user,loading,logout}=useAuth();const [location,setLocation]=useLocation();
  if(loading)return <DashboardLayoutSkeleton/>;
  if(!user)return <div className="min-h-screen bg-[#f3f6f6] p-6 md:p-12 flex items-center justify-center"><div className="max-w-5xl w-full grid md:grid-cols-2 bg-white rounded-3xl shadow-xl shadow-slate-200/50 overflow-hidden"><div className="p-8 md:p-14 bg-[#143c40] text-white"><div className="flex gap-3 items-center mb-16"><div className="p-2 bg-white/10 rounded-lg"><ScanLine/></div><span className="font-semibold tracking-tight">LOGÍSTICA · CONTROL DE MATERIAL</span></div><h1 className="text-4xl md:text-5xl leading-tight font-semibold tracking-tight">Menos captura.<br/>Más control.</h1><p className="text-teal-100/80 leading-relaxed text-lg mt-6">Identifica cada equipo. Confirma su salida o retorno. Consulta lo que sigue fuera.</p><div className="mt-10 space-y-4 text-sm"><p className="flex gap-3"><ShieldCheck className="w-5"/>Historial protegido y guardado en base de datos</p><p className="flex gap-3"><QrCode className="w-5"/>Pistola lectora, cámara o foto de la etiqueta</p></div></div><div className="p-8 md:p-14 flex flex-col justify-center"><LockKeyhole className="w-9 h-9 text-teal-700 mb-6"/><h2 className="text-3xl font-semibold text-slate-800">Tu control, en un solo lugar</h2><p className="text-slate-500 leading-relaxed mt-4 mb-8">Inicia sesión con la clave personal que te entregó tu administrador.</p><KeyLogin/>{import.meta.env.VITE_OAUTH_PORTAL_URL && <Button variant="outline" className="mt-3" onClick={startLogin}>Entrar con Manus</Button>}<InstallApp/><p className="text-xs text-slate-500 mt-5">Esta aplicación no está sincronizada con Google Sheets. Requiere conexión a internet.</p><Link href="/demostracion" className="text-sm text-teal-700 underline underline-offset-4 mt-8">Ver la demostración anterior</Link></div></div></div>;
  return <SidebarProvider style={{'--sidebar-width':'235px'} as React.CSSProperties}>
    <Sidebar collapsible="icon" className="border-r border-slate-200/70" >
      <SidebarHeader className="p-5 h-24 justify-center"><div className="flex items-center gap-3"><div className="w-10 h-10 bg-teal-800 rounded-xl flex items-center justify-center text-white shrink-0"><ScanLine className="w-6 h-6"/></div><div className="group-data-[collapsible=icon]:hidden"><p className="text-base font-semibold tracking-tight">Control de material</p><p className="text-[10px] tracking-[.15em] text-slate-500 mt-1">LOGÍSTICA QUIRÚRGICA</p></div></div></SidebarHeader>
      <SidebarContent className="px-3"><p className="px-3 py-4 text-[10px] text-slate-400 tracking-[.15em] group-data-[collapsible=icon]:hidden">OPERACIÓN</p><SidebarMenu>{menuItems.filter(item=>item.path!=="/configuracion"||user.profile==="admin").map(item=><SidebarMenuItem key={item.path}><SidebarMenuButton className="h-12 px-3 rounded-xl mb-1 text-[14px] data-[active=true]:bg-teal-50 data-[active=true]:text-teal-800 data-[active=true]:font-semibold" isActive={location===item.path} onClick={()=>setLocation(item.path)} tooltip={item.label}><item.icon className="w-5 h-5"/><span>{item.label}</span></SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu><div className="mt-auto m-2 p-4 bg-white rounded-xl border border-slate-100 text-xs text-slate-500 leading-relaxed group-data-[collapsible=icon]:hidden"><ShieldCheck className="text-teal-700 mb-2 w-5"/>El estado refleja custodia y tiempo fuera. No certifica esterilidad.</div></SidebarContent>
      <SidebarFooter className="p-4 border-t border-slate-100"><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-full bg-teal-100 text-teal-900 flex justify-center items-center font-semibold shrink-0">{user.name?.charAt(0)||'A'}</div><div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden"><p className="text-sm truncate font-medium">{user.name||'Administrador'}</p><p className="text-xs text-slate-400">{user.profile ? profileLabels[user.profile] : "Sin acceso al inventario"}</p></div><Button variant="ghost" size="icon" onClick={()=>void logout()} aria-label="Cerrar sesión"><LogOut className="w-4"/></Button></div></SidebarFooter>
    </Sidebar>
    <SidebarInset className="bg-[#f4f7f7]"><div className="sticky top-0 z-20 bg-[#f4f7f7]/95 backdrop-blur border-b border-slate-200/50 px-4 md:px-8 h-16 flex items-center justify-between"><div className="flex items-center gap-3"><SidebarTrigger/><span className="text-sm text-slate-500">{menuItems.find(i=>i.path===location)?.label||'Control de material'}</span></div><div className="flex items-center gap-2 text-xs text-teal-800"><span className="w-2 h-2 rounded-full bg-teal-600"/>Registro privado</div></div><main className="p-4 md:p-8 max-w-[1500px] w-full mx-auto">{location==="/configuracion"&&user.profile!=="admin" ? <p>Esta sección requiere el perfil de administrador.</p> : children}<InstallApp/></main></SidebarInset>
  </SidebarProvider>;
}
