#!/usr/bin/env node
"use strict";
// Plain-text paths keep quoted passages and watched phrases out of shell history.
const fs = require("node:fs");
const {read} = require("./anchors.cjs");
const A = require("./src/anchor.cjs");
const G = require("./src/gaps.cjs");
const help = [
  "Usage: node omissions.cjs QUOTE.txt SOURCE.txt [REVISION.txt] [options]",
  "",
  "Separate 2 to 16 literal fragments with […] or [...]. Use no outer quotes.",
  "  --watch FILE          Count placements hiding this literal phrase",
  "  --gap N               Maximum code points per omission, including whitespace (280)",
  "  --across              Permit crossing blank-line paragraph boundaries",
  "  --check               Return 1 for no match, ambiguity, changed omissions",
  "                        or any placement that omits the watched phrase",
  "  --edition N           Inspect edition 1 or 2 (defaults to the last input)",
  "  --kind hidden|clear   Only placements with or without the watched phrase",
  "  --pick N              1-based position within the selected group",
  "  --locations           Include code point spans and line/column numbers",
  "  --show                Include quoted and omitted text. May expose private data.",
  "  --annotation FILE     Create a new Web Annotation for the full selected passage",
  "",
  "Default output is counts only. Use -- before positional paths starting",
  "with a dash. --check does not write files. Invalid input or export exits 2."
].join("\n");
class Invalid extends Error {}
const requireOption = ok => {if(!ok)throw new Invalid("Invalid options. Run node omissions.cjs --help.");};
function options(args) {
  const files=[], values=new Map();
  let paths=false;
  for(let i=0;i<args.length;i++){
    const key=args[i];
    if(paths||!key.startsWith("-")){files.push(key);continue;}
    if(key==="--"){paths=true;continue;}
    requireOption(!values.has(key));
    if(["--across","--check","--locations","--show"].includes(key)){values.set(key,true);continue;}
    requireOption(["--watch","--gap","--edition","--kind","--pick","--annotation"].includes(key));
    const arg=args[++i];
    requireOption(arg&&!arg.startsWith("-"));
    values.set(key,arg);
  }
  const get=flag=>values.get("--"+flag);
  requireOption([2,3].includes(files.length)&&files.every(Boolean));
  const inspect=!!(get("locations")||get("show")||get("annotation"));
  requireOption(!(get("check")&&get("annotation")));
  requireOption(inspect||!(get("edition")||get("kind")||get("pick")));
  requireOption(!get("edition")||(/^[12]$/.test(get("edition"))&&Number(get("edition"))<files.length));
  requireOption(!get("gap")||/^(?:0|[1-9][0-9]{0,6})$/.test(get("gap")));
  requireOption(!get("pick")||/^[1-9][0-9]{0,95}$/.test(get("pick")));
  requireOption(!get("kind")||(get("watch")&&["hidden","clear"].includes(get("kind"))));
  return {files, inspect, get};
}
async function run(args) {
  if(args.length===1&&["-h","--help"].includes(args[0])){console.log(help);return 0;}
  const {files,inspect,get}=options(args);
  const quote=read(files[0]).replace(/^\uFEFF/,"");
  const watch=get("watch")?read(get("watch")).replace(/^\uFEFF/,""):"";
  if(get("watch")&&!/\P{White_Space}/u.test(watch))throw new G.Problem("watch");
  const opts={watch,cap:get("gap")===undefined?G.limits.defaultGap:Number(get("gap")),across:!!get("across")};
  const models=files.slice(1).map(path=>G.inspect(read(path),quote,opts));
  const report=G.report(models);
  if(inspect){
    const edition=Number(get("edition")||models.length);
    const model=models[edition-1],kind=get("kind")||"all";
    const available=kind==="all"?model.ways:model[kind];
    if(!available&&!get("pick")&&!get("annotation"))report.selection=null;
    else{
      if(get("annotation")&&available!==1n&&!get("pick"))
        throw new Invalid("For several placements choose one explicitly with --pick before writing.");
      const choice=G.pick(model,BigInt(get("pick")||"1"),kind);
      report.selection={edition,...G.passage(model,choice,!!get("show"))};
      if(get("annotation")){
        const page=await G.annotation(model,choice);
        try{fs.writeFileSync(get("annotation"),JSON.stringify(page,null,2)+"\n",{flag:"wx",mode:0o600});}
        catch{throw new Invalid("Choose a new output path in a writable folder.");}
      }
    }
  }
  process.stdout.write(JSON.stringify(report,null,2)+"\n");
  return get("check")&&report.review?1:0;
}
if(require.main===module){
  run(process.argv.slice(2)).then(status=>{process.exitCode=status;}).catch(error=>{
    console.error(error instanceof Invalid||error instanceof A.Problem||error instanceof G.Problem ?
      error.message : "Cannot complete the review. Choose readable local UTF-8 text files.");
    process.exitCode=2;
  });
}
module.exports={options};
