import {useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Loader2,LockKeyhole,ArrowUpRight} from 'lucide-react';
export default function LoginPanel(){
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[activation,setActivation]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  async function submit(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError('');setMessage('');
    try{
      if(activation){
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}});
        if(error)throw error;
        setMessage(data.session?'Cuenta activada. Comprobando permisos…':'Revisa tu correo y confirma la cuenta. Después vuelve a esta página e inicia sesión. Si ya tienes cuenta, usa Entrar.');
      }else{
        const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;
      }
    }catch(e){const text=e instanceof Error?e.message:'No se pudo iniciar sesión.';setError(text==='Invalid login credentials'?'Correo o contraseña incorrectos. Si es tu primer acceso, activa tu cuenta.':text==='Email not confirmed'?'Confirma primero el enlace que recibiste en tu correo.':text.includes('rate limit')?'Se alcanzó el límite de correos. Espera unos minutos o solicita al administrador una invitación desde Supabase.':text);}
    finally{setBusy(false);}
  }
  return <div className="p-8 md:p-12 flex flex-col justify-center"><LockKeyhole className="w-9 h-9 text-teal-700 mb-5"/><h2 className="text-3xl font-semibold text-slate-800">{activation?'Activa tu cuenta':'Tu control, en un solo lugar'}</h2><p className="text-slate-500 leading-relaxed mt-4 mb-6">Inicia sesión con tu correo autorizado. El catálogo y el historial no son públicos.</p><form onSubmit={submit} className="space-y-4"><div><label htmlFor="login-email" className="text-sm font-medium text-slate-600">Correo electrónico</label><Input id="login-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 h-12 bg-white"/></div><div><label htmlFor="login-password" className="text-sm font-medium text-slate-600">Contraseña</label><Input id="login-password" type="password" autoComplete={activation?'new-password':'current-password'} minLength={activation?8:1} required value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 h-12 bg-white"/></div>{activation&&<p className="text-xs text-slate-500">Usa al menos 8 caracteres. Activar una cuenta no concede acceso: el administrador debe autorizar previamente el correo.</p>}{error&&<p role="alert" className="text-sm text-red-700 bg-red-50 p-3 rounded-lg">{error}</p>}{message&&<p role="status" className="text-sm text-teal-800 bg-teal-50 p-3 rounded-lg">{message}</p>}<Button type="submit" disabled={busy} className="w-full h-14 bg-teal-700 hover:bg-teal-800 text-base">{busy?<Loader2 className="animate-spin"/>:activation?'Activar mi cuenta':'Entrar al control'}<ArrowUpRight className="w-5"/></Button></form><button type="button" className="text-sm text-teal-700 underline underline-offset-4 mt-5 text-left" onClick={()=>{setActivation(!activation);setMessage('');setError('');}}>{activation?'Ya tengo cuenta · Entrar':'Primer acceso · Activar mi cuenta'}</button><p className="text-xs text-slate-500 mt-6">Acceso protegido por Supabase Auth. Requiere internet. No está sincronizado con Google Sheets.</p></div>;
}
