import {createContext,useContext,useEffect,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {supabase,initialAuthType} from '@/lib/supabase';
import {useQueryClient} from '@tanstack/react-query';
const AuthContext=createContext<{session:Session|null;loading:boolean;needsPassword:boolean;finishPassword:()=>void}>({session:null,loading:true,needsPassword:false,finishPassword:()=>{}});
export function AuthProvider({children}:{children:React.ReactNode}){
  const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[needsPassword,setNeedsPassword]=useState(initialAuthType==='invite'||initialAuthType==='recovery');
  const queryClient=useQueryClient();
  useEffect(()=>{
    let active=true;
    void supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);setLoading(false);}});
    const {data}=supabase.auth.onAuthStateChange((event,next)=>{
      if(!active)return;
      setSession(next);setLoading(false);
      if(event==='PASSWORD_RECOVERY')setNeedsPassword(true);
      if(event==='SIGNED_OUT')setNeedsPassword(false);
      if(event==='SIGNED_OUT'||event==='SIGNED_IN')queueMicrotask(()=>{queryClient.clear();});
    });
    return ()=>{active=false;data.subscription.unsubscribe();};
  },[queryClient]);
  return <AuthContext.Provider value={{session,loading,needsPassword,finishPassword:()=>setNeedsPassword(false)}}>{children}</AuthContext.Provider>;
}
export const useSession=()=>useContext(AuthContext);
