import { useEffect, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { EngravedCodeReader } from '@/lib/engravedCodeReader';
import { Camera, ImagePlus, X, ScanLine, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { normalizeScannedCode, CaptureSource } from '@shared/material';

export default function CodeCapture({onCode,disabled=false}:{onCode:(code:string,source:CaptureSource)=>void;disabled?:boolean}) {
  const [code,setCode]=useState(''),[camera,setCamera]=useState(false),[error,setError]=useState(''),[photoBusy,setPhotoBusy]=useState(false);
  const video=useRef<HTMLVideoElement>(null),controls=useRef<IScannerControls|null>(null),file=useRef<HTMLInputElement>(null);
  const onCodeRef=useRef(onCode);onCodeRef.current=onCode;
  function identify(raw:string,source:CaptureSource) {try {const normalized=normalizeScannedCode(raw);setError('');onCodeRef.current(normalized,source);setCode('');}catch(e){setError((e as Error).message);}}
  useEffect(()=>{
    if(!camera)return;
    let disposed=false,handled=false;const reader=new EngravedCodeReader();
    if(!navigator.mediaDevices?.getUserMedia) {setError('La cámara necesita una conexión HTTPS y un navegador compatible. Abre la aplicación directamente, no dentro de una vista incrustada.');setCamera(false);return;}
    reader.decodeFromConstraints({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}},video.current!, (result,_error,c)=>{
      if(result&&!handled&&!disposed){handled=true;c.stop();identify(result.getText(),'camera');setCamera(false);}
    }).then(c=>{if(disposed)c.stop();else controls.current=c;}).catch(e=>{
      if(disposed)return;setError(e.name==='NotAllowedError'?'Permite el acceso a la cámara. Si la vista previa lo bloquea, abre la aplicación en una pestaña nueva.':'No fue posible abrir la cámara. Puedes leer una foto del QR o escribir el código.');setCamera(false);
    });
    return()=>{disposed=true;controls.current?.stop();controls.current=null;const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop());};
  },[camera]);
  useEffect(()=>{if(disabled)setCamera(false);},[disabled]);
  async function readPhoto(f:File) {
    if(!f.type.startsWith('image/')){setError('Selecciona una imagen de la etiqueta.');return;}
    if(f.size>15*1024*1024){setError('Usa una foto menor a 15 MB.');return;}
    setPhotoBusy(true);setError('');const url=URL.createObjectURL(f);
    try {const result=await new EngravedCodeReader().decodeFromImageUrl(url);identify(result.getText(),'photo');}
    catch {setError('No se encontró un QR o código de barras legible. Acerca la etiqueta, evita reflejos e inténtalo otra vez. No se guardó ningún movimiento.');}
    finally {URL.revokeObjectURL(url);setPhotoBusy(false);if(file.current)file.current.value='';}
  }
  return <div className="space-y-3">
    <label className="text-sm font-semibold text-slate-600" htmlFor="scan-code">Código del equipo</label>
    <div className="relative"><ScanLine className="absolute left-4 top-4 h-5 w-5 text-slate-400"/><Input id="scan-code" autoFocus className="h-14 pl-12 text-lg font-mono bg-white" placeholder="Escanea con la pistola lectora" value={code} disabled={disabled} onChange={e=>setCode(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();identify(code,'scanner');}}}/></div>
    <div className="grid grid-cols-2 gap-2"><Button type="button" variant="outline" className="h-12 bg-white" disabled={disabled||photoBusy} onClick={()=>{setError('');setCamera(!camera);}}><Camera className="h-4 w-4"/>{camera?'Cerrar cámara':'Escanear QR'}</Button><Button type="button" variant="outline" className="h-12 bg-white" disabled={disabled||photoBusy} onClick={()=>file.current?.click()}><ImagePlus className="h-4 w-4"/>{photoBusy?'Leyendo…':'Foto del QR'}</Button></div>
    <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void readPhoto(f);}}/>
    {camera&&<div className="relative overflow-hidden rounded-xl bg-slate-950"><video ref={video} muted playsInline className="w-full aspect-[4/3] object-cover"/><div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="w-40 h-40 border-2 border-white/80 rounded-xl"/></div><Button variant="secondary" size="icon" className="absolute right-2 top-2" onClick={()=>setCamera(false)} aria-label="Cerrar cámara"><X/></Button><p className="absolute bottom-3 inset-x-2 text-center text-xs text-white">Enfoca la etiqueta. La lectura no registra por sí sola.</p></div>}
    {error&&<p role="alert" className="flex gap-2 text-sm text-red-700 bg-red-50 p-3 rounded-lg"><AlertCircle className="w-4 h-4 shrink-0"/>{error}</p>}
    <p className="text-xs text-slate-500 leading-relaxed">La pistola debe funcionar como teclado y enviar Enter. La foto se lee en tu dispositivo; no se sube ni se guarda.</p>
  </div>;
}
