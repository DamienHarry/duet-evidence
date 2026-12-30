/* Recover the missing spans of an explicitly abridged quotation.
   No regular expressions come from the user and no text leaves the process. */
"use strict";
const GapQuotes = (anchor => {
  const limits = Object.freeze({
    pieces: 16, quote: 8192, phrase: 512, gap: anchor.limits.text,
    hits: 80000, defaultGap: 280
  });
  const messages = {
    quote: ["Give two to sixteen nonempty fragments separated by […] or [...]. Leave off the outer quotation marks.",
            "输入 2 至 16 个非空片段，片段间用 […] 或 [...] 分隔。请去掉外层引号。"],
    watch: ["Use a short literal phrase, up to 512 code points.", "查找词最长 512 个字符。"],
    option: ["Use a whole number from 0 to 2,000,000 for each omission.", "每处省略上限须为 0 到 2,000,000 的整数。"],
    rank: ["Choose a valid placement number.", "请选择范围内的位置组合序号。"],
    hits: ["Too many occurrences. Use longer fragments, a longer search phrase or a shorter passage.",
           "命中位置过多，请加长片段或查找词，或缩短原文。"]
  };
  class Problem extends Error {
    constructor(code) { super(messages[code][0]); this.code = code; }
    format(zh=false) { return messages[this.code][+zh]; }
  }
  const need = (ok, code) => { if (!ok) throw new Problem(code); };
  // Fold only whitespace. Case, punctuation, composition and accents are literal.
  const fold = str => str.replace(/\p{White_Space}+/gu, " ").replace(/^ | $/g, "");
  function literal(value, limit, code) {
    need(typeof value === "string" && value.length <= limit * 2 &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(value) &&
      Array.from(value).length <= limit, code);
    return fold(value);
  }
  function parse(raw) {
    const quote = literal(raw, limits.quote, "quote");
    const parts = quote.split(/\[ ?(?:…|\.{3}) ?\]/u).map(fold);
    need(parts.length >= 2 && parts.length <= limits.pieces && parts.every(Boolean), "quote");
    return parts;
  }
  function breaks(doc) {
    const edges = [];
    // Paragraph boundaries are blank lines. Single wrapped lines stay together.
    for (const m of doc.text.matchAll(/\n[^\S\n]*\n(?:[^\S\n]*\n)*/gu)) edges.push(doc.point(m.index));
    return edges;
  }
  function locate(text, quote, watch="") {
    const parts = parse(quote), phrase = literal(watch, limits.phrase, "watch");
    const doc = anchor.prepare(text);
    const edges = breaks(doc);
    let budget = limits.hits;
    function find(term) {
      const hits = [];
      let start = 0, barrier = 0;
      for (;;) {
        const at = doc.search.indexOf(term, start);
        if (at < 0) return hits;
        need(--budget >= 0, "hits");
        const a = doc.original(at), b = doc.original(at + term.length);
        while (barrier < edges.length && edges[barrier] < a) barrier++;
        hits.push({start:a, end:b, block:barrier, spans:barrier < edges.length && edges[barrier] < b});
        // Overlapping occurrences can participate in different placements.
        start = at + 1;
      }
    }
    return {doc, parts, phrase, layers:parts.map(find), watched:phrase ? find(phrase) : []};
  }

  // A bit for each kind of prefix. Bit 1 means still clear, bit 2 means
  // the watched phrase has already been hidden. At a right endpoint,
  // the latest watch that has ended splits predecessor positions in two.
  // Keep the latest reachable end of each type. If that end is too old,
  // every earlier end of the same type is also outside the cap.
  function reachable(layers, watched, cap, across) {
    if (!layers[0].length) return 0;
    let yes=new Uint8Array(layers[0].length).fill(1), mask=1;
    for (let i=1;i<layers.length;i++) {
      const prev=layers[i-1], next=layers[i];
      const reach=new Uint8Array(next.length);
      let pos=0, eligible=0, match=0, edge=-1;
      let priorClear=null, priorHidden=null, justHidden=null;
      mask=0;
      for (let k=0;k<next.length;k++) {
        const node=next[k];
        while (pos<prev.length && prev[pos].end<=node.start) {
          if (yes[pos]&1) priorClear=prev[pos];
          if (yes[pos]&2) priorHidden=prev[pos];
          pos++;
        }
        while (match<watched.length && watched[match].end<=node.start) edge=watched[match++].start;
        while (eligible<pos && prev[eligible].end<=edge) {
          if (yes[eligible]) justHidden=prev[eligible];
          eligible++;
        }
        const earliest=node.start-cap;
        if (priorClear && priorClear.end>edge && priorClear.end>=earliest &&
            (across || priorClear.block===node.block)) reach[k]|=1;
        if ((priorHidden && priorHidden.end>=earliest && (across || priorHidden.block===node.block)) ||
            (justHidden && justHidden.end>=earliest && (across || justHidden.block===node.block))) reach[k]|=2;
        mask|=reach[k];
      }
      if (!mask) return 0;
      yes=reach;
    }
    return mask;
  }
  function bounds(layers, source, across) {
    const memo=new Map();
    function at(cap) {
      if (!memo.has(cap)) memo.set(cap,reachable(layers,source.watched,cap,across));
      return memo.get(cap);
    }
    function first(bit) {
      let a=0, b=source.doc.size;
      if (!(at(b)&bit)) return null;
      while (a<b) {
        const mid=(a+b)>>>1;
        if (at(mid)&bit) b=mid;
        else a=mid+1;
      }
      return a;
    }
    const clearAt=first(1), hiddenAt=first(2);
    const minimum=clearAt===null ? hiddenAt : hiddenAt===null ? clearAt : Math.min(clearAt,hiddenAt);
    return {minimum,clearAt:source.phrase?clearAt:null,hiddenAt};
  }
  // Every left occurrence has a contiguous interval of possible right
  // occurrences. Once the gap contains one literal hit, all longer gaps
  // from that same left occurrence contain it as well.
  function connect(left, right, watched, cap, across) {
    let lo=0, hi=0, cut=0, match=0;
    for (const node of left) {
      while (lo < right.length && right[lo].start < node.end) lo++;
      hi = Math.max(hi, lo);
      while (hi < right.length && right[hi].start <= node.end + cap &&
          (across || right[hi].block === node.block)) hi++;
      while (match < watched.length && watched[match].start < node.end) match++;
      const first = watched[match];
      cut = Math.max(cut, lo);
      if (first) {
        while (cut < hi && right[cut].start < first.end) cut++;
      } else cut = hi;
      Object.assign(node, {lo, hi, cut, first:first && cut < hi ? first : null});
    }
  }
  function suffix(nodes, next) {
    const all=[0n], clear=[0n];
    for (const node of nodes) {
      const count = next ? next.all[node.hi]-next.all[node.lo] : 1n;
      const safe = next ? next.clear[node.cut]-next.clear[node.lo] : 1n;
      all.push(all[all.length-1]+count);
      clear.push(clear[clear.length-1]+safe);
    }
    return {nodes, all, clear};
  }
  function solve(source, {cap=limits.defaultGap, across=false}={}) {
    need(Number.isInteger(cap) && cap >= 0 && cap <= limits.gap && typeof across === "boolean", "option");
    const layers = source.layers.map(hits => hits.filter(c => across || !c.spans).map(c => ({...c})));
    const thresholds = bounds(layers, source, across);
    const steps = Array(layers.length);
    for (let i = layers.length-1; i >= 0; i--) {
      if (i+1 < layers.length) connect(layers[i], layers[i+1], source.watched, cap, across);
      steps[i] = suffix(layers[i], steps[i+1]);
    }
    const ways = steps[0].all.at(-1);
    const clear = steps[0].clear.at(-1);
    const hidden = ways-clear;
    const state = !ways ? "missing" : !source.phrase ? "unchecked" :
      !hidden ? "none" : !clear ? "every" : "some";
    return {source, cap, across, steps, ways, clear, hidden, state, ...thresholds};
  }
  const inspect = (text, quote, options={}) => solve(locate(text, quote, options.watch), options);
  const prefix = (step, kind, i) => kind==="hidden" ? step.all[i]-step.clear[i] :
    kind==="clear" ? step.clear[i] : step.all[i];
  // Return a 1-based placement in source order, optionally restricted to
  // paths with or without the search phrase in an omission. No path list.
  function pick(model, number=1n, kind="all") {
    need(kind==="all" || (!!model.source.phrase && (kind==="clear" || kind==="hidden")), "rank");
    const total = kind==="all" ? model.ways : model[kind];
    need(typeof number==="bigint" && number > 0n && number <= total, "rank");
    const parts=[], gaps=[];
    let rank=number, mode=kind, prev=null;
    for (const step of model.steps) {
      let lo=prev ? prev.lo : 0, hi=prev ? prev.hi : step.nodes.length;
      if (prev && mode==="clear") hi=prev.cut;
      if (prev && mode==="hidden") {
        // The first block has to hide the phrase later. In the second
        // the current gap already contains it, freeing all remaining edges.
        const before=prefix(step,"hidden",prev.cut)-prefix(step,"hidden",lo);
        if (rank > before) {
          rank-=before; mode="all"; lo=prev.cut;
        } else hi=prev.cut;
      }
      const target=prefix(step,mode,lo)+rank;
      while (lo < hi) {
        const mid=(lo+hi)>>>1;
        if (prefix(step,mode,mid+1) < target) lo=mid+1;
        else hi=mid;
      }
      const node=step.nodes[lo];
      rank=target-prefix(step,mode,lo);
      if (prev) {
        const hit=lo>=prev.cut ? prev.first : null;
        gaps.push({start:prev.end, end:node.start, hit:hit ? {start:hit.start, end:hit.end} : null});
      }
      parts.push({start:node.start, end:node.end});
      prev=node;
    }
    return {parts, gaps, start:parts[0].start, end:parts.at(-1).end, number, kind, total};
  }
  function counts(model) {
    const {cap, across, source, ways, hidden, clear, state, minimum} = model;
    return {format:"duet-omissions/1", unit:"code-points", parts:source.parts.length, cap, across,
      placements:String(ways), minimum, state,
      minimumContaining:model.hiddenAt, minimumWithout:model.clearAt,
      containing:source.phrase ? String(hidden) : null,
      without:source.phrase ? String(clear) : null};
  }
  function passage(model, choice, words=false) {
    const doc=model.source.doc;
    const at = value => ({
      start:value.start, end:value.end, ...doc.at(value.start),
      ...(words ? {text:doc.slice(value.start,value.end)} : {})
    });
    return {number:String(choice.number), kind:choice.kind, total:String(choice.total),
      parts:choice.parts.map(at),gaps:choice.gaps.map(g => ({...at(g), firstHit:g.hit ? at(g.hit) : null}))};
  }
  // Only call the gap contents unchanged when both editions have a
  // unique placement. Compare the actual omitted text (including spaces).
  function comparison(first, second) {
    if (!first.ways || (second && !second.ways)) return "missing";
    if (first.ways !== 1n || (second && second.ways !== 1n)) return "multiple";
    if (!second) return "unique";
    const a=pick(first), b=pick(second);
    const raw=(m,r)=>m.source.doc.slice(r.start,r.end);
    return a.gaps.length === b.gaps.length && a.gaps.every((g,i)=>
      raw(first,g) === raw(second,b.gaps[i])) ? "unchanged" : "changed";
  }
  function report(models) {
    const verdict=comparison(...models);
    const review=!["unique","unchanged"].includes(verdict) || models.some(m=>m.hidden);
    return {format:"duet-gap-review/1", verdict, review, editions:models.map(counts)};
  }
  async function annotation(model, selected) {
    const doc=model.source.doc;
    const mark=anchor.mark(doc,selected.start,selected.end);
    return anchor.annotationPage(doc,[mark]);
  }
  return Object.freeze({limits, Problem, parse, locate, solve, inspect, pick, counts, passage, comparison, report, annotation});
})(typeof module!=="undefined" && module.exports ? require("./anchor.cjs") : Anchor);
if (typeof module!=="undefined" && module.exports) module.exports=GapQuotes;
