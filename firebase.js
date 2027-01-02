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
 const P=window.GraphleProfile;
 // A named app gives private challenges an anonymous identity independent of Google sign-in.
 if(window.GraphleChallenge){
  let challengeApp,challengeAuth,challengeDb,authReady,guestPromise;
  const init=()=>{if(!challengeApp){challengeApp=initializeApp(config,'graphle-challenges');challengeAuth=A.getAuth(challengeApp);challengeDb=F.getFirestore(challengeApp);authReady=typeof challengeAuth.authStateReady==='function'?challengeAuth.authStateReady():Promise.resolve()}};
  const roomRef=id=>F.doc(challengeDb,'challenges',id);
  const get=async id=>{init();const s=await F.getDoc(roomRef(id));return s.exists()?s.data():null};
  window.GraphleChallenge.configure({
   current:()=>challengeAuth?.currentUser?.uid||null,
   async user(){init();await authReady;if(challengeAuth.currentUser)return challengeAuth.currentUser.uid;
    if(!guestPromise)guestPromise=A.signInAnonymously(challengeAuth).finally(()=>guestPromise=null);
    return (await guestPromise).user.uid},
   get,
   async create(id,data){await F.setDoc(roomRef(id),{...data,createdAt:F.serverTimestamp()})},
   async join(id,uid){return F.runTransaction(challengeDb,async tx=>{const ref=roomRef(id),s=await tx.get(ref),d=s.data();if(!d)throw Error('Missing room');if(d.host===uid||d.guest===uid)return false;if(d.guest)throw Error('Full');tx.update(ref,{guest:uid});return true})},
   async finish(id,uid,results){return F.runTransaction(challengeDb,async tx=>{const ref=roomRef(id),s=await tx.get(ref),d=s.data();const side=d?.host===uid?'host':d?.guest===uid?'guest':null;if(!side)throw Error('Not a player');if(d[side+'Result']!==null)return {wrote:false};tx.update(ref,{[side+'Result']:results});return {wrote:true,otherResults:d[(side==='host'?'guest':'host')+'Result']}})},
   watch(id,cb,err){return F.onSnapshot(roomRef(id),s=>cb(s.data()),err)}
  })
 }

 P.setLoader(async mode=>{
  const d=Mathle.day(),dayField=mode==='pro'?'proLastDay':'dailyLastDay',scoreField=mode==='pro'?'proStreak':'dailyStreak';
  const q=F.query(F.collection(db,'leaderboard'),F.where(dayField,'in',[d-1,d]),F.orderBy(scoreField,'desc'),F.limit(25));
  const snap=await F.getDocs(q);return snap.docs.map(doc=>({id:doc.id,nickname:doc.data().nickname,streak:doc.data()[scoreField]})).filter(r=>P.validNickname(r.nickname)&&Number.isInteger(r.streak)&&r.streak>0)
 });
 let unsub=null,generation=0;
 const decode=r=>{let v=null;try{v=JSON.parse(r?.graphleV2||'null')}catch{}return GraphleStore.merge(r,v)};
 function fail(e){status.textContent='Sync unavailable: '+(e.code||e.message)+'. Local progress is retained.'}
 let signingIn=false;
 button.disabled=false;promptButton.disabled=false;
 async function signIn(params=null){
  if(signingIn||auth.currentUser)return;
  signingIn=true;button.disabled=true;promptButton.disabled=true;promptStatus.hidden=true;
  const trigger=params?.trigger||'header',challenge=trigger==='challenge_completed';
  if(params)GraphleAnalytics.event('signup_prompt_clicked',params);
  try{
   const result=await A.signInWithPopup(auth,new A.GoogleAuthProvider());
   GraphleAnalytics.event('login',{method:'google'});
   if(params)GraphleAnalytics.event('auth_prompt_completed',{trigger,method:'google',challenge_role:params.challenge_role});
   if(A.getAdditionalUserInfo?.(result)?.isNewUser){GraphleAnalytics.event('signup_completed',{trigger,method:'google',challenge_role:params?.challenge_role});if(challenge)GraphleAnalytics.event('challenge_signup_completed',{game_mode:'challenge',challenge_role:params.challenge_role,method:'google'})}
  }catch(e){
   fail(e);if(challenge){window.GraphleChallenge?.authMessage(e?.code==='auth/popup-closed-by-user'?'Sign-in cancelled. You can keep playing.':'Could not sign in. Please try again.')}else if(params){promptStatus.textContent=e?.code==='auth/popup-closed-by-user'?'Sign-in cancelled. You can keep playing.':'Could not sign in. Try again or keep playing.';promptStatus.hidden=false}
  }finally{signingIn=false;button.disabled=false;promptButton.disabled=false}
 }
 button.onclick=()=>{if(auth.currentUser)A.signOut(auth).catch(fail);else signIn()};
 promptButton.onclick=()=>{const p=GraphleApp.signupTrigger();if(p)signIn(p)};
 document.getElementById('challengeGoogle').onclick=()=>{const p=window.GraphleChallenge?.signupTrigger();if(p)signIn(p)};
 A.onAuthStateChanged(auth,async user=>{
  const id=++generation;unsub?.();unsub=null;let queued=false,busy=false;
  button.textContent=user?'Sign out':'Sign in with Google';GraphleApp.setAuthState(user?'account':'guest');
  if(!user){P.disconnect();if(GraphleApp.uid())GraphleApp.disconnect();status.textContent='';return}
  status.textContent='Connecting account…';
  const ref=F.doc(db,'stats',user.uid);
  try{
   const snap=await F.getDoc(ref);if(id!==generation)return;
   GraphleApp.openAccount(user,decode(snap.data()));
   async function saveProfile(input){
    if(id!==generation||!P.validNickname(input.nickname))throw Error('Invalid profile');
    const generated=crypto.randomUUID();
    const profile=await F.runTransaction(db,async tx=>{
      const old=await tx.get(ref),r=old.data()||{},prior=P.normalize(r.profile),publicId=prior?.publicId||generated;
      const next={nickname:input.nickname,publicId,publicRankings:input.publicRankings===true};
      const rankingRef=F.doc(db,'leaderboard',publicId);
      if(!prior)tx.set(F.doc(db,'leaderboardOwners',publicId),{uid:user.uid});
      tx.set(ref,{profile:next},{merge:true});
      if(next.publicRankings)tx.set(rankingRef,P.entry(next,GraphleStore.merge(decode(r),GraphleApp.snapshot())));
      else if(prior?.publicRankings)tx.delete(rankingRef);
      return next
    });
    if(id!==generation)throw Error('Account changed');return profile
   }
   P.connect(user.uid,snap.data()?.profile,saveProfile);
   async function publish(){
    if(id!==generation||!P.get()?.publicRankings)return;
    try{await F.runTransaction(db,async tx=>{
      const snap=await tx.get(ref),r=snap.data()||{},p=P.normalize(r.profile);if(!p?.publicRankings)return;
      tx.set(F.doc(db,'leaderboard',p.publicId),P.entry(p,decode(r)))
     })}catch(e){if(id===generation)status.textContent='Synced. Rankings update unavailable.'}
   }
   async function save(){
    queued=true;if(busy)return;busy=true;
    try{while(queued&&id===generation){queued=false;const local=GraphleApp.snapshot();const combined=await F.runTransaction(db,async tx=>{
      const old=await tx.get(ref),r=old.data()||{},merged=GraphleStore.merge(decode(r),local);
      const payload={uid:user.uid,graphleV2:JSON.stringify(merged)};
      // Keep legacy fields intact. Mirror completed days only, avoiding nulls or partial data old clients misinterpret.
      const complete={...r.days};for(const [d,a] of Object.entries(merged.days))if(a.every(v=>Number.isInteger(v)))complete[d]=a;
      if(Object.keys(complete).length)payload.days=complete;
      tx.set(ref,payload,{merge:true});return merged
     });if(id!==generation)break;GraphleApp.applyRemote(combined);status.textContent='Synced';await publish()}
    }catch(e){fail(e)}finally{busy=false}
   }
   GraphleApp.setCloud(save);
   unsub=F.onSnapshot(ref,s=>{if(id===generation&&s.exists()){GraphleApp.applyRemote(decode(s.data()));P.update(s.data()?.profile)}},fail);
   await save();
  }catch(e){if(id===generation)fail(e)}
 });
}catch(e){window.GraphleChallenge?.unavailable();GraphleApp.setAuthState('unavailable');status.textContent='Sign-in unavailable. You can still play and save locally.'}
