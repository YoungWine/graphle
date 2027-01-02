(function(root){
'use strict';
const E=typeof module==='object'?require('./engine'):root.Mathle;
const blank=()=>({days:{},progress:{},legacyBest:0});
const valid=v=>Number.isInteger(v)&&v>=0&&v<=4;
const safeDay=d=>/^\d{1,6}$/.test(d)&&+d<=E.day()&&+d>=0;
function normalize(s){
 const out=blank();if(!s||typeof s!=='object')return out;
 out.legacyBest=Math.max(0,Number.isInteger(s.legacyBest)?s.legacyBest:0,Number.isInteger(s.best)?s.best:0);
 for(const [d,a] of Object.entries(s.days||{}))if(safeDay(d)&&Array.isArray(a))out.days[d]=Array.from({length:3},(_,i)=>valid(a[i])?a[i]:null);
 for(const [d,a] of Object.entries(s.progress||{}))if(safeDay(d)&&+d>=E.day()-1&&Array.isArray(a))out.progress[d]=Array.from({length:3},(_,i)=>validateGame(a[i],+d,i));
 return out;
}
function validateGame(g,d,l){let target=E.daily(d,l);const out={target,guesses:[],result:null};if(!g||g.target!==target||!Array.isArray(g.guesses))return out;for(const s of g.guesses.slice(0,4)){if(typeof s!=='string')continue;try{const c=E.compile(s);out.guesses.push(s);if(E.equivalent(c,E.compile(target))){out.result=out.guesses.length;break}}catch{}}if(out.guesses.length===4&&out.result===null)out.result=0;return out}
function mergeResult(a,b){if(!valid(a))return valid(b)?b:null;if(!valid(b))return a;if(a===0)return b;if(b===0)return a;return Math.min(a,b)}
function chooseGame(a,b){if(!a)return b;if(!b)return a;if(a.result>0||b.result>0){if(a.result>0&&b.result>0)return a.result<=b.result?a:b;return a.result>0?a:b}if(a.result===0||b.result===0)return a.result===0?a:b;return a.guesses.length>=b.guesses.length?a:b}
function merge(a,b){a=normalize(a);b=normalize(b);const o=blank();o.legacyBest=Math.max(a.legacyBest,b.legacyBest);for(const d of new Set([...Object.keys(a.days),...Object.keys(b.days)]))o.days[d]=[0,1,2].map(i=>mergeResult(a.days[d]?.[i],b.days[d]?.[i]));for(const d of new Set([...Object.keys(a.progress),...Object.keys(b.progress)])){o.progress[d]=[0,1,2].map(i=>chooseGame(a.progress[d]?.[i],b.progress[d]?.[i]));record(o,+d)}return o}
function record(s,d){const a=s.progress[d];if(!a)return;const old=s.days[d]||[null,null,null];const result=a.map((g,i)=>mergeResult(old[i],g?.result));if(result.some(valid))s.days[d]=result}
function current(s,d){if(!s.progress[d])s.progress[d]=[0,1,2].map(l=>validateGame(null,d,l));return s.progress[d]}
function summary(s,d){const dates=Object.keys(s.days).map(Number).filter(n=>n<=d).sort((a,b)=>a-b);const streak=pro=>{const wins=dates.filter(n=>pro?s.days[n][2]>0:s.days[n].some(v=>v>0));let last=-2,len=0,best=0;for(const day of wins){len=day===last+1?len+1:1;best=Math.max(best,len);last=day}return {now:last>=d-1?len:0,best:Math.max(best,pro?0:s.legacyBest||0)}};const byLevel=[0,1,2].map(i=>{const a=dates.map(n=>s.days[n][i]).filter(valid);return {played:a.length,won:a.filter(v=>v>0).length,values:a}});const all=byLevel.flatMap(x=>x.values);return {daily:streak(false),pro:streak(true),played:all.length,won:all.filter(v=>v>0).length,days:dates.length,dist:[1,2,3,4].map(i=>all.filter(v=>v===i).length),byLevel}}
const api={blank,normalize,merge,current,record,summary,validateGame,chooseGame};
if(typeof module==='object')module.exports=api;else root.GraphleStore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
