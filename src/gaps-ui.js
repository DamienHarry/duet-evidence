// Quotation review shares the host's normalized text and Web Annotation export.
function setupGaps(){
  const G=GapQuotes;
  const dic={
    highlights:["Highlights","标注迁移"],omissions:["Omissions","引文省略"],
    heading:["What did the quote leave out?","省略号里藏了什么？"],
    intro:["Restore the words between quoted fragments and check them against another edition.",
      "找回引文省去的内容，核对改版前后，省略号是否隐去了另一层意思。"],
    edit:["Check your own quote","核对自己的引文"],clear:["Clear here","清空本页"],
    sample:["EXAMPLE","示例"],desk:["Workshop notes","车间试验记录"],
    revision:["Correction","改版前后"],mixed:["Two readings","两处匹配"],multi:["Two gaps","两处省略"],
    openA:["Open A","打开 A"],openB:["Open B","打开 B"],
    source:["Compare plain texts","核对纯文本"],cancel:["Back","返回"],
    quote:["Abridged quotation","带省略标记的引文"],
    rule:["Use […] or [...] between fragments. Leave off outer quotation marks. Ordinary ellipses are literal punctuation. Case and punctuation must match. Runs of whitespace are treated as one space.",
      "在片段之间用 […] 或 [...]，去掉外层引号。未加方括号的省略号按普通标点处理。大小写和标点需一致，连续空白按一个空格匹配。"],
    one:["A · Original text","A · 原文"],two:["B · Revision (optional)","B · 修订稿（可选）"],
    clipped:["As quoted","摘录"],modify:["Edit text","编辑原文"],
    watch:["Look for a phrase in the omissions","查找被省去的词句"],cap:["Max per gap","每处最多字符"],
    across:["Allow paragraph breaks","允许跨段"],run:["Check quote","核对引文"],
    kept:["Quoted","保留片段"],cut:["Omitted","省略内容"],hit:["Phrase","查找词"],
    save:["Keep the context","保留上下文"],handoff:["Compare full quote →","核对完整引文 →"],counts:["↓ Counts JSON","↓ 统计 JSON"],
    saveHelp:["Send the full passage selected in A to the highlight review or save the counts for both texts.",
      "可把 A 中选定的完整段落交给标注迁移工具，或保存两版统计。"],
    oneHelp:["Save a Web Annotation above to preserve the full passage, or export the counts only.",
      "用上方的网页标注保留完整段落，或仅导出统计。"],
    share:["Counts omit the text, positions and file names. Web Annotations include all intervening words and nearby text. Read them before sharing.",
      "统计不含原文、位置和文件名。网页标注含完整引文、省略的内容和相邻文字，分享前请检查。"],
    help:["How matches are counted, privacy and limits","匹配方法、隐私与限制"],
    measure:["The cap applies to each omission, including spaces and punctuation. Count Unicode code points after normalizing line endings. Adjacent phrases can leave a gap of zero. A blank line separates paragraphs. A fragment cannot cross it unless paragraph breaks are allowed.",
      "每处上限包含空格和标点，统一换行后按 Unicode 码点计数。相邻的两个片段可以省略 0 个字符。空行分段，默认保留片段和省略部分都不可跨段。"],
    paths:["Each placement is a distinct sequence of ordered, non-overlapping fragment positions. Select any placement by number. The minimum is the smallest per-gap cap that admits any placement, with the paragraph setting unchanged.",
      "片段必须依次出现且不能重叠。任意一个片段的位置不同，就算一种组合。可输入序号直接跳转。「最小上限」指在当前跨段设置下，至少能找到一种组合的最小数值。"],
    accuracy:["A placement counts once if a complete literal search phrase occurs anywhere inside a single gap. It can be part of a word. Only the first hit in each gap is marked. The two-edition verdict compares raw omitted words, including whitespace, when both placements are unique. It cannot determine whether a claim follows from a source.",
      "查找词完整落在同一处省略内才算命中，可以是单词的一部分。每组只计一次，每处只标出第一次命中。两版都只有一种组合时，逐字比较被省去的内容，保留空白差异。是否断章取义仍需自己判断。"],
    privacy:["Clearing a view affects only that view. If you sent text to Highlights, clear that copy separately. Each plain text can be up to 2 MB. Use 2–16 fragments in 8,192 code points, a search phrase of up to 512 and up to 80,000 literal hits per edition. A full highlight is limited to 4,096 code points. Save app excludes your input.",
      "两页分别清空。若将引文送到标注迁移工具，请单独清空那里的文本。每份纯文本最多 2 MB，引文共 2 至 16 个片段，限 8,192 个码点。查找词最多 512 个码点，每版最多 80,000 次字面命中。完整标注限 4,096 个码点。离线版不含输入。"],
    cli:["For a read-only check with Node.js, save the clipped quote and optional search phrase in their own UTF-8 files.",
      "如需用 Node.js 执行只读检查，请将引文和可选查找词各存为一个 UTF-8 文件。"],
    compare:["The gaps differ across editions","两版省去的内容不同"],unchanged:["Both editions omit the same text","两版省去的内容相同"],
    multiple:["More than one reading fits","这段引文有多种位置组合"],unique:["One placement fits","只有一组位置匹配"],
    missing:["No complete placement under these rules","当前条件下找不到完整组合"],
    first:["A · Original","A · 原文"],second:["B · Revision","B · 修订稿"],
    changed:["The retained fragments match in both texts. Compare what the ellipsis hides.","两版都能逐一找到保留的片段。请比较省略号里的内容。"],
    single:["Compare the highlighted words with the fragment on each side.","请把标出的内容和两侧的引文连起来读。"],
    choose:["Review each position or select the placements that omit the search phrase.","可以逐项查看，也可筛选省略部分含查找词的组合。"],
    miss:["Check the fragments, increase the gap limit or allow paragraph breaks.","请核对片段，调大每处上限或允许跨段。"],
    count:["All placements","全部组合"],hidden:["Phrase omitted","含查找词"],away:["No phrase in gap","不含查找词"],
    watchHint:["Optional phrase","查找词（可选）"],waiting:["Paste a quote and at least one source. Files stay on this device.","请输入引文和至少一份原文。文件在本机处理。"],
    pending:["The text or rules changed. Run the check again.","文本或规则已改变，请重新核对。"],
    busy:["Reading local text…","正在读取本地文本…"],badFile:["Choose a valid UTF-8 plain text file.","请选择有效的 UTF-8 纯文本。"],
    invalid:["Cannot complete this check. Verify the text and settings.","无法完成本次核对。请检查文本和设置。"],
    saveMark:["↓ Full highlight","↓ 完整标注"],saveSource:["↓ Source text","↓ 原文"],
    tooLong:["The selected passage exceeds 4,096 code points. Choose a shorter passage to export a highlight.",
      "选中段落超过 4,096 个码点，请缩短后再导出标注。"],
    unavailable:["No placement in this edition. Check the words or the current paragraph setting.",
      "此版本找不到完整组合。请检查片段和跨段设置。"],
    placeholder:["The upgrade […] cut electricity use by 18%.","这次升级[…]耗电降低了 18%。"],
    discard:["Replace the text you entered in this view?","替换在此页面输入的文字？"]
  };
  const t=k=>local(...dic[k]);
  const set=(id,s)=>{$(id).textContent=s;};
  const pressed=(e,v)=>e.setAttribute("aria-pressed",String(v));
  const active=()=>!$("omissionView").hidden;
  const show=(id,v)=>{$(id).hidden=!v;};
  const button=(label,click,cls="")=>{
    const b=node("button",label,cls);b.type="button";b.onclick=click;return b;
  };
  let models=[], selected=[], example="", editing=false, custom=false, pending=false, failure=null;
  let readId=0, actionId=0, reading=false, visited=false;
  const controls=["gRaw","gFirst","gSecond","gCap","gWatch","gAcross"];
  const pack=()=>controls.map(id=>id==="gAcross"?$(id).checked:$(id).value);
  const fields=values=>controls.forEach((id,i)=>{
    if(id==="gAcross")$(id).checked=values[i];
    else $(id).value=values[i];
  });
  let backup=null;
  const word=(n,en,cn)=>zh?String(n)+cn:String(n)+" "+en+(String(n)==="1"?"":"s");
  const formatIssue=e=>e instanceof Anchor.Problem||e instanceof G.Problem?e.format(zh):t(e||"invalid");
  const defaultPick=()=>({mode:"all",rank:1n});
  function state(){
    document.querySelectorAll("[data-g]").forEach(n=>{n.textContent=t(n.dataset.g);});
    document.querySelectorAll("[data-demo-gap]").forEach(n=>pressed(n,n.dataset.demoGap===example));
    pressed($("showGaps"),active());pressed($("showHighlights"),!active());
    $("gWatch").placeholder=t("watchHint");$("gRaw").placeholder=t("placeholder");
    $("gCmd").setAttribute("aria-label",t("cli"));
    show("gEditor",editing);show("gCancel",!!backup);show("gEdit",!editing);
    show("gClipping",!editing&&(models.length>0||pending));
    if(!editing&&pending&&!models.length)drawQuote(G.parse($("gRaw").value));
    show("gError",failure);set("gError",failure?formatIssue(failure):"");
    $("gRun").disabled=reading;
    set("gState",reading?t("busy"):pending?t("pending"):!models.length?t("waiting"):"");
    show("gResults",models.length>0);
    $("gCounts").disabled=!models.length;
    $("gUseBoth").disabled=models.length!==2;
    if(models.length)render();
  }
  function discard(){
    models=[];selected=[];failure=null;actionId++;
    $("gComparisons").replaceChildren();$("gQuotation").replaceChildren();
    show("gExportNote",false);set("gExportNote","");set("gVerdict","");
  }
  function stop(){
    readId++;reading=false;
    $("gFileA").value=$("gFileB").value="";
  }
  function clear(){
    discard();stop();visited=true;editing=true;custom=false;backup=null;example="";pending=false;
    fields(["","","","280","",false]);$("gHelp").open=false;
    state();$("gRaw").focus();
  }
  function sample(key,reset=true){
    if(reset && custom && !confirm(t("discard")))return;
    const value=id=>examples["gap-"+id+(zh?"-zh":"")].trimEnd();
    const two=key==="multi";
    fields([value(two?"multi":"readings"),value(two?"notes":key==="mixed"?"both":"first"),
      key==="revision"?value("revised"):"",reset?"280":$("gCap").value,
      value(two?"keyword":"phrase"),reset?false:$("gAcross").checked]);
    custom=false;example=key;backup=null;visited=true;
    check();
  }
  function edit(blank=false){
    if(models.length)backup={values:pack(),example,custom,selected:selected.map(v=>({...v}))};
    if(blank&&example){
      fields(["","","","280","",false]);example="";
    }
    stop();discard();pending=false;editing=true;state();$("gRaw").focus();
  }
  function cancel(){
    if(!backup)return;
    const b=backup;backup=null;fields(b.values);example=b.example;custom=b.custom;
    check(b.selected);
  }
  function changed(id){
    stop();pending=true;
    if(["gFirst","gSecond","gRaw","gWatch"].includes(id)){example="";custom=true;}
    discard();state();
  }
  function check(restore=null){
    stop();discard();pending=false;
    try{
      const cap=$("gCap").value;
      if(!/^(?:0|[1-9][0-9]{0,6})$/.test(cap))throw new G.Problem("option");
      const texts=[$("gFirst").value];
      if($("gSecond").value)texts.push($("gSecond").value);
      const opts={watch:$("gWatch").value,cap:Number(cap),across:$("gAcross").checked};
      const evaluated=texts.map(text=>G.inspect(text,$("gRaw").value,opts));
      models=evaluated;
      selected=restore||models.map(defaultPick);
      backup=null;editing=false;
    }catch(err){
      failure=err instanceof G.Problem||err instanceof Anchor.Problem?err:"invalid";
      editing=true;
    }
    state();
  }
  async function openFile(side,file){
    if(!file)return;
    const id=++readId;reading=true;discard();pending=false;state();
    try{
      if(file.size>Anchor.limits.text)throw new Anchor.Problem("size");
      const data=await file.arrayBuffer();
      if(id!==readId)return;
      const doc=Anchor.prepare(Anchor.decode(data));
      $(side).value=doc.text;custom=true;example="";
    }catch(err){
      if(id!==readId)return;
      $(side).value="";custom=true;example="";
      failure=err instanceof Anchor.Problem?err:"badFile";
    }finally{
      if(id===readId){stop();state();}
    }
  }
  function drawQuote(labels){
    const box=$("gQuotation");box.replaceChildren();
    labels.forEach((part,i)=>{
      if(i)box.append(node("span","[…]","gHook"));
      box.append(document.createTextNode(part));
    });
  }
  function current(i){
    const model=models[i],s=selected[i];
    return model?.ways?G.pick(model,s.rank,s.mode):null;
  }
  function explain(model){
    const {ways,hidden,state}=model;
    if(!ways)return t("miss");
    if(state==="unchecked")return local("No phrase selected. Read the entire passage.","未指定查找词。请通读还原的完整引文。");
    if(state==="every")return local("Every placement omits the phrase.","所有组合都省去了查找词。");
    if(state==="none")return local("No omission contains this phrase.","省略内容中没有查找词。");
    return local(hidden+" of "+ways+" placements omit the phrase.",ways+" 种组合中有 "+hidden+" 种省去了查找词。");
  }
  function snippet(model,choice){
    const {doc}=model.source;
    const root=node("div","","gBody"),text=node("div","","gText");
    text.dir="auto";text.tabIndex=0;
    const before=doc.slice(choice.start-64,choice.start).split(/\n[^\S\n]*\n/u).pop();
    const after=doc.slice(choice.end,choice.end+64).split(/\n[^\S\n]*\n/u)[0];
    const prefix=node("div",before,"gAround"),suffix=node("div",after,"gAround");
    prefix.dir=suffix.dir="auto";
    root.append(prefix,text,suffix);
    for(const [i,piece] of choice.parts.entries()){
      text.append(node("span",doc.slice(piece.start,piece.end),"gKept"));
      const gap=choice.gaps[i];if(!gap)continue;
      const hit=gap.hit;
      if(gap.start===gap.end){
        const zero=node("span","∅","gZero");
        zero.title=local("Empty omission","此处未省去字符");text.append(zero);
      }else if(hit){
        if(gap.start<hit.start)text.append(node("span",doc.slice(gap.start,hit.start),"gCut"));
        text.append(node("mark",doc.slice(hit.start,hit.end),"gHit"));
        if(hit.end<gap.end)text.append(node("span",doc.slice(hit.end,gap.end),"gCut"));
      }else text.append(node("span",doc.slice(gap.start,gap.end),"gCut"));
    }
    return root;
  }
  function go(i,s,action){
    selected[i]=s;actionId++;render();
    const target=$("gEdition"+i);
    const el=target.querySelector("[data-control='"+action+"']");
    if(el&&!el.disabled)el.focus({preventScroll:true});
    else target.querySelector("h3").focus({preventScroll:true});
  }
  function paging(i,choice){
    const model=models[i],set=selected[i];
    const nav=node("div","","flex gPager");
    const tag=(i?"B":"A")+" · ";
    if(model.clear&&model.hidden){
      const group=node("label"),select=node("select");
      select.dataset.control="mode";
      select.setAttribute("aria-label",tag+local("Which placements","筛选组合"));
      for(const [mode,name,total] of [["all","count",model.ways],["hidden","hidden",model.hidden],["clear","away",model.clear]]){
        const option=node("option",t(name)+" ("+total+")");
        option.value=mode;select.append(option);
      }
      select.value=set.mode;
      select.onchange=()=>go(i,{mode:select.value,rank:1n},"mode");
      group.append(select);nav.append(group);
    }
    const prev=button("←",()=>go(i,{...set,rank:set.rank-1n},"prev"));
    prev.dataset.control="prev";prev.disabled=set.rank<=1n;
    prev.setAttribute("aria-label",tag+local("Previous placement","上一组"));
    const input=node("input");
    input.type="text";input.inputMode="numeric";input.autocomplete="off";input.maxLength=96;
    input.dataset.control="number";
    input.value=String(choice.number);
    input.setAttribute("aria-label",tag+local("Placement number","组合序号"));
    const label=node("label","","gNumber");label.append(input);
    const jump=()=>{
      if(!/^[1-9][0-9]{0,95}$/.test(input.value)||BigInt(input.value)>choice.total){
        input.setAttribute("aria-invalid","true");
        line.textContent=new G.Problem("rank").format(zh)+" 1 – "+choice.total;
        return;
      }
      go(i,{...set,rank:BigInt(input.value)},"number");
    };
    const submit=button(local("Go","跳转"),jump);
    submit.setAttribute("aria-label",tag+local("Go to placement","跳转到组合"));
    input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();jump();}};
    const next=button("→",()=>go(i,{...set,rank:set.rank+1n},"next"));
    next.dataset.control="next";next.disabled=set.rank>=choice.total;
    next.setAttribute("aria-label",tag+local("Next placement","下一组"));
    const line=node("div",local("Placement ","组合 ")+choice.number+" / "+choice.total,"gStats");
    line.setAttribute("role","status");
    nav.append(prev,label,submit,next,line);
    return nav;
  }
  function locateLabel(doc,where){
    const at=doc.at(where);
    return local("Line "+at.line+", column "+at.column,"第 "+at.line+" 行，第 "+at.column+" 列");
  }
  function threshold(model,i){
    if(model.hiddenAt===null||model.clearAt===null)return null;
    const details=node("div","","gThreshold");
    details.append(node("h4",local("When does another reading become possible?","上限放宽 1 个字符，会增加哪种组合？")));
    const {hiddenAt,clearAt}=model;
    const edge=Math.max(hiddenAt,clearAt), text=hiddenAt===clearAt?
      local("Both types first occur at the same cap.","两种组合在同一上限首次出现。"):
      hiddenAt>clearAt?
      local("A placement that hides this phrase first appears at "+edge+".","含查找词的省略首次出现在上限为 "+edge+" 时。"):
      local("The first placement without this phrase appears at "+edge+".","不含查找词的省略首次出现在上限为 "+edge+" 时。");
    const stats=node("p",local("Minimum with phrase ","含查找词至少 ")+hiddenAt+
      " · "+local("Without ","不含至少 ")+clearAt);
    details.append(stats,node("p",text));
    const row=node("div","","flex");
    for(const cap of [edge-1,edge]){
      if(cap<0)continue;
      const test=button(local("Set cap to ","上限设为 ")+cap,()=>{
        $("gCap").value=String(cap);check();
        $("gEdition"+i)?.querySelector("[data-cap='"+cap+"']")?.focus({preventScroll:true});
      });
      test.dataset.cap=String(cap);pressed(test,cap===model.cap);row.append(test);
    }
    details.append(row);return details;
  }
  function edition(model,i){
    const id=i?"B":"A",choice=current(i),doc=model.source.doc;
    const root=node("article","","sheet gEdition");root.id="gEdition"+i;
    const head=node("div","","flex gSplit gTop");
    const heading=node("h3",t(i?"second":"first"));heading.tabIndex=-1;
    const severe=model.state==="every"||model.state==="missing";
    const warn=severe||model.state==="some"||model.ways>1n;
    head.append(heading,node("span",word(model.ways,"placement"," 种组合"),
      "gCounts"+(severe?" warn all":warn?" warn":"")));
    root.append(head,node("p",explain(model),"gFinding"+(model.hidden?" warn":"")));
    if(model.ways>1n)root.append(paging(i,choice));
    if(choice){
      root.append(snippet(model,choice));
      const gaps=choice.gaps.map(g=>g.end-g.start);
      const position=node("div",locateLabel(doc,choice.start)+" · "+local("Omitted ","省去 ")+
        gaps.join(" + ")+local(gaps.length===1&&gaps[0]===1?" character":" characters"," 个字符"),"gWhere");
      root.append(position);
    }
    const detail=node("div","","gSnip");
    if(model.minimum===null)detail.append(node("p",t("unavailable"),"gCaption"));
    else{
      const caption=node("div","","gCaption");
      caption.append(local("Smallest possible cap ","最小上限 "),node("b",String(model.minimum)));
      detail.append(caption);
      if(model.cap!==model.minimum){
        const tighten=button(local("Try a cap of ","用上限 ")+model.minimum+(zh?" 核对":""),()=>{
          $("gCap").value=String(model.minimum);check();$("gCap").focus({preventScroll:true});
        },"textBtn gTight");
        tighten.setAttribute("aria-label",id+" · "+tighten.textContent+" · "+t("cap"));
        detail.append(tighten);
      }
    }
    root.append(detail);
    const proof=threshold(model,i);
    if(proof)root.append(proof);
    const foot=node("div","","flex gFooter");
    const save=button(t("saveMark"),()=>annotation(i),"soft");
    save.setAttribute("aria-label",t("saveMark")+" · "+id);
    save.dataset.save=id;
    save.disabled=!choice||choice.end-choice.start>A.limits.quote;
    const file=button(t("saveSource"),()=>download("source-"+id+".txt",doc.text,"text/plain"));
    file.setAttribute("aria-label",t("saveSource")+" · "+id);
    file.dataset.source=id;
    if(choice&&save.disabled)root.append(node("p",t("tooLong"),"gCaption"));
    foot.append(save,file);root.append(foot);
    return root;
  }
  function render(){
    const {verdict}=G.report(models);
    drawQuote(models[0].source.parts);
    set("gVerdict",t(verdict==="changed"?"compare":verdict));
    set("gState",t(verdict==="missing"?"miss":verdict==="multiple"?"choose":models.length===2?"changed":"single"));
    const box=$("gComparisons");
    box.classList.toggle("gSolo",models.length===1);
    box.replaceChildren(...models.map(edition));
    show("gUseBoth",models.length===2);
    const first=current(0);
    $("gUseBoth").disabled=models.length!==2||!first||first.end-first.start>A.limits.quote;
    set("gSaveExplain",t(models.length===2?"saveHelp":"oneHelp"));
    show("gExportNote",false);set("gExportNote","");
  }
  const A=Anchor;
  async function annotation(i){
    const id=++actionId;
    try{
      const picked=current(i);
      if(!picked)return;
      const data=await G.annotation(models[i],picked);
      if(id===actionId&&active())download("full-quote-"+(i?"B":"A")+".jsonld",packed(data),"application/ld+json");
    }catch(err){
      if(id!==actionId)return;
      set("gExportNote",formatIssue(err instanceof A.Problem?err:"invalid"));show("gExportNote",true);
    }
  }
  function translate(){
    if(example&&models.length&&!editing&&!pending)sample(example,false);
    else state();
  }
  function activate(on){
    show("editionView",!on);show("omissionView",on);
    if(on&&!visited)sample("revision");
    else state();
    window.scrollTo({top:0,behavior:"instant"});
  }
  function start(){
    const deep=/^#(gaps|readings|multigap)(-zh)?$/.exec(location.hash);
    if(!deep){state();return;}
    zh=!!deep[2];
    show("editionView",false);show("omissionView",true);
    sample(deep[1]==="readings"?"mixed":deep[1]==="multigap"?"multi":"revision");
  }
  $("showHighlights").onclick=()=>activate(false);
  $("showGaps").onclick=()=>activate(true);
  $("gClear").onclick=clear;
  $("gEdit").onclick=()=>edit(true);
  $("gModify").onclick=()=>edit();
  $("gCancel").onclick=cancel;
  $("gRun").onclick=()=>check();
  $("gCounts").onclick=()=>{if(models.length)download("duet-omissions.json",packed(G.report(models)),"application/json");};
  $("gUseBoth").onclick=()=>{
    const choice=current(0);
    if(!choice||models.length!==2)return;
    const {doc}=models[0].source, revision=models[1].source.doc;
    const mark=A.mark(doc,choice.start,choice.end);
    if(!canLeave())return;
    empty();source=doc;marks=[mark];
    $("original").value=doc.text;$("revision").value=revision.text;
    activate(false);run(revision,true);
  };
  for(const id of controls){
    $(id).oninput=()=>changed(id);
    if(id==="gAcross")$(id).onchange=()=>{if(!editing)check();};
    if(id==="gWatch"||id==="gCap")$(id).onkeydown=e=>{
      if(e.key==="Enter"&&!e.isComposing){e.preventDefault();check();}
    };
  }
  for(const [key,id] of [["A","gFirst"],["B","gSecond"]]){
    $("gOpen"+key).onclick=()=>$("gFile"+key).click();
    $("gFile"+key).onchange=()=>openFile(id,$("gFile"+key).files[0]);
  }
  for(const b of document.querySelectorAll("[data-demo-gap]"))b.onclick=()=>sample(b.dataset.demoGap);
  return {translate,start};
}
