import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/NotFound';
import { Route, Switch, Link } from 'wouter';
import ErrorBoundary from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';
import DashboardLayout from './components/DashboardLayout';
import Operations from './pages/Operations';

function OperationalRoute() {return <DashboardLayout><Operations/></DashboardLayout>;}
function Router() {
  return <Switch>
    <Route path="/" component={OperationalRoute}/>
    <Route path="/fuera" component={OperationalRoute}/>
    <Route path="/registro" component={OperationalRoute}/>
    <Route path="/equipos" component={OperationalRoute}/>
    <Route path="/configuracion" component={OperationalRoute}/>
    <Route component={NotFound}/>
  </Switch>;
}
export default function App() {return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster position="top-center" richColors/><Router/></TooltipProvider></ThemeProvider></ErrorBoundary>;}
