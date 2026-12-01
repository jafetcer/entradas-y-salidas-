import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { profiles, profileLabels, type Profile } from "@shared/access";

export function KeyLogin() {
  const [key, setKey] = useState("");
  const utils = trpc.useUtils();
  const login = trpc.access.login.useMutation({
    async onSuccess() {
      try { sessionStorage.removeItem("manus-cookie"); } catch {}
      setKey("");
      await utils.auth.me.invalidate();
    },
  });

  return <form className="space-y-3" onSubmit={event => {
    event.preventDefault();
    login.mutate(key);
  }}>
    <label htmlFor="access-key" className="text-sm font-medium">Clave personal</label>
    <Input id="access-key" type="password" autoCapitalize="none" autoComplete="current-password" value={key} onChange={event => setKey(event.target.value)} required />
    {login.error && <p role="alert" className="text-sm text-red-700">{login.error.message}</p>}
    <Button type="submit" className="w-full bg-teal-700" disabled={key.trim().length !== 43 || login.isPending}>Iniciar sesión</Button>
  </form>;
}

export function TeamAccess({ currentUser }: { currentUser: number }) {
  const [name, setName] = useState("");
  const [profile, setProfile] = useState<Profile>("operator");

  const [confirmId, setConfirmId] = useState<number>();
  const utils = trpc.useUtils();
  const list = trpc.access.list.useQuery();
  const create = trpc.access.create.useMutation({
    onSuccess() {
      setName("");
      void utils.access.list.invalidate();
    },
  });
  const newKey = create.data?.key;
  const revoke = trpc.access.revoke.useMutation({
    onSuccess() {
      setConfirmId(undefined);
      void utils.access.list.invalidate();
    },
  });

  return <section className="surface space-y-4 p-5">
    <h2 className="text-lg font-semibold">Accesos del equipo</h2>
    <p className="text-sm text-slate-600">El administrador gestiona accesos y configuración. El operador registra movimientos. El perfil consulta puede ver el inventario y el historial.</p>
    <form className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end" onSubmit={event => {
      event.preventDefault();
      create.mutate({ name, profile });
    }}>
      <label className="space-y-1 text-sm"><span>Nombre</span><Input value={name} maxLength={200} onChange={event => setName(event.target.value)} required /></label>
      <label className="space-y-1 text-sm"><span>Perfil</span><select className="operation-select" value={profile} onChange={event => setProfile(event.target.value as Profile)}>
        {profiles.map(value => <option key={value} value={value}>{profileLabels[value]}</option>)}
      </select></label>
      <Button type="submit" className="bg-teal-700" disabled={!!newKey || create.isPending || name.trim().length < 2}>Generar clave</Button>
    </form>
    {newKey && <div className="space-y-2 rounded-lg bg-teal-50 p-4">
      <label htmlFor="new-access-key" className="text-sm">Copia la clave y entrégala en privado. Solo se muestra aquí.</label>
      <Input id="new-access-key" readOnly value={newKey} onFocus={event => event.target.select()} />
      <Button variant="outline" onClick={() => create.reset()}>Ya guardé la clave</Button>
    </div>}
    {(list.error || create.error || revoke.error) && <p role="alert" className="text-sm text-red-700">{(list.error || create.error || revoke.error)?.message}</p>}
    {list.isPending && <p role="status">Cargando accesos…</p>}
    <ul className="divide-y">
      {list.data?.map(account => <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div><p className="font-medium">{account.name}</p><p className="text-sm text-slate-600">{profileLabels[account.profile]}{account.id === currentUser && " · Tu cuenta"}</p></div>
        {account.id !== currentUser && (confirmId === account.id
          ? <div className="flex gap-2"><Button variant="outline" onClick={() => setConfirmId(undefined)}>Cancelar</Button><Button variant="destructive" disabled={revoke.isPending} onClick={() => revoke.mutate(account.id)}>Confirmar revocación</Button></div>
          : <Button variant="outline" onClick={() => setConfirmId(account.id)}>Revocar</Button>)}
      </li>)}
    </ul>
  </section>;
}
