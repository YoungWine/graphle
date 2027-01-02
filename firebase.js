/* Keep the original Firebase project, Google provider and stats/{uid} documents. */
const status=document.getElementById('syncStatus'),button=document.getElementById('auth'),promptButton=document.getElementById('signupGoogle'),promptStatus=document.getElementById('signupStatus');
const config={
 apiKey:"AIzaSyCZObcaEVkBKWj2OIfc7wsjDPbCvokJMog",
 authDomain:"graphle-5bcbf.firebaseapp.com",
 projectId:"graphle-5bcbf",
 storageBucket:"graphle-5bcbf.firebasestorage.app",
 messagingSenderId:"387361127942",
 appId:"1:387361127942:web:bb70098dbab80a5e5c4d87"
};
const version='https://www.gstatic.com/firebasejs/13.4.0/';
button.disabled=true;promptButton.disabled=true;
try{
 const [{initializeApp},A,F]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(f=>import(version+f)));
 const app=initializeApp(config),auth=A.getAuth(app),db=F.getFirestore(app);
 let unsub=null,generation=0;
 const decode=r=>{let v=null;try{v=JSON.parse(r?.graphleV2||'null')}catch{}return GraphleStore.merge(r,v)};
 function fail(e){status.textContent='Sync unavailable: '+(e.code||e.message)+'. Local progress is retained.'}
 let signingIn=false;
 button.disabled=false;promptButton.disabled=false;
 async function signIn(params=null){
  if(signingIn||auth.currentUser)return;
  signingIn=true;button.disabled=true;promptButton.disabled=true;promptStatus.hidden=true;
  const trigger=params?.trigger||'header';
  if(params)GraphleAnalytics.event('signup_prompt_clicked',params);
  try{
   const result=await A.signInWithPopup(auth,new A.GoogleAuthProvider());
   GraphleAnalytics.event('login',{method:'google'});
   if(params)GraphleAnalytics.event('auth_prompt_completed',{trigger,method:'google'});
   if(A.getAdditionalUserInfo?.(result)?.isNewUser)GraphleAnalytics.event('signup_completed',{trigger,method:'google'});
  }catch(e){
   fail(e);if(params){promptStatus.textContent=e?.code==='auth/popup-closed-by-user'?'Sign-in cancelled. You can keep playing.':'Could not sign in. Try again or keep playing.';promptStatus.hidden=false}
  }finally{signingIn=false;button.disabled=false;promptButton.disabled=false}
 }
 button.onclick=()=>{if(auth.currentUser)A.signOut(auth).catch(fail);else signIn()};
 promptButton.onclick=()=>{const p=GraphleApp.signupTrigger();if(p)signIn(p)};
 A.onAuthStateChanged(auth,async user=>{
  const id=++generation;unsub?.();unsub=null;let queued=false,busy=false;
  button.textContent=user?'Sign out':'Sign in with Google';GraphleApp.setAuthState(user?'account':'guest');
  if(!user){if(GraphleApp.uid())GraphleApp.disconnect();status.textContent='';return}
  status.textContent='Connecting account…';
  const ref=F.doc(db,'stats',user.uid);
  try{
   const snap=await F.getDoc(ref);if(id!==generation)return;
   GraphleApp.openAccount(user,decode(snap.data()));
   async function save(){
    queued=true;if(busy)return;busy=true;
    try{while(queued&&id===generation){queued=false;const local=GraphleApp.snapshot();const combined=await F.runTransaction(db,async tx=>{
      const old=await tx.get(ref),r=old.data()||{},merged=GraphleStore.merge(decode(r),local);
      const payload={uid:user.uid,graphleV2:JSON.stringify(merged)};
      // Keep legacy fields intact. Mirror completed days only, avoiding nulls or partial data old clients misinterpret.
      const complete={...r.days};for(const [d,a] of Object.entries(merged.days))if(a.every(v=>Number.isInteger(v)))complete[d]=a;
      if(Object.keys(complete).length)payload.days=complete;
      tx.set(ref,payload,{merge:true});return merged
     });if(id!==generation)break;GraphleApp.applyRemote(combined);status.textContent='Synced as '+(user.displayName||'Google user')}
    }catch(e){fail(e)}finally{busy=false}
   }
   GraphleApp.setCloud(save);
   unsub=F.onSnapshot(ref,s=>{if(id===generation&&s.exists())GraphleApp.applyRemote(decode(s.data()))},fail);
   await save();
  }catch(e){if(id===generation)fail(e)}
 });
}catch(e){GraphleApp.setAuthState('unavailable');status.textContent='Sign-in unavailable. You can still play and save locally.'}
