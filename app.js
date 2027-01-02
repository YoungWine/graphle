'use strict';
const E=window.Mathle,S=window.GraphleStore,$=id=>document.getElementById(id);
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const legacy=read('graphle')||{};let uid=null,key='graphle-v2:guest';
const guestLegacy=()=>legacy.uid||read('graphle-v2:legacy-consumed')?null:legacy;
let state=S.merge(read(key),guestLegacy());
if(guestLegacy()&&legacy.prog?.day===E.day()&&Array.isArray(legacy.prog.results)){state=S.merge(state,{days:{[legacy.prog.day]:legacy.prog.results}})}
let day=E.day(),level=0,practiceLevel=0,mode='daily',practice=null,showGuess=true,cloudSave=null,cloudReady=false,freeCurve=null,freePoints=[],freePreview=null;
let duel=null,duelLevel=0;
let view={cx:0,cy:0,span:7},pointer=null,drag=null,selectedGuess=null;
const canvas=$('graph'),ctx=canvas.getContext('2d');
const today=()=>S.current(state,day);
const game=()=>mode==='challenge'?duel:mode==='practice'?practice:today()[level];
const difficulty=()=>mode==='challenge'?duelLevel:mode==='practice'?practiceLevel:level;
const A=window.GraphleAnalytics;
let practiceSerial=0,analyticsMode=null;
const analyticsKey=()=>mode==='daily'?'daily:'+day+':'+level:'practice:'+practiceSerial;
function analyticsParams(){return {game_mode:mode,difficulty:E.levels[difficulty()].toLowerCase(),puzzle_type:A.family(E.compile(game().target).terms),...(mode==='daily'?{puzzle_day:Math.max(1,day-E.epoch)}:{})}}
function trackOpen(){
 if(!A.enabled()||mode==='challenge')return;
 if(mode!==analyticsMode){A.event('mode_open',{screen:mode});if(mode==='free')A.event('free_mode_started',{game_mode:mode});analyticsMode=mode}
 if(mode!=='free'&&game().result===null)A.start(analyticsKey(),analyticsParams(),game().guesses.length)
}
document.addEventListener('graphle:analytics-choice',e=>{analyticsMode=null;if(e.detail)trackOpen()});

