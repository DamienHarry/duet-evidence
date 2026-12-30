"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const {spawnSync}=require("node:child_process");
const G=require("./src/gaps.cjs"), A=require("./src/anchor.cjs");
const file=name=>path.join(__dirname,"examples","omissions",name+".txt");
const read=name=>fs.readFileSync(file(name),"utf8");
const set=(name,lang="",opts={})=>G.inspect(read(name+lang),read("readings"+lang),
  {watch:read("phrase"+lang),...opts});
const words=(m,n=1n,k="all")=>G.passage(m,G.pick(m,n,k),true);
const error=(fn,code)=>assert.throws(fn,e=>e.code===code);

test("two uniquely located quotations can hide different subjects",()=>{
  for(const lang of ["","-zh"]){
    const before=set("first",lang), after=set("revised",lang);
    assert.deepEqual([before.ways,before.hidden,after.ways,after.hidden],[1n,0n,1n,1n]);
    assert.equal(G.report([before,after]).verdict,"changed");
    assert.equal(G.report([before]).review,false);
    assert.equal(G.report([after]).review,true);
    assert.equal(G.report([before,before]).verdict,"unchanged");
    assert.equal(G.report([after,after]).review,true);
    assert.equal(words(after).gaps[0].firstHit.text,read("phrase"+lang).trim());
    assert.deepEqual(words(before).parts.map(p=>p.text),words(after).parts.map(p=>p.text));
  }
  assert.equal(set("first").minimum,7);
  assert.equal(set("revised").minimum,47);
  assert.equal(words(set("revised")).gaps[0].text," had no measurable effect. Replacing the motor ");
});
test("a single character of extra room can admit a different reading",()=>{
  const source=set("both").source;
  const a=G.solve(source,{cap:46}), b=G.solve(source,{cap:47});
  assert.deepEqual([a.minimum,a.clearAt,a.hiddenAt],[7,7,47]);
  assert.deepEqual([b.minimum,b.clearAt,b.hiddenAt],[7,7,47]);
  assert.equal(a.state,"none");
  assert.equal(b.state,"some");
  assert.deepEqual([a.ways,b.ways,b.hidden,b.clear],[1n,2n,1n,1n]);
  const left=words(b,1n,"clear"),right=words(b,1n,"hidden");
  assert.equal(left.parts[0].line,3);assert.equal(right.parts[0].line,5);
  assert.equal(G.comparison(a,b),"multiple");
  assert.equal(G.solve(source,{cap:6}).minimum,7);
  assert.equal(G.solve(source,{cap:6}).state,"missing");
});
test("paragraphs are barriers even when a retained fragment would straddle them",()=>{
  const a=set("both"), b=set("both","",{across:true});
  assert.deepEqual([a.ways,b.ways,b.hidden],[2n,3n,2n]);
  assert.match(words(b,1n,"hidden").gaps[0].text,/\n\n/);
  assert.equal(words(b,2n,"hidden").parts[0].line,5);
  const x="a \n b\n\t\n c d";
  assert.equal(G.inspect(x,"a b c […] d").ways,0n);
  assert.equal(G.inspect(x,"a b c […] d",{across:true}).ways,1n);
  assert.equal(G.inspect(x,"a […] b").ways,1n);
  assert.equal(G.inspect(x,"b […] c").minimum,null);
});
test("code point offsets include spaces, a single normalized newline, and emoji",()=>{
  const m=G.inspect("\uFEFF🦊\r\n🧭  old\t  🧪 结果","🧭 old [...] 结果",{watch:"🧪"});
  const r=words(m);
  assert.deepEqual(r.parts[0],{text:"🧭  old",start:2,end:8,line:2,column:1});
  assert.deepEqual(r.parts[1],{text:"结果",start:13,end:15,line:2,column:12});
  assert.deepEqual(r.gaps[0].firstHit,{text:"🧪",start:11,end:12,line:2,column:10});
  assert.equal(m.minimum,5);
  assert.equal(G.inspect("cafÉ x","café […] x").state,"missing");
  assert.equal(G.inspect("cafe\u0301 x","café […] x").state,"missing");
});
test("an omission may be empty but fragments never overlap",()=>{
  const m=G.inspect("aaaa","aa[…]aa",{watch:"a",cap:0});
  assert.equal(m.ways,1n);assert.equal(m.hidden,0n);assert.equal(m.minimum,0);
  assert.equal(words(m).gaps[0].text,"");
  assert.equal(G.inspect("aaa","aa[…]aa").minimum,null);
  assert.equal(G.inspect("aaaa","a[…]a").ways,6n);
});
test("only complete phrase occurrences inside one gap count",()=>{
  assert.equal(G.inspect("axb","a[…]b",{watch:"ax"}).state,"none");
  assert.equal(G.inspect("axb","a[…]b",{watch:"xb"}).state,"none");
  assert.equal(G.inspect("axbxc","a[…]b[…]c",{watch:"xbx"}).state,"none");
  assert.equal(G.inspect("axbxc","a[…]b[…]c",{watch:"x"}).hidden,1n);
  assert.equal(G.inspect("axaax","a[…]x",{watch:"ax"}).hidden,0n);
  assert.equal(G.inspect("axaxx","a[…]x",{watch:"ax"}).hidden,1n);
  assert.equal(G.inspect("aaaxb","a[…]b",{watch:"aa"}).hidden,1n);
  assert.equal(G.inspect("a LEFT\t\n🦊 b","a[…]b",{watch:"LEFT 🦊"}).state,"every");
  assert.equal(G.inspect("a LEFT\t\n🦊 b","a[…]b",{watch:"left 🦊"}).state,"none");
});
test("ordered occurrence paths are counted separately inside identical outer spans",()=>{
  const m=G.inspect("start xx item item item end","start[…]item[…]end",{watch:"item"});
  assert.equal(m.ways,3n);
  assert.equal(m.state,"every");
  assert.equal(G.pick(m,3n).parts[1].start,19);
  for(const n of [0n,-1n,4n,1,"1"])error(()=>G.pick(m,n),"rank");
  error(()=>G.pick(m,1n,"clear"),"rank");
  error(()=>G.pick(m,1n,"not-a-kind"),"rank");
  error(()=>G.pick(G.inspect("axb","a[…]b"),1n,"hidden"),"rank");
});
test("paths are ranked exactly far beyond Number's integer precision",()=>{
  const n=5000,k=16;
  const m=G.inspect("a".repeat(n),Array(k).fill("a").join("[…]"),{cap:n});
  let ways=1n;
  for(let i=1;i<=k;i++)ways=ways*BigInt(n-i+1)/BigInt(i);
  assert.equal(m.ways,ways);
  assert.ok(ways>2n**100n);
  assert.equal(G.pick(m).end,k);
  assert.equal(G.pick(m,ways).start,n-k);
  assert.equal(G.pick(m,ways-1n).start,n-k-1);
  assert.equal(G.counts(m).placements,String(ways));
  error(()=>G.inspect("a".repeat(n+1),Array(k).fill("a").join("[…]")),"hits");
});
test("bracketed ellipses only and controlled sizes",()=>{
  assert.deepEqual(G.parse("first ... part [ … ] middle [...] last"),["first ... part","middle","last"]);
  for(const q of ["abc","a ... b","a … b","a […][...] b"," […] tail","a[…]","x\0[…]y","a".repeat(9000)+"[…]b"])
    error(()=>G.parse(q),"quote");
  for(const cap of [NaN,1.1,-1,2000001,"280"])error(()=>G.inspect("abc","a[…]c",{cap}),"option");
  error(()=>G.inspect("abc","a[…]c",{watch:"\ud801"}),"watch");
  error(()=>G.inspect("abc","a[…]c",{watch:"x".repeat(513)}),"watch");
  error(()=>G.inspect("","a[…]c"),"input");
});
test("counts and location reports never contain user phrases",()=>{
  const m=G.inspect("Before PRIVATE after","Before[…]after",{watch:"PRIVATE"});
  const counts=G.report([m]);
  const coords=G.passage(m,G.pick(m));
  assert.doesNotMatch(JSON.stringify([counts,coords]),/PRIVATE|Before|after|selector|context/);
  assert.doesNotMatch(JSON.stringify(counts),/"(?:start|end|line|column)"/);
  assert.equal(counts.review,true);
  assert.equal(G.inspect("abc","a[…]c").state,"unchecked");
});
test("a selected reading becomes one portable highlight with all intervening words",async()=>{
  const m=set("both","-zh"),choice=G.pick(m,1n,"hidden");
  const page=await G.annotation(m,choice);
  const {marks}=await A.importPage(m.source.doc,page);
  assert.equal(marks.length,1);
  assert.match(marks[0].exact,/更换电机/);
  assert.equal(marks[0].start,choice.start);
  assert.equal(marks[0].end,choice.end);
  const big=G.inspect("a"+"x".repeat(4100)+"b","a[…]b",{cap:4100});
  await assert.rejects(G.annotation(big,G.pick(big)),e=>e.code==="range");
});
function cli(args,status=0){
  const r=spawnSync(process.execPath,["omissions.cjs",...args],{encoding:"utf8",cwd:__dirname,timeout:10000});
  assert.ifError(r.error);
  assert.doesNotMatch(r.stderr,/Replacing|PRIVATE|readings\.txt|\/omissions\/|Error:|node:internal/);
  assert.equal(r.status,status,r.stderr);
  if(status===2){assert.equal(r.stdout,"");return;}
  return JSON.parse(r.stdout);
}
test("CLI read-only checks, explicit disclosure and ranking agree with the library",()=>{
  const base=[file("readings"),file("first")],watch=["--watch",file("phrase")];
  assert.deepEqual(cli([...base,"--check"]),G.report([G.inspect(read("first"),read("readings"))]));
  assert.deepEqual(cli([...base,file("revised"),...watch,"--check"],1),G.report([set("first"),set("revised")]));
  const both=[file("readings"),file("both"),...watch,"--across","--kind","hidden","--pick","2"];
  assert.deepEqual(cli([...both,"--show"]).selection,{edition:1,...words(set("both","",{across:true}),2n,"hidden")});
  assert.doesNotMatch(JSON.stringify(cli([...both,"--locations"])),/Replacing|motor/);
  assert.equal(cli([...base,"--gap","1","--locations","--check"],1).selection,null);
  assert.equal(cli([...base,file("revised"),"--edition","1","--show"]).selection.gaps[0].text," alone ");
  for(const pair of [["--gap","-1"],["--gap","02"],["--kind","hidden"],["--edition","2","--show"],
        ["--check","--check"],["--pick","0","--show"],["--unknown"]])cli([...base,...pair],2);
});
test("CLI refuses to guess which annotation or overwrite an existing output",async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"duet-check-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const output=path.join(dir,"selection.jsonld");
  const args=[file("readings"),file("both"),"--annotation",output];
  cli(args,2);cli([...args,"--check"],2);assert.ok(!fs.existsSync(output));
  cli([...args,"--pick","2"]);
  const text=fs.readFileSync(output,"utf8");
  assert.match((await A.importPage(A.prepare(read("both")),text)).marks[0].exact,/Replacing/);
  cli([...args,"--pick","1"],2);
  assert.equal(fs.readFileSync(output,"utf8"),text);
});

