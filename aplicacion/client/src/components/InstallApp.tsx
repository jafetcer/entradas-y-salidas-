import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

let pendingPrompt: InstallPrompt | undefined;
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  pendingPrompt = event as InstallPrompt;
});

export function InstallApp() {
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState(() =>
    window.matchMedia("(display-mode: standalone)").matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone
  );

  useEffect(() => {
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  if (installed) return null;

  return <div className="mt-4">
    <Button variant="outline" onClick={async () => {
      if (!pendingPrompt) {
        setOpen(!open);
        return;
      }
      const prompt = pendingPrompt;
      pendingPrompt = undefined;
      try {
        await prompt.prompt();
      } catch {
        setOpen(true);
      }
    }}>Instalar en el celular</Button>
    {open && <div className="mt-3 space-y-2 text-sm text-slate-600">
      <p><strong>iPhone</strong> Abre esta página en Safari, toca Compartir y elige Añadir a pantalla de inicio.</p>
      <p><strong>Android</strong> Abre esta página en Chrome y elige Instalar aplicación o Añadir a pantalla de inicio en el menú.</p>
    </div>}
  </div>;
}