// Registration is always optional; show once per first win and once per completed daily edition.
let authState='pending',signupPrompt=null,pendingSignup=null,firstPromptSeen=read('graphle-v2:signup-first')===true,completedPromptDay=read('graphle-v2:signup-completed-day');
function promptEligible(p){return p&&p.day===day&&mode==='daily'&&(p.trigger==='daily_completed'||p.level===level)&&authState==='guest'&&!uid}
function promptParams(p){return {trigger:p.trigger,game_mode:'daily',puzzle_day:Math.max(1,p.day-E.epoch),...(p.trigger==='first_win'?{difficulty:E.levels[p.level].toLowerCase()}:{})}}
function renderSignup(){const visible=promptEligible(signupPrompt);$('signupPrompt').hidden=!visible;if(!visible)return;
 const full=signupPrompt.trigger==='daily_completed';$('signupEyebrow').textContent=full?'Daily challenge complete!':'Puzzle solved!';
 $('signupTitle').textContent=full?'Take your streak with you':'Keep your progress';
 $('signupCopy').textContent=full?'Save today’s results and sync your streak across devices.':'Save your streak and sync your statistics across devices.';
 $('signupStreaks').hidden=!full;const summary=S.summary(state,day);$('signupDailyStreak').textContent='🔥 '+summary.daily.now;$('signupProStreak').textContent='⚡ '+summary.pro.now;
}
function showSignup(p){if(!promptEligible(p))return;
 if(p.trigger==='first_win'&&firstPromptSeen||p.trigger==='daily_completed'&&completedPromptDay===day)return;
 if(p.trigger==='first_win'||p.firstWin){firstPromptSeen=true;write('graphle-v2:signup-first',true)}
 if(p.trigger==='daily_completed'){completedPromptDay=day;write('graphle-v2:signup-completed-day',day)}
 signupPrompt=p;$('signupStatus').hidden=true;renderSignup();A.event('signup_prompt_shown',promptParams(p));
 // A non-blocking inline card; keep it in view on small screens.
 requestAnimationFrame(()=>{if(promptEligible(signupPrompt))$('signupPrompt').scrollIntoView({block:'nearest',behavior:'auto'})});
}
function offerSignup(g){if(mode!=='daily'||uid||authState==='account'||authState==='unavailable'||g.result===null)return;
 const complete=today().every(p=>p.result!==null),firstWin=g.result>0&&!firstPromptSeen;
 const trigger=complete&&completedPromptDay!==day?'daily_completed':firstWin?'first_win':null;
 if(!trigger)return;const p={trigger,day,level,firstWin};if(authState==='pending')pendingSignup=p;else showSignup(p)
}
$('signupDismiss').onclick=()=>{signupPrompt=null;renderSignup()};
function setAuthState(value){authState=value;queueMicrotask(()=>document.dispatchEvent(new Event('graphle:account-change')));if(value==='account'||value==='unavailable'){signupPrompt=null;pendingSignup=null;renderSignup()}else if(value==='guest'&&pendingSignup){const p=pendingSignup;pendingSignup=null;showSignup(p)}}
function signupTrigger(){if(!promptEligible(signupPrompt))return null;return promptParams(signupPrompt)}
function persist(sync=true){S.record(state,day);if(!write(key,state))$('syncStatus').textContent='Local storage unavailable. Progress may not survive reload.';if(sync&&cloudReady)cloudSave?.();updateStreak()}
function updateStreak(){const t=S.summary(state,day);$('dailyStreak').textContent=t.daily.now;$('proStreak').textContent=t.pro.now}
function resetGraph(){
 const l=difficulty(),g=mode==='free'?null:game();let span=mode==='free'?8:5.5,cy=0;
 if(g){const c=E.compile(g.target),f=c.f,terms=c.terms;let xs=[-1.5,0,1.5];
 const q=terms.get('p:2')||0,b=terms.get('p:1')||0,a=terms.get('p:3')||0;
 if(q&&!a)xs.push(-b/(2*q));
 for(const k of terms.keys()){if(k.startsWith('abs:'))xs.push(+k.slice(4));if(k.startsWith('rootR:')){const h=+k.slice(6);xs.push(h,h+1,h+3)}if(k.startsWith('rootL:')){const h=+k.slice(6);xs.push(h,h-1,h-3)}if(k.startsWith('recip:')){const h=+k.slice(6);xs.push(h-1,h+1)}if(k.startsWith('sin:')||k.startsWith('cos:')){const w=+k.slice(4);xs.push(-Math.PI/(2*w),Math.PI/(2*w),Math.PI/w)}}
 const ys=[0,...xs.map(f)].filter(Number.isFinite);let lo=Math.min(...ys),hi=Math.max(...ys);cy=(lo+hi)/2;
 const aspect=Math.max(1,canvas.clientWidth/Math.max(1,canvas.clientHeight));span=Math.max(4.5,...xs.map(x=>Math.abs(x)+1),(hi-lo+3)*aspect/2);span=Math.min(40,span);
 }
 view={cx:0,cy,span};pointer=null;draw()
}
function newPractice(){practiceSerial++;practice={target:E.practice(day,practiceLevel,practice?.target),guesses:[],result:null}}
function changeMode(){const h=location.hash.slice(1).split('/')[0];mode=['daily','practice','free','challenge'].includes(h)?h:'daily';if(mode!=='daily'){signupPrompt=null;pendingSignup=null}if(mode==='practice'&&!practice)newPractice();document.body.dataset.mode=mode;document.querySelectorAll('[data-mode]').forEach(a=>{if(a.tagName==='A'){a.classList.toggle('active',a.dataset.mode===mode);a.setAttribute('aria-current',a.dataset.mode===mode?'page':'false')}});$('formula').value='';selectedGuess=null;render();resetGraph();trackOpen();window.GraphleChallenge?.route()}
function choose(i){if(mode==='practice'){if(i!==practiceLevel){practiceLevel=i;newPractice()}}else{if(level!==i&&signupPrompt?.trigger==='first_win')signupPrompt=null;if(level!==i&&pendingSignup?.trigger==='first_win')pendingSignup=null;level=i}$('formula').value='';selectedGuess=null;render();resetGraph();trackOpen()}
function render(){const free=mode==='free',challenge=mode==='challenge',ready=!challenge||!!duel;$('challengePanel').hidden=!challenge;document.querySelector('.graph-card').hidden=!ready;$('play-area').hidden=!ready;$('game').hidden=free||challenge;$('freeTools').hidden=!free;$('clearFree').hidden=!free;$('graphHint').textContent=free?'Draw with your mouse or finger':'Hover or tap for coordinates · drag to pan';$('graphTitle').textContent=free?'Draw or plot a formula':challenge&&ready?'Round '+(duelLevel+1)+' · '+E.levels[duelLevel]:'Guess the function';$('formula').placeholder=free?'e.g. sin(x)':'e.g. 2x + 3';$('submit').textContent=free?'Plot formula':'Submit guess ↵';$('edition').textContent=mode==='practice'?'Unlimited practice':'Daily #'+Math.max(1,day-E.epoch)+' · '+new Date(day*864e5).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});$('levels').replaceChildren();
 if(!free&&!challenge)E.levels.forEach((v,i)=>{const b=document.createElement('button');const r=mode==='daily'?today()[i].result:i===practiceLevel?practice.result:null;b.textContent=v+(r===null?'':r?' ✓':' ×');b.classList.toggle('active',i===difficulty());b.classList.toggle('won',r>0);b.setAttribute('aria-pressed',String(i===difficulty()));b.onclick=()=>choose(i);$('levels').append(b)});
 $('history').replaceChildren();$('message').className='';$('message').textContent='';$('nextPractice').hidden=true;$('share').hidden=true;$('guessForm').hidden=false;$('attemptLabel').textContent='';
 if(!free&&ready){const g=game(),target=E.compile(g.target);$('attemptLabel').textContent=g.result===null?'Attempt '+(g.guesses.length+1)+' of 4':g.result?'Solved in '+g.result+' of 4':'4 of 4 attempts used';
 g.guesses.forEach((s,i)=>{const row=document.createElement('div');row.className='attempt';const num=document.createElement('button');num.type='button';num.className='attempt-num';num.textContent='Try '+(i+1);num.title='Show only this guess (click again for all)';num.onclick=()=>{selectedGuess=selectedGuess===i?null:i;draw();$('history').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===selectedGuess)))};num.setAttribute('aria-pressed',String(i===selectedGuess));const chips=document.createElement('div');chips.className='chips';for(const t of E.feedback(E.compile(s),target)){const el=document.createElement('span');el.className='chip '+t.state;el.textContent=t.text;el.title=t.state;chips.append(el)}const raw=document.createElement('div');raw.className='attempt-raw';raw.textContent='y = '+s;row.append(num,chips,raw);$('history').append(row)});
 if(g.result!==null){$('guessForm').hidden=true;$('message').className=g.result?'win':'';$('message').textContent=(g.result?'Correct!':'Not this time.')+' Answer: y = '+g.target;$('nextPractice').hidden=mode!=='practice'}
 $('share').hidden=mode!=='daily'||!today().every(g=>g.result!==null);
 }
 updateStreak();draw();renderSignup()
}
function submit(e){e.preventDefault();if(mode!=='challenge'&&checkDay())return;if(mode==='challenge'&&!duel)return;const s=$('formula').value.trim();try{const c=E.compile(s,mode!=='free');if(mode==='free'){freePoints=[];freePreview=null;freeCurve=c.f;$('fit').textContent='y = '+s;$('ask').replaceChildren();draw();return}const g=game();if(g.result!==null)return;g.guesses.push(s);if(E.equivalent(c,E.compile(g.target)))g.result=g.guesses.length;else if(g.guesses.length===4)g.result=0;selectedGuess=null;$('formula').value='';if(mode==='daily')persist();if(mode==='challenge')window.GraphleChallenge?.record(g);if(mode!=='challenge'&&A.enabled()){const params=analyticsParams(),k=analyticsKey();A.start(k,params,g.guesses.length-1);A.event('guess_submitted',{...params,attempt_number:g.guesses.length,result:g.result>0?'correct':'incorrect'});if(g.result!==null){A.finish(k,{...params,attempts_used:g.guesses.length},g.result>0);if(mode==='daily'&&today().every(p=>p.result!==null))A.event('daily_completed',{game_mode:'daily',puzzle_day:Math.max(1,day-E.epoch),puzzles_solved:today().filter(p=>p.result>0).length})}}render();offerSignup(g)}catch(err){$('message').className='error';$('message').textContent=err.message}}
$('guessForm').onsubmit=submit;
$('nextPractice').onclick=()=>{newPractice();$('formula').value='';selectedGuess=null;render();resetGraph();trackOpen()};
$('showGuess').onchange=e=>{showGuess=e.target.checked;draw()};
function checkDay(){const d=E.day();if(d===day)return false;day=d;signupPrompt=null;pendingSignup=null;state=S.normalize(state);today();if(mode==='practice')newPractice();persist();if(mode==='challenge')return false;$('formula').value='';selectedGuess=null;render();resetGraph();trackOpen();return true}
function tick(){checkDay();let ms=(day+1)*864e5-Date.now(),seconds=Math.max(0,Math.floor(ms/1000));$('countdown').textContent='Next daily in '+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':')+' UTC'}
function trackShare(method){A.event('share_results',{game_mode:'daily',puzzle_day:Math.max(1,day-E.epoch),puzzles_solved:today().filter(p=>p.result>0).length,share_method:method})}
function shareText(){return 'Graphle #'+Math.max(1,day-E.epoch)+'\n'+today().map((g,i)=>E.levels[i]+': '+(g.result?'⬜'.repeat(g.result-1)+'🟩 '+g.result+'/4':'⬜⬜⬜⬜ X/4')).join('\n')+'\nhttps://youngwine.github.io/graphle/'}
$('share').onclick=async()=>{let text=shareText();try{if(navigator.share){await navigator.share({text});trackShare('native');return}await navigator.clipboard.writeText(text);trackShare('clipboard');$('message').textContent='Results copied!'}catch(e){if(e.name==='AbortError')return; $('message').textContent=text}}
const color=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim();
let theme=read('graphle-v2:theme')||'auto';function setTheme(){if(theme==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=theme;$('themeBtn').title='Theme: '+theme;draw()}$('themeBtn').onclick=()=>{theme=theme==='auto'?'light':theme==='light'?'dark':'auto';write('graphle-v2:theme',theme);setTheme()};
function stats(){const t=S.summary(state,day);const rate=(a,b)=>b?Math.round(100*a/b)+'%':'—';$('statsContent').innerHTML='<div class="stat-grid">'+[['🔥 '+t.daily.now,'Daily streak'],['⚡ '+t.pro.now,'Pro streak'],[t.daily.best,'Best daily streak'],[t.pro.best,'Best pro streak'],[t.played,'Puzzles played'],[rate(t.won,t.played),'Win rate']].map(([v,l])=>'<div class="stat"><b>'+v+'</b><small>'+l+'</small></div>').join('')+'</div><table class="stat-table"><thead><tr><th>Difficulty</th><th>Played</th><th>Solved</th><th>Win rate</th></tr></thead><tbody>'+t.byLevel.map((v,i)=>'<tr><th>'+E.levels[i]+'</th><td>'+v.played+'</td><td>'+v.won+'</td><td>'+rate(v.won,v.played)+'</td></tr>').join('')+'</tbody></table><h3>Guess distribution</h3>'+t.dist.map((n,i)=>'<div class="barline"><b>'+(i+1)+'</b><i style="width:'+Math.max(0,75*n/Math.max(1,...t.dist))+'%"></i>'+n+'</div>').join('')+'<p>Progress is saved on this device. Sign in to sync across devices.</p>'}
$('statsBtn').onclick=()=>{stats();$('statistics').showModal()};$('helpBtn').onclick=()=>$('help').showModal();document.querySelectorAll('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function openAccount(user,remote){const old=uid,guest=old===null?state:null;uid=user.uid;key='graphle-v2:'+uid;state=S.merge(read(key),remote);if(legacy.uid===uid)state=S.merge(state,legacy);if(guest)state=S.merge(state,guest);today();cloudReady=true;persist(false);if(guest&&write(key,state)){write('graphle-v2:legacy-consumed',true);try{localStorage.removeItem('graphle-v2:guest')}catch{}}render();document.dispatchEvent(new Event('graphle:account-change'))}
function disconnect(){cloudReady=false;cloudSave=null;uid=null;key='graphle-v2:guest';state=S.merge(read(key),guestLegacy());today();render();document.dispatchEvent(new Event('graphle:account-change'))}
window.GraphleApp={openAccount,disconnect,setAuthState,signupTrigger,setCloud(fn){cloudSave=fn},snapshot:()=>S.normalize(state),applyRemote(remote){state=S.merge(state,remote);today();persist(false);render()},uid:()=>uid,setChallenge(g,l){const changed=duel!==g;duel=g;duelLevel=l||0;if(mode==='challenge'){if(changed){$('formula').value='';selectedGuess=null;}render();if(changed)resetGraph()}}};
function geometry(){const w=canvas.clientWidth,h=canvas.clientHeight;const scale=w/(2*view.span);return {w,h,scale,X:x=>w/2+(x-view.cx)*scale,Y:y=>h/2-(y-view.cy)*scale,x:p=>view.cx+(p-w/2)/scale,y:p=>view.cy-(p-h/2)/scale}}
function draw(){if(!canvas.clientWidth)return;const g=geometry(),{w,h,X,Y,scale}=g,ratio=Math.min(devicePixelRatio||1,3),cw=Math.round(w*ratio),ch=Math.round(h*ratio);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle=color('--paper');ctx.fillRect(0,0,w,h);let units=45/scale,power=10**Math.floor(Math.log10(units)),step=[1,2,5,10].find(n=>n*power>=units)*power;
 const line=(x1,y1,x2,y2,col,width=1)=>{ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=width;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()};
 ctx.font='11px system-ui';ctx.fillStyle=color('--soft');ctx.textBaseline='top';for(let x=Math.ceil(g.x(0)/step)*step;x<=g.x(w)+step*.01;x+=step){line(X(x),0,X(x),h,color('--grid'));if(Math.abs(x)>step*.01)ctx.fillText(String(+x.toFixed(6)),X(x)+3,Math.max(3,Math.min(h-15,Y(0)+4)))}for(let y=Math.ceil(g.y(h)/step)*step;y<=g.y(0)+step*.01;y+=step){line(0,Y(y),w,Y(y),color('--grid'));if(Math.abs(y)>step*.01)ctx.fillText(String(+y.toFixed(6)),Math.max(4,Math.min(w-44,X(0)+4)),Y(y)-13)}line(0,Y(0),w,Y(0),color('--soft'),1.3);line(X(0),0,X(0),h,color('--soft'),1.3);ctx.fillText('x',w-13,Math.max(3,Math.min(h-15,Y(0)-15)));ctx.fillText('y',Math.max(4,Math.min(w-15,X(0)+5)),3);
 function plot(f,col,width,dash=[]){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();let prev=null,prevX=null;for(let px=0;px<=w;px+=Math.max(.5,w/950)){let x=g.x(px),y=f(x),py=Y(y);if(prevX!==null&&f.domain?.holes.some(h=>prevX<=h&&h<=x))prev=null;prevX=x;if(!Number.isFinite(py)){prev=null;continue}if(prev!==null&&Math.abs(py-prev)<h*2)ctx.lineTo(px,Math.max(-h*2,Math.min(h*3,py)));else ctx.moveTo(px,Math.max(-h*2,Math.min(h*3,py)));prev=py}ctx.stroke();ctx.setLineDash([])}
 function path(points,col,dash=[]){if(!points?.length)return;ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=2.5;ctx.setLineDash(dash);points.forEach((p,i)=>i?ctx.lineTo(X(p[0]),Y(p[1])):ctx.moveTo(X(p[0]),Y(p[1])));ctx.stroke();ctx.setLineDash([])}
 if(mode==='free'){path(freePoints,color('--mine'));const f=freeCurve||freePreview;if(typeof f==='function')plot(f,color('--target'),2.8,freePreview?[5,4]:[]);else path(f,color('--target'),freePreview?[5,4]:[])}
 else {const p=game();if(!p)return;const f=E.compile(p.target).f;plot(f,color('--target'),3);if(showGuess)p.guesses.forEach((s,i)=>{if(selectedGuess!==null&&selectedGuess!==i)return;ctx.globalAlpha=selectedGuess!==null||i===p.guesses.length-1?1:.35;plot(E.compile(s).f,color('--mine'),2,[7,4]);ctx.globalAlpha=1});if(pointer){const x=g.x(pointer.x),y=f(x),py=Y(y);line(pointer.x,0,pointer.x,h,color('--soft'),.8);if(py>=0&&py<=h){ctx.beginPath();ctx.arc(pointer.x,py,4,0,Math.PI*2);ctx.fillStyle=color('--target');ctx.fill()}$('coordinates').hidden=false;$('coordinates').textContent='x: '+x.toFixed(6)+'   y: '+(Number.isFinite(y)?y.toFixed(6):'undefined')}else $('coordinates').hidden=true}
}
function local(e){let r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function finishDrawing(){if(freePoints.length<8){$('fit').textContent='Draw a longer line.';return}let points=freePoints,inc=points.every((p,i)=>!i||p[0]>=points[i-1][0]-.07),candidate=null;if(inc&&Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))>1){let simple=DrawingFit.best(points);if(simple&&simple.err<.9){const n=simple.names[0];candidate={name:n==='x'?'a line':n==='x²'?'a parabola':n==='x³'?'a cubic curve':n[0]==='|'?'an absolute-value V':'a sine wave',curve:simple.f,out:DrawingFit.text(simple.c,simple.names)}}}if(!candidate)candidate=DrawingFit.shape(points);const accept=r=>{freePreview=null;freeCurve=r?.curve||null;$('fit').textContent=r?.out||'Draw a longer line.';$('ask').replaceChildren();draw()};if(!candidate){accept(DrawingFit.fourier(points));return}freePreview=candidate.curve;const p=document.createElement('p');p.textContent='Did you mean to draw '+candidate.name+'?';const a=document.createElement('button'),b=document.createElement('button');a.textContent='Yes, complete it';b.textContent='No, keep mine';a.onclick=()=>accept(candidate);b.onclick=()=>accept(DrawingFit.fourier(points));$('ask').replaceChildren(p,a,b);draw()}
canvas.onpointerdown=e=>{if(drag)return;let p=local(e);canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:p.x,y:p.y,cx:view.cx,cy:view.cy,moved:false};if(mode==='free'){const g=geometry();freePoints=[[g.x(p.x),g.y(p.y)]];freeCurve=freePreview=null;$('ask').replaceChildren();$('fit').textContent='';$('formula').value=''}else pointer=p;draw()};
canvas.onpointermove=e=>{let p=local(e);if(drag&&drag.id===e.pointerId){if(mode==='free'){if(freePoints.length<2000){const g=geometry();freePoints.push([g.x(p.x),g.y(p.y)])}}else if(Math.hypot(p.x-drag.x,p.y-drag.y)>5||drag.moved){drag.moved=true;const g=geometry();view.cx=drag.cx-(p.x-drag.x)/g.scale;view.cy=drag.cy+(p.y-drag.y)/g.scale;pointer=null}}else if(mode!=='free')pointer=p;draw()};
canvas.onpointerup=e=>{if(drag?.id!==e.pointerId)return;if(mode==='free')finishDrawing();else if(!drag.moved)pointer=local(e);drag=null;draw()};canvas.onpointercancel=()=>{drag=null;pointer=null;draw()};canvas.onpointerleave=()=>{if(!drag){pointer=null;draw()}};
function zoom(f){view.span=Math.max(.25,Math.min(100,view.span*f));pointer=null;draw()}$('zoomIn').onclick=()=>zoom(.75);$('zoomOut').onclick=()=>zoom(1.333);$('resetView').onclick=resetGraph;canvas.onwheel=e=>{if(mode==='free'||!e.ctrlKey)return;e.preventDefault();zoom(e.deltaY>0?1.15:.85)};canvas.onkeydown=e=>{if(mode==='free')return;const delta=view.span/8;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')view.cx-=delta;if(e.key==='ArrowRight')view.cx+=delta;if(e.key==='ArrowUp')view.cy+=delta;if(e.key==='ArrowDown')view.cy-=delta;if(e.key==='+')zoom(.75);if(e.key==='-')zoom(1.333);draw()}};
$('clearFree').onclick=()=>{freeCurve=freePreview=null;freePoints=[];$('ask').replaceChildren();$('fit').textContent='';$('formula').value='';render()};
new ResizeObserver(draw).observe(canvas);addEventListener('hashchange',changeMode);addEventListener('focus',tick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
today();persist(false);setTheme();changeMode();tick();setInterval(tick,1000);
if(!read('graphle-v2:seen-help')){write('graphle-v2:seen-help',true);if(mode==='daily')$('help').showModal()}
