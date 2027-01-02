/* Graphle math engine: dedicated parser, no eval or executable input. */
(function(root){
'use strict';
const EPS=1e-10, MAX=1e8;
const near=(a,b)=>Math.abs(a-b)<=EPS*Math.max(1,Math.abs(a),Math.abs(b));
const fail=m=>{throw Error(m)};
function parse(input){
 let s=String(input).trim().toLowerCase().replace(/^y\s*=\s*/,'').replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/²/g,'^2').replace(/³/g,'^3').replace(/π/g,'pi').replace(/√\(/g,'sqrt(').replace(/√x/g,'sqrt(x)').replace(/\s+/g,'');
 if(!s||s.length>160)fail('Enter a formula of 1–160 characters.');
 let bars=0;s=s.replace(/\|/g,()=>++bars%2?'abs(':')');if(bars%2)fail('Close the absolute value bars.');
 const tokens=s.match(/(?:\d+(?:\.\d*)?|\.\d+)|sin|cos|abs|sqrt|pi|x|[+*/^()-]/g)||[];
 if(tokens.join('')!==s||tokens.length>120)fail('Use x, numbers, + − * / ^, sin, cos, abs or sqrt.');
 let i=0;
 const take=t=>tokens[i]===t&&(i++,true);
 function sum(){let a=mul();while(['+','-'].includes(tokens[i])){let o=tokens[i++];a=[o,a,mul()]}return a}
 function mul(){let a=unary();while(i<tokens.length){let t=tokens[i];if(t==='*'||t==='/'){i++;a=[t,a,unary()]}else if(t==='('||/^(x|pi|sin|cos|abs|sqrt|\d|\.)/.test(t)){a=['*',a,unary()]}else break}return a}
 function unary(){if(take('+'))return unary();if(take('-'))return ['neg',unary()];return power()}
 function power(){let a=primary();if(take('^'))a=['^',a,unary()];return a}
 function primary(){let t=tokens[i++];if(t==='('){let a=sum();if(!take(')'))fail('Close the parentheses.');return a}if(t==='x')return ['x'];if(t==='pi')return ['n',Math.PI];if(['sin','cos','abs','sqrt'].includes(t)){if(!take('('))fail('Use parentheses after '+t+'.');let a=sum();if(!take(')'))fail('Close the parentheses.');return [t,a]}if(t&&/^[\d.]/.test(t)&&Number.isFinite(+t)&&+t<=MAX){if(tokens[i]&&/^[\d.]/.test(tokens[i]))fail('Invalid number.');return ['n',+t]}fail('Incomplete or invalid formula.')}
 const ast=sum();if(i!==tokens.length)fail('Unexpected symbol: '+tokens[i]);return ast;
}
function evaluate(a,x){const [op,l,r]=a;switch(op){case'n':return l;case'x':return x;case'neg':return -evaluate(l,x);case'sin':case'cos':case'abs':case'sqrt':return Math[op](evaluate(l,x));default:{let u=evaluate(l,x),v=evaluate(r,x);return op==='+'?u+v:op==='-'?u-v:op==='*'?u*v:op==='/'?u/v:u**v}}}
const key=(type,p=0)=>type+':'+Number(p.toPrecision(13));
const con=n=>new Map(n===0?[]:[['p:0',n]]);
function clean(m){for(const [k,v] of m){if(!Number.isFinite(v)||Math.abs(v)>MAX)fail('Coefficient is too large.');if(Math.abs(v)<1e-13)m.delete(k)}return m}
const scale=(m,s)=>clean(new Map([...m].map(([k,v])=>[k,v*s])));
function add(a,b,s=1){const m=new Map(a);for(const [k,v] of b)m.set(k,(m.get(k)||0)+s*v);return clean(m)}
function constant(m){return [...m.keys()].every(k=>k==='p:0')?m.get('p:0')||0:null}
function product(a,b){const ac=constant(a),bc=constant(b);if(ac!==null)return scale(b,ac);if(bc!==null)return scale(a,bc);const m=new Map();for(const [k,v] of a)for(const [l,w] of b){if(!k.startsWith('p:')||!l.startsWith('p:'))fail('Use sums of polynomial, absolute-value and trig terms.');const p=+k.slice(2)+ +l.slice(2);if(p>12)fail('Use powers up to 12.');const t=key('p',p);m.set(t,(m.get(t)||0)+v*w)}return clean(m)}
function canon(a,domain){const [o,l,r]=a;if(o==='n')return con(l);if(o==='x')return new Map([['p:1',1]]);const A=canon(l,domain);if(o==='neg')return scale(A,-1);if(['sin','cos','abs','sqrt'].includes(o)){
 const n=constant(A);if(n!==null)return clean(con(Math[o](n)));
 
 if([...A.keys()].some(k=>!['p:0','p:1'].includes(k)))fail('Use a linear expression inside '+o+'.');
 let w=A.get('p:1')||0,b=A.get('p:0')||0;
 if(o==='sqrt')return radical(w,b,domain);
 if(o==='abs')return scale(new Map([[key('abs',-b/w),1]]),Math.abs(w));
 const sign=w<0?-1:1;w=Math.abs(w);
 const sn=o==='sin'?sign*Math.cos(b):-sign*Math.sin(b),cs=o==='sin'?Math.sin(b):Math.cos(b);
 return clean(new Map([[key('sin',w),sn],[key('cos',w),cs]]));
 }
 const B=canon(r,domain);if(o==='+')return add(A,B);if(o==='-')return add(A,B,-1);if(o==='*')return product(A,B);if(o==='/'){const n=constant(B);if(n===0)fail('Division by zero.');if(n!==null)return scale(A,1/n);const v=constant(A);if(v===null)fail('Use a constant numerator and linear denominator.');return scale(reciprocal(B,domain),v)}
 const n=constant(B);
 if(n===-1)return reciprocal(A,domain);
 if(n===0.5){const v=constant(A);if(v!==null)return clean(con(Math.sqrt(v)));if([...A.keys()].some(k=>!['p:0','p:1'].includes(k)))fail('Use a linear expression inside the square root.');return radical(A.get('p:1')||0,A.get('p:0')||0,domain)}
 if(n===null||!Number.isInteger(n)||n<0||n>12)fail('Use whole-number powers from 0 to 12, -1 or 1/2.');let m=con(1);for(let j=0;j<n;j++)m=product(m,A);return m;
}
function radical(w,b,d){const h=Number((-b/w).toPrecision(13)),dir=w>0?1:-1;if(dir===1)d.lo=Math.max(d.lo,h);else d.hi=Math.min(d.hi,h);return new Map([[key(dir===1?'rootR':'rootL',h),Math.sqrt(Math.abs(w))]])}
function reciprocal(A,d){if([...A.keys()].some(k=>!['p:0','p:1'].includes(k)))fail('Use a linear denominator.');const w=A.get('p:1')||0,b=A.get('p:0')||0;if(!w){if(!b)fail('Division by zero.');return con(1/b)}const h=Number((-b/w).toPrecision(13));d.holes.add(h);return new Map([[key('recip',h),1/w]])}
function compile(s,strict=true){let ast=parse(s),d={lo:-Infinity,hi:Infinity,holes:new Set()},terms=strict?canon(ast,d):null;
 if(strict&&(d.lo>d.hi||d.lo===d.hi&&d.holes.has(d.lo)))fail('Formula has no real domain.');
 if(strict)d.holes=[...d.holes].filter(h=>h>=d.lo&&h<=d.hi).sort((a,b)=>a-b);
 const f=x=>evaluate(ast,x);if(strict)f.domain=d;return {ast,f,terms,domain:strict?d:null}}
function sameDomain(a,b){return a.lo===b.lo&&a.hi===b.hi&&a.holes.length===b.holes.length&&a.holes.every((h,i)=>h===b.holes[i])}
function equivalent(a,b){const A=a.terms,B=b.terms;return sameDomain(a.domain,b.domain)&&[...new Set([...A.keys(),...B.keys()])].every(k=>near(A.get(k)||0,B.get(k)||0))}
const fmt=n=>String(+n.toPrecision(8));
function term(k,v){const [t,p]=k.split(':'),n=+p,coef=Math.abs(v),prefix=v<0?'−':'+',c=near(coef,1)?'':fmt(coef);let body=t==='p'?(n===0?fmt(coef):c+'x'+(n===1?'':'^'+n)):t==='abs'?c+'abs(x'+(n? (n>0?'−':'+')+fmt(Math.abs(n)):'')+')':t==='recip'?fmt(coef)+'/('+'x'+(n?(n>0?'−':'+')+fmt(Math.abs(n)):'')+')':t==='rootR'||t==='rootL'?c+'sqrt('+(t==='rootL'?'−x':'x')+(n?( (t==='rootR'?-n:n)>0?'+':'−')+fmt(Math.abs(n)):'')+')':c+t+'('+(near(n,1)?'':fmt(n))+'x)';return prefix+body}
function feedback(a,b){const A=a.terms,B=b.terms;const same=equivalent(a,b);if(!A.size)return [{text:'0',state:same?'correct':'absent'}];const rows=[...A].sort(([k],[l])=>k.localeCompare(l,undefined,{numeric:true})).reverse().map(([k,v])=>({text:term(k,v),state:same||B.has(k)&&near(v,B.get(k))?'correct':B.has(k)||[...B.keys()].some(l=>l.split(':')[0]===k.split(':')[0]&&!k.startsWith('p:'))?'partial':'absent'}));if(!sameDomain(a.domain,b.domain)&&rows.every(r=>r.state==='correct'))rows.push({text:'Domain',state:'partial'});return rows}
const levels=['Easy','Medium','Hard'], epoch=20819;
const sign=(n,s='')=>n===0?'':(n<0?'-':'+')+(Math.abs(n)===1&&s?'':Math.abs(n))+s;
const first=(n,s)=> (n===-1?'-':n===1?'':n)+s;
const pools=[[],[],[]];
const families={linear:[],quadratic:[],absolute:[],cubic:[],trig:[],root:[],reciprocal:[]};
for(let a=-5;a<=5;a++)if(a)for(let b=-5;b<=5;b++)families.linear.push(first(a,'x')+sign(b));
for(let a of [-2.5,-1.5,-.5,.5,1.5,2.5])for(let b=-2;b<=2;b++)families.linear.push(first(a,'x')+sign(b));
for(let a of [-3,-2,-1,-.5,.5,1,2,3])for(let b=-6;b<=6;b++)families.quadratic.push(first(a,'x^2')+sign(b));
for(let a of [-2,-1,1,2]){for(let b=-5;b<=5;b++)families.absolute.push(first(a,'abs(x)')+sign(b));for(let h of [-3,-2,-1,1,2,3])families.absolute.push(first(a,'abs(x'+sign(h)+')'))}
for(let a of [-2,-1,-.5,.5,1,2])for(let b=-3;b<=3;b++)families.cubic.push(first(a,'x^3')+sign(b));
for(let f of ['sin','cos'])for(let a of [-1,1])for(let b=-2;b<=2;b++)families.trig.push(first(a,f+'(x)')+sign(b));
for(let a of [-1,1])for(let x of ['x','-x'])for(let b=-2;b<=2;b++)families.root.push(first(a,'sqrt('+x+')')+sign(b));
for(let a of [-2,-1,1,2])for(let b=-2;b<=2;b++)families.reciprocal.push(a+'/x'+sign(b));
const quotas={linear:7,quadratic:5,absolute:3,cubic:2,trig:1,root:1,reciprocal:1};

for(let a of [-2,-1,1,2])for(let b=-3;b<=3;b++)for(let c=-3;c<=3;c++){pools[1].push(first(a,'x^2')+sign(b,'x')+sign(c))}
for(let a of [-3,-2,-1,1,2,3])for(let h=-3;h<=3;h++)for(let b=-3;b<=3;b++)pools[1].push(first(a,'abs(x'+sign(-h)+')')+sign(b));
for(let a of [-1,-.5,.5,1])for(let b=-2;b<=2;b++)for(let c=-3;c<=3;c++)for(let d=-2;d<=2;d++)pools[2].push(first(a,'x^3')+sign(b,'x^2')+sign(c,'x')+sign(d));
for(let f of ['sin','cos'])for(let a of [-4,-3,-2,-1,1,2,3,4])for(let w of [.5,1,2])for(let b=-3;b<=3;b++)pools[2].push(first(a,f+'('+(w===1?'':w)+'x)')+sign(b));
for(let a of [-2,-1,1,2])for(let h=-3;h<=3;h++)for(let b of [-2,-1,1,2])for(let c=-2;c<=2;c++)pools[2].push(first(a,'abs(x'+sign(-h)+')')+sign(b,'x')+sign(c));
for(let a of [-2,-1,1,2])for(let b=-5;b<=5;b++)pools[1].push(first(a,'x^3')+sign(b));
for(let f of ['sin','cos'])for(let a of [-2,-1,1,2])for(let w of [1,2])for(let b=-2;b<=2;b++)pools[1].push(first(a,f+'('+(w===1?'':w)+'x)')+sign(b));
for(let a of [-2,-1,1,2])for(let h of [-2,-1,1,2])for(let b=-2;b<=2;b++){pools[1].push(first(a,'sqrt(x'+sign(h)+')')+sign(b));pools[1].push(a+'/(x'+sign(h)+')'+sign(b))}
function shuffle(a,seed){let s=seed>>>0;for(let i=a.length-1;i>0;i--){s=(Math.imul(s,1664525)+1013904223)>>>0;let j=s%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const signature=c=>JSON.stringify([[...c.terms].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,+v.toPrecision(10)]),c.domain.lo,c.domain.hi,c.domain.holes]);
const familyNames=Object.keys(quotas),selected={};for(let i=0;i<familyNames.length;i++){const name=familyNames[i];selected[name]=shuffle(families[name],72109+i*181).slice(0,20*quotas[name])}
const easyFamily=[];
const template=['linear','quadratic','linear','absolute','quadratic','cubic','linear','root','quadratic','linear','absolute','reciprocal','linear','quadratic','cubic','linear','trig','absolute','linear','quadratic'];
let last='';for(let block=0;block<20;block++){const base=block%2?[...template].reverse():template;const shifts=shuffle(Array.from({length:20},(_,i)=>i),87101+block*617);const shift=shifts.find(i=>base[i]!==last&&(block!==19||base[(i+19)%20]!==easyFamily[0]));const order=[...base.slice(shift),...base.slice(0,shift)];for(const name of order){pools[0].push(selected[name].pop());easyFamily.push(name);last=name}}
const used=new Set(pools[0].map(s=>signature(compile(s))));
for(let i=1;i<3;i++){pools[i]=shuffle(pools[i].filter(s=>{let k=signature(compile(s));if(used.has(k))return false;used.add(k);return true}),93201+i*3151)}
const day=()=>Math.floor(Date.now()/86400000);
function daily(d,l){let a=pools[l];return a[((d-epoch)%a.length+a.length)%a.length]}
function practice(d,l,previous){const all=levels.map((_,i)=>signature(compile(daily(d,i))));let a=pools[l].filter(s=>!all.includes(signature(compile(s)))&&s!==previous);return a[Math.floor(Math.random()*a.length)]}
const api={parse,compile,equivalent,feedback,daily,practice,levels,day,epoch,pools,signature,easyFamily};
if(typeof module==='object')module.exports=api;else root.Mathle=api;
})(typeof globalThis!=='undefined'?globalThis:this);
