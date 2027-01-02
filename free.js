/* Original Graphle free-drawing fitting algorithms, adapted to the new UI. */
function solve(F,P){
 const n=F.length,A=F.map(f=>[...F.map(h=>P.reduce((t,p)=>t+f(p[0])*h(p[0]),0)),P.reduce((t,p)=>t+f(p[0])*p[1],0)]);
 for(let i=0;i<n;i++){if(Math.abs(A[i][i])<1e-9)return null;for(let r=0;r<n;r++)if(r!==i){const k=A[r][i]/A[i][i];A[r]=A[r].map((v,j)=>v-k*A[i][j])}}
 const c=A.map((r,i)=>r[n]/r[i]),f=x=>F.reduce((t,h,i)=>t+c[i]*h(x),0);
 return{c,f,err:Math.sqrt(P.reduce((t,p)=>t+(f(p[0])-p[1])**2,0)/P.length)};
}
function text(c,names){
 let out='';c.forEach((v,i)=>{v=Math.round(v*100)/100;if(!v)return;const a=Math.abs(v),num=a===1&&names[i]?'':String(a);out+=(out?(v<0?' − ':' + '):(v<0?'−':''))+num+names[i]});
 return 'y = '+(out||'0');
}
function best(P){
 const one=()=>1,id=x=>x,sq=x=>x*x,cube=x=>x**3,all=[];
 const add=(F,names)=>{const r=solve(F,P);if(r)all.push({...r,names})};
 add([id,one],['x','']);add([sq,id,one],['x²','x','']);
 for(const [list,make] of [[Array.from({length:41},(_,i)=>-5+i/4),h=>[[x=>Math.abs(x-h),one],[`|x ${h<0?'+':'−'} ${String(Math.abs(h))}|`,'']]],[Array.from({length:11},(_,i)=>.5+i/4),w=>[[x=>Math.sin(w*x),x=>Math.cos(w*x),one],[`sin(${String(w)}x)`,`cos(${String(w)}x)`,'']]]]){
  let top=null;for(const v of list){const [F,names]=make(v),r=solve(F,P);if(r&&(!top||r.err<top.err))top={...r,names}}if(top)all.push(top);
 }
 add([cube,sq,id,one],['x³','x²','x','']);
 return all.find(r=>r.err<.45)||all.sort((a,b)=>a.err-b.err)[0];
}
function fourier(P){
 const d=(a,b)=>Math.hypot((a[0]-b[0])*50,(a[1]-b[1])*50);
 const xs=P.map(p=>p[0]*50),ys=P.map(p=>p[1]*50),size=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
 if(size<40)return null;
 const closed=d(P[0],P[P.length-1])<size*.2,Q=closed?[...P,P[0]]:P,len=[0];
 for(let i=1;i<Q.length;i++)len.push(len[i-1]+d(Q[i-1],Q[i]));
 const N=256,K=15,total=len[len.length-1];let j=1;
 const S=Array.from({length:N},(_,i)=>{const at=total*(closed?i/N:(i+.5)/N);while(j<Q.length-1&&len[j]<at)j++;const u=(at-len[j-1])/(len[j]-len[j-1]||1);return[0,1].map(a=>Q[j-1][a]+u*(Q[j][a]-Q[j-1][a]))});
 const T=i=>closed?2*Math.PI*i/N:Math.PI*(i+.5)/N;
 const coef=[0,1].map(a=>{const c=[[1,0,S.reduce((s,p)=>s+p[a],0)/N]];for(let k=1;k<=K;k++)for(const [fn,type] of closed?[[Math.cos,'cos'],[Math.sin,'sin']]:[[Math.cos,'cos']])c.push([fn,type+'('+(k>1?k:'')+'t)',2/N*S.reduce((s,p,i)=>s+p[a]*fn(k*T(i)),0),k]);return c});
 const val=(c,t)=>c.reduce((s,q,i)=>s+(i?q[2]*q[0](q[3]*t):q[2]),0);
 const end=closed?2*Math.PI:Math.PI;
 const curve=Array.from({length:401},(_,i)=>coef.map(c=>val(c,end*i/400)));
 const str=c=>text(c.map((q,i)=>Math.abs(q[2])<.03?0:q[2]),c.map((q,i)=>i?'·'+q[1]:'')).slice(4).replace(/(^|\s|−)·/g,'$1');
 return{curve,out:'x(t) = '+str(coef[0])+'\ny(t) = '+str(coef[1])+'\n0 ≤ t ≤ '+(closed?'2π':'π')};
}
function shape(P){
 const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const cx=(x0+x1)/2,cy=(y0+y1)/2,w=(x1-x0)/2,h=(y1-y0)/2;
 if(w<.4||h<.6)return null;
 const n=v=>String(Math.round(v*10)/10),sh=(v,c)=>Math.abs(c)<.05?v:`(${v} ${c<0?'+':'−'} ${n(Math.abs(c))})`;
 const ts=Array.from({length:200},(_,i)=>i*Math.PI/100);
 const list=[
  {name:Math.abs(w/h-1)<.2?'a circle':'an ellipse',curve:ts.map(t=>[cx+w*Math.cos(t),cy+h*Math.sin(t)]),out:`${sh('x',cx)}² / ${n(w*w)} + ${sh('y',cy)}² / ${n(h*h)} = 1`},
  {name:'a heart',curve:ts.map(t=>[cx+w*Math.sin(t)**3,cy+h/14.45*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)+2.55)]),out:`x = ${n(cx)} + ${n(w)}·sin³t\ny = ${n(cy)} + ${n(h/14.45)}·(13cos t − 5cos 2t − 2cos 3t − cos 4t + 2,55)`}];
 const near=(A,B)=>A.reduce((s,a)=>s+Math.min(...B.map(b=>Math.hypot((a[0]-b[0])/w,(a[1]-b[1])/h))),0)/A.length;
 list.forEach(c=>c.err=Math.max(near(P,c.curve),near(c.curve,P)));
 list.sort((a,b)=>a.err-b.err);
 return list[0].err<.13?list[0]:null;
}

window.DrawingFit={best,shape,fourier,text};
