import {useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {LockKeyhole,Loader2} from 'lucide-react';
export default function SetPassword({onDone}:{onDone:()=>void}){
  const [password,setPassword]=useState(''),[repeat,setRepeat]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e:React.FormEvent){e.preventDefault();setError('');if(password!==repeat){setError('Las contraseñas no coinciden.');return;}setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);if(error)setError(error.message);else onDone();}
  return <div className="min-h-screen bg-[#f4f7f7] flex items-center justify-center p-5"><form onSubmit={submit} className="w-full max-w-md bg-white p-8 rounded-2xl shadow-sm space-y-5"><LockKeyhole className="text-teal-700 w-9 h-9"/><h1 className="text-2xl font-semibold">Crea tu contraseña</h1><p className="text-sm text-slate-500">Tu correo ya fue verificado. Elige una contraseña personal para volver a entrar al control de material.</p><div><label htmlFor="set-password" className="text-sm">Nueva contraseña</label><Input id="set-password" className="mt-2 h-12" autoComplete="new-password" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div><div><label htmlFor="repeat-password" className="text-sm">Repetir contraseña</label><Input id="repeat-password" className="mt-2 h-12" autoComplete="new-password" type="password" minLength={8} required value={repeat} onChange={e=>setRepeat(e.target.value)}/></div>{error&&<p className="text-sm text-red-700" role="alert">{error}</p>}<Button type="submit" disabled={busy} className="w-full h-12 bg-teal-700">{busy?<Loader2 className="animate-spin"/>:'Guardar y entrar'}</Button></form></div>;
}
