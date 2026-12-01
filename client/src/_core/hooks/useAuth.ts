import {trpc} from '@/lib/trpc';
import {supabase} from '@/lib/supabase';
import {useSession} from '@/contexts/AuthContext';
export function useAuth(){
  const {session,loading:sessionLoading}=useSession();
  const me=trpc.auth.me.useQuery(undefined,{enabled:!!session,retry:false,staleTime:15000});
  const user=session?me.data??null:null;
  return {user,loading:sessionLoading||!!session&&me.isLoading,error:me.error,isAuthenticated:!!user,logout:async()=>{const {error}=await supabase.auth.signOut();if(error)throw error;}};
}
