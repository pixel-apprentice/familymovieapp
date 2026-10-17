import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { auth, db } from '../services/firebase';
import { onAuthStateChanged, signInWithCustomToken, signOut, type User } from 'firebase/auth';
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore';
import { authRequest } from '../services/apiClient';

interface AuthContextType { user: User | null; loading: boolean; error: Error | null; logout: () => Promise<void> }
const AuthContext = createContext<AuthContextType>({user:null,loading:true,error:null,logout:async()=>{}});
export function AuthProvider({children}: {children:React.ReactNode}) {
 const [user,setUser]=useState<User|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState<Error|null>(null);
 const [remember,setRemember]=useState(true);
 const mounted=useRef(true);
 const booting=useRef<Promise<void>|null>(null);
 const clear=useCallback(async()=>{
   setUser(null);
   if(auth) await signOut(auth);
   for(const key of ['localMovies','localTurn','fmn_profiles_cache','fmn_turn_cache','fmn_invite_code']) localStorage.removeItem(key);
   // Children unmount before the persistence connection is terminated.
   await new Promise(resolve=>setTimeout(resolve,0));
   if(db) { await terminate(db); await clearIndexedDbPersistence(db).catch(()=>{}); }
 },[]);
 const bootstrap=useCallback(async(path='/auth/bootstrap')=>{
   if(booting.current) return booting.current;
   booting.current=(async()=>{
   setLoading(true); setError(null);
   try {
     if(!auth) throw new Error('Movie Night is not configured on this address.');
     const session=await authRequest<{customToken:string}>(path);
     const result=await signInWithCustomToken(auth,session.customToken);
     const token=await result.user.getIdTokenResult();
     if(token.claims.family_device!==true) {await signOut(auth); throw new Error('This device does not have family access.');}
     if(mounted.current) { setUser(result.user); window.history.replaceState({}, '', location.pathname); }
   } catch(cause) {if(mounted.current) {setUser(null);setError(cause instanceof Error?cause:new Error('Sign-in failed.'));}}
   finally {if(mounted.current) setLoading(false);}
   })();
   try {await booting.current;} finally {booting.current=null;}
 },[]);
 useEffect(()=>{
   mounted.current=true;
   if(new URLSearchParams(location.search).has('signedOut')) setLoading(false);
   else void bootstrap(new URLSearchParams(location.search).has('home') ? '/auth/enroll/home' : '/auth/bootstrap');
   return()=>{mounted.current=false;};
 },[bootstrap]);
 useEffect(()=>{
   if(!user || !auth) return;
   return onAuthStateChanged(auth,current=>{if(!current){setUser(null);setError(new Error('Please authorize this device again.'));}});
 },[user]);
 useEffect(()=>{
   if(!user) return;
   let checking=false;
   const check=async()=>{
     if(checking || document.visibilityState==='hidden') return; checking=true;
     try {await authRequest('/auth/status');}
     catch(cause) {
       // Network failures do not prove revocation. A denied status will fail closed;
       // temporarily block the UI as well when identity cannot be checked.
       setError(cause instanceof Error?cause:new Error('Could not verify this device.'));
       await clear();
     } finally {checking=false;}
   };
   const timer=window.setInterval(()=>void check(),5*60*1000);
   const foreground=()=>{if(document.visibilityState==='visible') void check();};
   const denied=()=>{setError(new Error('Please authorize this device again.'));void clear();};
   document.addEventListener('visibilitychange',foreground); window.addEventListener('fmn:authorization-lost',denied);
   return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',foreground);window.removeEventListener('fmn:authorization-lost',denied);};
 },[user,clear]);
 const logout=async()=>{await authRequest('/auth/logout');await clear();location.replace('/?signedOut=1');};
 const verify=async()=>{
   try {setError(null);const data=await authRequest<{url:string}>('/auth/email/start',{remember});location.assign(data.url);}
   catch(cause){setError(cause instanceof Error?cause:new Error('Email sign-in failed.'));}
 };
 if(loading || !user) return <main className="min-h-screen flex items-center justify-center bg-theme-base text-theme-text px-6" style={{paddingTop:'env(safe-area-inset-top)',paddingBottom:'env(safe-area-inset-bottom)'}}>
   <section className="w-full max-w-sm space-y-5 text-center">
     <div className="text-5xl" aria-hidden="true">🍕</div>
     <h1 className="text-2xl font-bold">Family Movie Night</h1>
     {loading ? <p role="status">Checking this device…</p> : <>
       <p>At home, this device can be trusted automatically. Away from home, verify your family email.</p>
       {error && <p role="alert" className="text-sm text-theme-muted">{error.message}</p>}
       <label className="flex items-center justify-center gap-3"><input type="checkbox" className="text-base" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Remember this device</label>
       <button className="w-full rounded-xl p-3 bg-theme-primary text-theme-base font-bold" onClick={()=>void verify()}>Verify family email</button>
       <button className="w-full rounded-xl p-3 border border-theme-border" onClick={()=>{location.href='/?home=1';}}>Use my home connection</button>
       <button className="w-full rounded-xl p-3 text-theme-muted" onClick={()=>location.reload()}>Try again</button>
     </>}
   </section>
 </main>;
 return <AuthContext.Provider value={{user,loading,error,logout}}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
