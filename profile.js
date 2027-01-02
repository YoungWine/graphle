/* Account profile and public leaderboard. No private identifiers or profile strings go to GA. */
(function(){
'use strict';
const $=id=>document.getElementById(id),S=window.GraphleStore,E=window.Mathle;
const validNickname=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{3,20}$/.test(v);
const validId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
function normalize(p){return p&&validNickname(p.nickname)&&validId(p.publicId)?{nickname:p.nickname,publicId:p.publicId,publicRankings:p.publicRankings===true}:null}
function entry(p,state,day=E.day()){
 const t=S.summary(state,day),days=Object.keys(state.days).map(Number).filter(d=>d<=day);
 const last=pro=>Math.max(0,...days.filter(d=>pro?state.days[d][2]>0:state.days[d].some(v=>v>0)));
 return {nickname:p.nickname,dailyStreak:t.daily.now,proStreak:t.pro.now,dailyLastDay:last(false),proLastDay:last(true)}
}
let account=null,profile=null,saver=null,loader=null,boardMode='daily',loadSeq=0,editSeq=0;
function profileUI(){const row=$('profileBar');row.hidden=!account||!saver;if(row.hidden)return;
 $('profileName').textContent=profile?.nickname||'Choose a nickname';$('profileAvatar').textContent=profile?.nickname.slice(0,2).toUpperCase()||'?';
 $('profileVisibility').textContent=profile?.publicRankings?'In public rankings':profile?'Private profile':'Not in rankings';
 $('profileEdit').textContent=profile?'Edit profile':'Set nickname';
}
function openProfile(){
 if(!account||!saver)return;$('nickname').value=profile?.nickname||'';$('publicRankings').checked=profile?.publicRankings||false;
 $('profileError').textContent='';$('profileSave').disabled=false;
 $('profileDialog').showModal();
}
function connect(uid,p,fn){
 const changed=account!==uid;if(changed){editSeq++;if($('profileDialog').open)$('profileDialog').close()}
 account=uid;profile=normalize(p);saver=fn;profileUI();
 if(!profile&&changed){let key='graphle-v2:profile-offered:'+uid;try{if(localStorage.getItem(key))return;localStorage.setItem(key,'1')}catch{}
 if(!document.querySelector('dialog[open]'))openProfile()}
}
function update(p){profile=normalize(p);profileUI()}
function disconnect(){account=null;profile=null;saver=null;editSeq++;if($('profileDialog').open)$('profileDialog').close();profileUI()}
$('profileEdit').onclick=openProfile;
$('profileForm').onsubmit=async e=>{
 e.preventDefault();const nickname=$('nickname').value.trim(),publicRankings=$('publicRankings').checked;
 if(!validNickname(nickname)){$('profileError').textContent='Use 3–20 letters, numbers, underscores or hyphens.';return}
 if(!saver||!account)return;
 const id=++editSeq,fn=saver;$('profileSave').disabled=true;$('profileError').textContent='Saving…';
 try{const p=await fn({nickname,publicRankings});if(id!==editSeq)return;update(p);$('profileDialog').close();if($('leaderboardDialog').open)loadBoard()}
 catch(e){if(id===editSeq)$('profileError').textContent='Unable to save your profile. Please try again.'}
 finally{if(id===editSeq)$('profileSave').disabled=false}
};
function boardRows(rows){
 const body=$('leaderboardRows');body.replaceChildren();let last=null,rank=0;
 rows.forEach(({id,nickname,streak},i)=>{if(streak!==last)rank=i+1;last=streak;const tr=document.createElement('tr');if(profile?.publicId===id)tr.className='own-rank';
 const a=document.createElement('td'),b=document.createElement('td'),c=document.createElement('td');a.textContent=rank;b.textContent=nickname+(profile?.publicId===id?' (you)':'');c.textContent=String(streak);tr.append(a,b,c);body.append(tr)});
}
async function loadBoard(){
 const seq=++loadSeq,mode=boardMode;$('leaderboardRows').replaceChildren();$('leaderboardStatus').textContent='Loading rankings…';$('leaderboardStatus').hidden=false;
 $('rankDaily').setAttribute('aria-pressed',String(mode==='daily'));$('rankPro').setAttribute('aria-pressed',String(mode==='pro'));
 if(!loader){$('leaderboardStatus').textContent='Rankings are not available right now.';return}
 try{const rows=await loader(mode);if(seq!==loadSeq)return;boardRows(rows);$('leaderboardStatus').hidden=rows.length>0;$('leaderboardStatus').textContent=rows.length?'':'No active streaks yet.'}
 catch(e){if(seq===loadSeq)$('leaderboardStatus').textContent='Rankings are unavailable. Please try again later.'}
}
$('leaderboardBtn').onclick=()=>{$('leaderboardDialog').showModal();loadBoard()};
$('rankDaily').onclick=()=>{boardMode='daily';loadBoard()};$('rankPro').onclick=()=>{boardMode='pro';loadBoard()};
$('rankRefresh').onclick=loadBoard;
window.GraphleProfile={validNickname,normalize,entry,connect,update,disconnect,setLoader(fn){loader=fn;if($('leaderboardDialog').open)loadBoard()},get:()=>profile};
})();