test("the shortest new kind of path can require either a longer clear gap or a longer hidden gap",()=>{
  const model=lang=>G.inspect(read("notes"+lang),read("multi"+lang),{watch:read("keyword"+lang)});
  const en=model(""),zh=model("-zh");
  assert.deepEqual([en.hiddenAt,en.clearAt,zh.hiddenAt,zh.clearAt],[12,17,5,4]);
  assert.deepEqual([en.ways,en.hidden,zh.ways,zh.hidden],[4n,3n,4n,3n]);
  assert.equal(G.solve(en.source,{cap:16}).state,"every");
  assert.equal(G.solve(en.source,{cap:17}).state,"some");
  assert.equal(G.solve(zh.source,{cap:4}).state,"none");
  assert.equal(G.solve(zh.source,{cap:5}).state,"some");
  assert.equal(set("both","-zh",{cap:12}).state,"none");
  assert.equal(set("both","-zh",{cap:13}).state,"some");
});
test("thresholds can coincide or be absent even with a watch phrase",()=>{
  const m=G.inspect("a b z\n\na c z","a[…]z",{watch:"b",cap:1});
  assert.deepEqual([m.ways,m.minimum,m.clearAt,m.hiddenAt],[0n,3,3,3]);
  const both=G.solve(m.source,{cap:3});
  assert.equal(both.state,"some");
  const clear=G.inspect("x y","x[…]y");
  assert.deepEqual([clear.minimum,clear.hiddenAt,clear.clearAt],[1,null,null]);
});
