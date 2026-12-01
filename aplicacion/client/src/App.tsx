import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/NotFound';
import { Route, Switch, Link } from 'wouter';
import ErrorBoundary from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';
import DashboardLayout from './components/DashboardLayout';
import Operations from './pages/Operations';
import Demo from './pages/Demo';

function OperationalRoute() {return <DashboardLayout><Operations/></DashboardLayout>;}
function Router() {
  return <Switch>
    <Route path="/demostracion"><div className="p-3 text-center bg-amber-50 text-amber-900 text-sm border-b border-amber-200">Demostración anterior con datos ficticios. No registra movimientos. <Link href="/" className="font-semibold underline ml-3">Ir al control operativo</Link></div><Demo/></Route>
    <Route path="/" component={OperationalRoute}/>
    <Route path="/fuera" component={OperationalRoute}/>
    <Route path="/registro" component={OperationalRoute}/>
    <Route path="/equipos" component={OperationalRoute}/>
    <Route path="/configuracion" component={OperationalRoute}/>
    <Route component={NotFound}/>
  </Switch>;
}
export default function App() {return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster position="top-center" richColors/><Router/></TooltipProvider></ThemeProvider></ErrorBoundary>;}
