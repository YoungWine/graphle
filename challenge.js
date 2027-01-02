/* Private two-player, three-round challenges. Google profiles are independent. */
(function(){
'use strict';
const $=id=>document.getElementById(id), E=window.Mathle, app=window.GraphleApp, A=window.GraphleAnalytics;
const valid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
const result=n=>Number.isInteger(n)&&n>=0&&n<=4;
const resultSet=v=>Array.isArray(v)&&v.length===3&&v.every(result);
const roomKey=(id,uid)=>'graphle-v2:duel3:'+id+':'+uid;
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let api=null,id=null,uid=null,room=null,games=null,round=0,unsub=null,seq=0,busy=false,publishing=false,dismissed=false,failed=false;
const status=s=>{$('challengeStatus').textContent=s};
const active=()=>location.hash.split('/')[0]==='#challenge';
// Deduplication keys stay in this browser; only fixed enum/number fields reach GA.
const sent=new Set();
function emit(name,role,extra={}){return A.event(name,{game_mode:'challenge',challenge_role:role,...extra})}
function once(name,role,mark,extra={}){if(!id||!role||!A.enabled())return;const key='graphle-v2:challenge-analytics:'+id+':'+role+':'+mark;if(sent.has(key)||read(key)===true)return;if(emit(name,role,extra)){sent.add(key);write(key,true)}}
function roundParams(i){return {round_number:i+1,difficulty:E.levels[i].toLowerCase(),puzzle_type:A.family(E.compile(games[i].target).terms)}}
function trackRound(){if(active()&&room&&games&&games[round].result===null&&games[round].guesses.length===0)once('challenge_round_started',own(room),'start-'+round,roundParams(round))}
function clearMarks(){sent.clear();try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith('graphle-v2:challenge-analytics:'))localStorage.removeItem(k)}}catch{}}

