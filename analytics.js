/* Optional first-party gameplay instrumentation. Basic consent: load GA only after opt-in. */
(function(){
'use strict';
const ID='G-PRJF96VFR4', KEY='graphle-v2:analytics-consent', DISABLE='ga-disable-'+ID;
const TIMERS='graphle-v2:analytics-timers', path=location.pathname.endsWith('/')?location.pathname:location.pathname.slice(0,location.pathname.lastIndexOf('/')+1)||'/';
let allowed=false,loaded=false,choice=null,timers={};
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const sessionRead=()=>{try{return JSON.parse(sessionStorage.getItem(TIMERS))||{}}catch{return {}}};
const sessionWrite=()=>{try{sessionStorage.setItem(TIMERS,JSON.stringify(Object.fromEntries(Object.entries(timers).filter(([k,v])=>k.startsWith('daily:')&&Date.now()-v.at<172800000))))}catch{}};
const clearTimers=()=>{timers={};try{sessionStorage.removeItem(TIMERS)}catch{}};
const cleanURL=location.origin+path;
const consent={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'};
const byId=id=>document.getElementById(id);
function tag(){window.dataLayer.push(arguments)}
function load(){
 if(loaded)return;loaded=true;
 window.dataLayer=window.dataLayer||[];window.gtag=tag;
 tag('consent','default',consent);
 tag('consent','update',{analytics_storage:'granted'});
 tag('js',new Date());
 tag('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_prefix:'graphle',cookie_domain:'none',cookie_path:path,page_location:cleanURL});
 tag('event','page_view',{page_location:cleanURL,page_title:'Graphle — Guess the graph',send_to:ID});
 const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.append(s);
}
const enums={game_mode:['daily','practice','free','challenge'],difficulty:['easy','medium','hard'],puzzle_type:['linear','quadratic','cubic','absolute','trig','root','reciprocal','mixed','other'],result:['correct','incorrect','won','lost'],share_method:['native','clipboard','manual'],method:['google'],screen:['daily','practice','free','challenge'],trigger:['first_win','daily_completed','header','challenge_completed'],challenge_role:['host','guest'],winner_role:['host','guest','draw']};
const numbers={attempt_number:[1,4],time_to_solve:[0,86400],puzzles_solved:[0,3],puzzle_day:[1,1000000],attempts_used:[1,4],round_number:[1,3],attempts_total:[3,12]};
const specs={
 game_start:['game_mode','difficulty','puzzle_type','puzzle_day'],
 guess_submitted:['game_mode','difficulty','puzzle_type','puzzle_day','attempt_number','result'],
 puzzle_solved:['game_mode','difficulty','puzzle_type','puzzle_day','attempts_used','result','time_to_solve'],
 puzzle_failed:['game_mode','difficulty','puzzle_type','puzzle_day','attempts_used','result','time_to_solve'],
 daily_completed:['game_mode','puzzle_day','puzzles_solved'],
 practice_started:['game_mode','difficulty','puzzle_type'],
 free_mode_started:['game_mode'],mode_open:['screen'],share_results:['game_mode','puzzle_day','puzzles_solved','share_method'],login:['method'],signup_prompt_shown:['trigger','game_mode','puzzle_day','difficulty','challenge_role'],signup_prompt_clicked:['trigger','game_mode','puzzle_day','difficulty','challenge_role'],auth_prompt_completed:['trigger','method','challenge_role'],signup_completed:['trigger','method','challenge_role'],
 challenge_created:['game_mode','challenge_role'],
 challenge_link_copied:['game_mode','challenge_role'],
 challenge_joined:['game_mode','challenge_role'],
 challenge_round_started:['game_mode','challenge_role','round_number','difficulty','puzzle_type'],
 challenge_round_completed:['game_mode','challenge_role','round_number','difficulty','puzzle_type','attempts_used','result'],
 challenge_player_completed:['game_mode','challenge_role','puzzles_solved','attempts_total'],
 challenge_completed:['game_mode','challenge_role','winner_role'],
 challenge_signup_completed:['game_mode','challenge_role','method']
};
function event(name,params={}){
 if(!allowed||!loaded||!Object.hasOwn(specs,name))return false;
 const safe={send_to:ID,page_location:cleanURL};
 for(const k of specs[name]){
  const v=params[k];if(enums[k]?.includes(v))safe[k]=v;
  else if(numbers[k]&&typeof v==='number'&&Number.isFinite(v)&&v>=numbers[k][0]&&v<=numbers[k][1])safe[k]=Math.round(v);
 }
 tag('event',name,safe);return true;
}
function family(terms){
 let degree=0;const non=new Set();
 for(const k of terms.keys()){const [kind,n]=k.split(':');if(kind==='p')degree=Math.max(degree,+n);else non.add(kind==='sin'||kind==='cos'?'trig':kind.startsWith('root')?'root':kind==='recip'?'reciprocal':kind==='abs'?'absolute':'other')}
 if(non.size>1||non.size===1&&degree>0)return 'mixed';
 if(non.size)return [...non][0];return ['other','linear','quadratic','cubic'][degree]||'other';
}
function start(key,params,existingAttempts){
 if(!allowed||timers[key])return;
 if(event('game_start',params)){
  timers[key]={at:Date.now(),complete:existingAttempts===0};
  if(params.game_mode==='daily')sessionWrite();
  if(params.game_mode==='practice')event('practice_started',params);
 }
}
function finish(key,params,win){
 const t=timers[key];
 const elapsed=t&&t.complete?Math.max(0,Math.min(86400,Math.round((Date.now()-t.at)/1000))):undefined;
 event(win?'puzzle_solved':'puzzle_failed',{...params,result:win?'won':'lost',time_to_solve:elapsed});
}
function cleanCookies(){
 for(const entry of document.cookie.split(';')){
  const k=entry.split('=')[0].trim();
  if(/^graphle_(?:_?ga)(?:_|$)/.test(k))document.cookie=k+'=; Max-Age=0; path='+path+'; SameSite=Lax';
 }
}
function setChoice(value,persist=true){
 const prior=allowed;choice=value;if(persist)write(KEY,value);allowed=value==='yes';window[DISABLE]=!allowed;
 if(prior===allowed){byId('analyticsNotice').hidden=true;return}
 if(allowed){timers=sessionRead();if(loaded){tag('consent','update',{analytics_storage:'granted'});tag('event','page_view',{page_location:cleanURL,page_title:'Graphle — Guess the graph',send_to:ID})}else load()}
 else{if(loaded)tag('consent','update',{analytics_storage:'denied'});clearTimers();cleanCookies()}
 byId('analyticsNotice').hidden=true;byId('privacySettings').textContent='Analytics settings';
 document.dispatchEvent(new CustomEvent('graphle:analytics-choice',{detail:allowed}));
}
choice=read(KEY);allowed=choice==='yes';window[DISABLE]=!allowed;
if(allowed){timers=sessionRead();load()}
byId('analyticsNotice').hidden=choice==='yes'||choice==='no';
byId('analyticsAccept').onclick=()=>setChoice('yes');
byId('analyticsDecline').onclick=()=>setChoice('no');
byId('privacySettings').onclick=()=>{byId('analyticsNotice').hidden=false;byId('analyticsNotice').scrollIntoView({block:'nearest'});byId('analyticsAccept').focus()};
window.addEventListener('storage',e=>{if(e.key===KEY)setChoice(e.newValue==='yes'?'yes':'no',false)});
window.GraphleAnalytics={event,start,finish,family,enabled:()=>allowed};
})();
