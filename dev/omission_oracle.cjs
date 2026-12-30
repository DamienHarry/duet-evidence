/* Brute-force oracle for small Unicode passages. No production traversal,
   rank, candidate or whitespace-mapping helpers are used for expectations. */
"use strict";
const strict=require("node:assert/strict");
const G=require("../src/gaps.cjs");
const collapse=t=>t.replace(/[ \n\t\u3000]+/gu," ");
const seed=190377;
let state=seed;
function int(n) {
  state=(Math.imul(1664525,state)+1013904223)>>>0;
  return Math.floor(state/4294967296*n);
}
const one=list=>list[int(list.length)];
const trials=Number(process.argv[2]||500);
strict.ok(Number.isInteger(trials)&&trials>=1&&trials<=50000);
const totals={seed,trials,placements:0,inspected:0,ranked:0,missing:0,every:0,some:0,none:0,unchecked:0};
for(let i=0;i<trials;i++){
  const alphabet=one([["a"],["a","a","b"],["A","汉","🧭"],["x","y"]]);
  const tokens=Array.from({length:3+int(9)},()=>one(alphabet));
  const doc=tokens.map((t,k)=>(k?one(["","",""," ","\t","\u3000","\n","\n\n","\n \t\n"]):"")+t).join("");
  const chars=Array.from(doc);
  const repeated=alphabet.length===1;
  const fragment=()=>{
    const begin=int(tokens.length);
    return !repeated && begin+1<tokens.length && int(4)===0 ?
      tokens[begin]+one([""," "])+tokens[begin+1]:repeated&&int(6)===0?"aa":tokens[begin];
  };
  const parts=Array.from({length:2+int(4)},fragment);
  const quote=parts.join(one(["[…]"," [...] ","[ … ]"]));
  const watch=one(["",fragment(),fragment(),fragment()]), cap=int(17), across=!!int(2);
  const possible=new Map();
  for(let start=0;start<chars.length;start++){
    if(!chars[start].trim())continue;
    for(let end=start+1;end<=chars.length;end++){
      if(!chars[end-1].trim())continue;
      const key=collapse(chars.slice(start,end).join(""));
      if(!possible.has(key))possible.set(key,[]);
      possible.get(key).push({start,end});
    }
  }
  const all=[], answers=[], bounded=[[],[]];
  function expand(path,bridge,max) {
    if(path.length===parts.length){
      const first=path[0].start,last=path.at(-1).end;
      if(!across&&/\n[ \t\u3000]*\n/.test(chars.slice(first,last).join("")))return;
      all.push(max);
      bounded[Number(bridge.some(g=>g.hit!==null))].push(max);
      if(max<=cap)answers.push({path,bridge,flag:bridge.some(g=>g.hit!==null)});
      return;
    }
    for(const span of possible.get(parts[path.length])||[]){
      if(!path.length) {expand([span],[],0);continue;}
      const start=path.at(-1).end,end=span.start;
      if(end<start)continue;
      const hit=(possible.get(watch)||[]).find(h=>h.start>=start&&h.end<=end)||null;
      expand([...path,span],[...bridge,{start,end,hit}],Math.max(max,end-start));
    }
  }
  expand([],[],0);
  const raw=doc.replace(/\n/g,one(["\n","\r","\r\n"]));
  const m=G.inspect(raw,quote,{watch,cap,across});
  const shown=answers.filter(r=>r.flag),without=answers.filter(r=>!r.flag);
  const outcome=!answers.length?"missing":!watch?"unchecked":!shown.length?"none":!without.length?"every":"some";
  strict.equal(m.minimum,all.length?Math.min(...all):null);
  strict.equal(m.clearAt,watch&&bounded[0].length?Math.min(...bounded[0]):null);
  strict.equal(m.hiddenAt,watch&&bounded[1].length?Math.min(...bounded[1]):null);
  strict.equal(m.ways,BigInt(answers.length));
  strict.equal(m.hidden,BigInt(shown.length));
  strict.equal(m.clear,BigInt(without.length));
  strict.equal(m.state,outcome);
  totals.placements+=all.length;
  totals.inspected+=answers.length;
  totals[outcome]++;
  const plans=watch?{all:answers,clear:without,hidden:shown}:{all:answers};
  for(const [kind,items] of Object.entries(plans)){
    for(const [k,p] of items.entries()){
      const r=G.pick(m,BigInt(k+1),kind);
      strict.deepEqual(r.parts,p.path);
      strict.deepEqual(r.gaps,p.bridge);
      strict.equal(r.total,BigInt(items.length));
      totals.ranked++;
    }
  }
}
console.log(JSON.stringify(totals));