function buttons(){$('challengeCreate').disabled=!api||busy;$('challengeJoinButton').disabled=!api||busy;$('challengeRetry').disabled=publishing;$('challengeGoogle').disabled=$('auth').disabled}
function reset(){seq++;unsub?.();unsub=null;id=null;uid=null;room=null;games=null;round=0;busy=false;publishing=false;dismissed=false;failed=false;app.setChallenge(null,0);for(const el of ['challengeSignup','challengeRoom','challengeJoin','challengeLobby','challengeNew','challengeRetry','challengeNextRound','challengeResults'])$(el).hidden=true;status('');buttons()}
function route(){
 if(!active()){if(id||room)reset();return}
 const hash=location.hash.split('/'),next=hash[1]||null;
 if(next===id&&room){paint();return}
 reset();if(!next){$('challengeLobby').hidden=false;if(!api)status('Connecting to challenges…');return}
 $('challengeNew').hidden=false;if(!valid(next)||hash.length!==2){status('Invalid invitation link.');return}
 id=next;dismissed=read('graphle-v2:duel-signup:'+id)===true;$('challengeJoin').hidden=false;if(!api)status('Connecting to challenges…');
 else {const previous=api.current();if(previous||read('graphle-v2:duel-joined:'+id))connect(false);else status('Join as a guest to enter this challenge.')}
}
function configure(adapter){api=adapter;buttons();if(active())route()}
function unavailable(){if(active())status('Challenges are unavailable right now. Daily and Practice still work.')}
function url(){return location.origin+location.pathname+'#challenge/'+id}
function validRoom(r){return r&&r.version===2&&Array.isArray(r.puzzles)&&r.puzzles.length===3&&r.puzzles.every((p,i)=>Number.isInteger(p)&&typeof E.pools[i][p]==='string')&&typeof r.host==='string'&&r.host&&typeof r.guest==='string'&&(r.hostResult===null||resultSet(r.hostResult))&&(r.guestResult===null||resultSet(r.guestResult))}
function own(r){return r?.host===uid&&r?'host':r?.guest===uid&&r?'guest':null}
function scoreText(v){return v===null?'Not finished':v===0?'Not solved':v+'/4'}
function restored(r){
 const saved=read(roomKey(id,uid)),server=r[own(r)+'Result'];
 const gs=r.puzzles.map((p,i)=>{
  const target=E.pools[i][p],g={target,guesses:[],result:null},prior=saved?.games?.[i];
  if(prior?.target===target&&Array.isArray(prior.guesses))for(const s of prior.guesses.slice(0,4)){if(g.result!==null||typeof s!=='string'||s.length>160)break;try{const c=E.compile(s);g.guesses.push(s);if(E.equivalent(c,E.compile(target)))g.result=g.guesses.length;else if(g.guesses.length===4)g.result=0}catch{break}}
  if(server!==null)g.result=server[i];return g
 });
 const first=gs.findIndex(g=>g.result===null),max=first===-1?2:first;
 round=server!==null?2:Number.isInteger(saved?.round)&&saved.round>=0?Math.min(saved.round,max):Math.max(0,max);
 return gs
}
function saveLocal(){if(!write(roomKey(id,uid),{round,games}))status('Progress may not survive reload on this device.')}
const compare=(a,b)=>(a||5)===(b||5)?0:(a||5)<(b||5)?1:-1;
function finalTable(mine,theirs){
 const body=$('challengeResultsBody');body.replaceChildren();let a=0,b=0;
 mine.forEach((n,i)=>{const c=compare(n,theirs[i]);if(c===1)a++;if(c===-1)b++;const tr=document.createElement('tr');for(const value of [E.levels[i],scoreText(n),scoreText(theirs[i]),c===1?'You':c===-1?'Friend':'Draw']){const td=document.createElement('td');td.textContent=value;tr.append(td)}body.append(tr)});
 $('challengeResults').hidden=false;
 return (a===b?'Draw!':a>b?'You win!':'Your friend wins!')+' '+a+'–'+b+' rounds.';
}
function paint(){
 if(!room||!own(room)||!games)return;const side=own(room),other=side==='host'?'guest':'host',mine=room[side+'Result'],theirs=room[other+'Result'],done=games.filter(g=>g.result!==null).length;
 $('challengeLobby').hidden=true;$('challengeJoin').hidden=true;$('challengeRoom').hidden=false;$('challengeNew').hidden=false;
 $('challengeYou').textContent=mine!==null?'Finished · 3/3':done+' of 3 complete';
 $('challengeFriend').textContent=room.guest?theirs===null?'Playing…':'Finished · 3/3':'Waiting for friend';
 $('challengeInvite').hidden=side!=='host'||!!room.guest;$('challengeLink').value=url();
 const rounds=$('challengeRounds');rounds.replaceChildren();games.forEach((g,i)=>{const r=document.createElement('div');r.className='challenge-round'+(i===round&&done!==3?' current':'')+(g.result!==null?' completed':'');const label=document.createElement('span'),sub=document.createElement('small');label.textContent=E.levels[i];sub.textContent=g.result!==null?scoreText(g.result):i===round?'Current':'Up next';r.append(label,sub);rounds.append(r)});
 $('challengeNextRound').hidden=!(round<2&&games[round].result!==null&&done<3);
 $('challengeNextRound').textContent=round<2?'Next round: '+E.levels[round+1]+' →':'Next round';
 $('challengeResults').hidden=true;
 let outcome='';if(mine!==null&&theirs!==null)outcome=finalTable(mine,theirs);
 else if(mine!==null)outcome='All 3 rounds complete — waiting for your friend.';
 else if(done===3)outcome=failed?'All rounds complete — result not sent yet.':'All rounds complete — sending result…';
 else if(games[round].result!==null)outcome='Round '+(round+1)+' complete. Continue whenever you are ready.';
 $('challengeOutcome').textContent=outcome;
 $('challengeSignup').hidden=!(mine!==null&&theirs!==null&&!dismissed&&!app.uid());
 if(!$('challengeSignup').hidden&&active())once('signup_prompt_shown',side,'signup-prompt',{trigger:'challenge_completed'});
 $('challengeRetry').hidden=!failed;buttons();
}
function receive(r){
 if(!validRoom(r)||!own(r)){status('This challenge is unavailable or already full.');return}
 room=r;write('graphle-v2:duel-joined:'+id,true);
 if(!games)games=restored(r);
 const final=r[own(r)+'Result'];if(final!==null){games.forEach((g,i)=>g.result=final[i]);round=2;failed=false}
 app.setChallenge(games[round],round);paint();trackRound();
 if(final===null&&games.every(g=>g.result!==null)&&!publishing&&!failed)publish()
}
function watch(next,token){unsub?.();unsub=api.watch(next,r=>{if(seq===token)receive(r)},()=>{if(seq===token){status('Unable to refresh challenge. Reopen the invitation to reconnect.');}})}
async function connect(join){
 if(!api||busy||!id)return;const token=seq,next=id;busy=true;buttons();
 try{uid=await api.user();if(seq!==token)return;const r=await api.get(next);if(seq!==token)return;
  if(r?.version===1){status('This invitation is for the previous single-round version. Ask your friend to create a new challenge.');return}
  if(!validRoom(r))throw Error('Unavailable');
  if(!own(r)){if(!join){status('Join as a guest to enter this challenge.');return}const joined=await api.join(next,uid);if(joined)emit('challenge_joined','guest');if(seq!==token)return;}
  const current=await api.get(next);if(seq!==token)return;status('');receive(current);watch(next,token);
 }catch{if(seq===token)status('Could not join. The invitation may be expired, already full, or unavailable.')}
 finally{if(seq===token){busy=false;buttons()}}
}
async function create(){
 if(!api||busy)return;const token=seq;busy=true;buttons();status('Creating invitation…');
 try{const who=await api.user(),d=E.day(),puzzles=E.levels.map((_,level)=>E.pools[level].indexOf(E.practice(d,level))),next=crypto.randomUUID();
  await api.create(next,{version:2,puzzles,host:who,guest:'',hostResult:null,guestResult:null});emit('challenge_created','host');
  if(seq!==token)return;write('graphle-v2:duel-joined:'+next,true);location.hash='challenge/'+next;
 }catch{if(seq===token)status('Could not create a challenge. Check your connection or try again.')}
 finally{if(seq===token){busy=false;buttons()}}
}
async function publish(){
 if(!room||!games||publishing||!games.every(g=>g.result!==null))return;const token=seq,next=id,side=own(room),n=games.map(g=>g.result);if(!side||room[side+'Result']!==null)return;
 publishing=true;failed=false;paint();try{const committed=await api.finish(next,uid,n);if(committed?.wrote){
  emit('challenge_player_completed',side,{puzzles_solved:n.filter(v=>v>0).length,attempts_total:n.reduce((sum,v)=>sum+(v||4),0)});
  if(resultSet(committed.otherResults)){const delta=n.reduce((sum,v,i)=>sum+compare(v,committed.otherResults[i]),0);emit('challenge_completed',side,{winner_role:delta===0?'draw':delta>0?side:side==='host'?'guest':'host'})}
 }if(seq===token){status('');const r=await api.get(next);if(seq===token)receive(r)}}
 catch{if(seq===token){failed=true;status('Results saved on this device. Retry sending them when connected.')}}finally{if(seq===token){publishing=false;paint()}}
}
function record(g){if(!games||g!==games[round]||!id)return;saveLocal();if(g.result!==null)once('challenge_round_completed',own(room),'complete-'+round,{...roundParams(round),attempts_used:g.guesses.length,result:g.result>0?'won':'lost'});if(games.every(x=>x.result!==null))publish();paint()}
$('challengeNextRound').onclick=()=>{if(!games||round>=2||games[round].result===null)return;round++;saveLocal();app.setChallenge(games[round],round);paint();trackRound()};
$('challengeCreate').onclick=create;$('challengeJoinButton').onclick=()=>connect(true);$('challengeNew').onclick=()=>{location.hash='challenge';reset();route()};
$('challengeRetry').onclick=publish;$('challengeCopy').onclick=async()=>{try{const token=seq;await navigator.clipboard.writeText(url());if(seq===token){once('challenge_link_copied',own(room),'copy');status('Invitation copied!')}}catch{$('challengeLink').select();status('Select and copy the invitation link.')}};
$('challengeDismiss').onclick=()=>{dismissed=true;write('graphle-v2:duel-signup:'+id,true);paint()};
document.addEventListener('graphle:account-change',()=>{if(room){if(app.uid())dismissed=true;paint()}});
document.addEventListener('graphle:analytics-choice',e=>{if(!e.detail)clearMarks();else if(active()&&room){trackRound();paint()}});
window.GraphleChallenge={configure,unavailable,route,record,signupTrigger:()=>room&&active()&&!$('challengeSignup').hidden?{trigger:'challenge_completed',game_mode:'challenge',challenge_role:own(room)}:null,authMessage:status};
route();
})();
