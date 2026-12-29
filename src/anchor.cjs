/* Duet Evidence · relocate local plain-text highlights across revisions. MIT. */
"use strict";
const Anchor = (() => {
  const limits = Object.freeze({
    text: 2_000_000, json: 4_000_000, count: 120, quote: 4096, context: 512,
    totalQuote: 180_000, work: 120_000_000, candidates: 20_000, nearby: 32
  });
  const messages = {
    input: ["Use nonempty UTF-8 plain text. Remove invalid characters.", "请输入非空的 UTF-8 纯文本，移除无效字符。"],
    size: ["Use up to 2 MB per text and 4 MB for the annotations.", "两版原文各限 2 MB，标注文件限 4 MB。"],
    json: ["Use valid annotation JSON with distinct keys and at most 64 levels.", "请使用有效的标注 JSON，键名不能重复，嵌套最多 64 层。"],
    shape: ["Choose a Web Annotation, an AnnotationPage or a list of highlights from one source.", "请选择一条网页标注、一个标注页或来自同一篇原文的标注列表。"],
    source: ["These highlights point to different documents or the wrong original. Check the source.", "标注来自不同文档，或与原版不一致，请核对来源。"],
    context: ["The saved quote, position or surrounding text disagrees with the original.", "保存的引文、位置或上下文与原版不一致。"],
    selector: ["Use one text quote or text position per highlight. Other selector types alone are unsupported.", "每条标注需包含引文或字符位置。暂不支持仅含其他定位方式的标注。"],
    duplicate: ["The same range is marked twice. Keep one copy.", "同一区间被重复标注，请保留一份。"],
    ambiguous: ["More than one passage in the original fits. Add a verified position or more context.", "原版有多处匹配。请补充可靠位置或更多上下文。"],
    range: ["Select whole characters in the original, with up to 4,096 code points and no outer whitespace.", "请在原版选择完整的字符，首尾不能有空白，最多 4,096 个码点。"],
    short: ["Select some text in the original first.", "请先在原版中选中文字。"],
    amount: ["Use 1–120 highlights, up to 180,000 code points in total.", "支持 1 至 120 条标注，选中文字总计最多 18 万个码点。"],
    work: ["This comparison is too large or too repetitive. Use a smaller text or fewer, longer quotes.", "对比规模过大或重复太多，请缩短文档、减少标注或选取更长的引文。"],
    digest: ["A secure browser context with local SHA-256 is needed for the file identifier.", "文件标识需要支持本地 SHA-256 的安全浏览器环境。"],
    strict: ["In verbatim mode the selected text must exactly match the original.", "逐字模式下，新选的文字必须与原引文完全一致。"],
    unresolved: ["Resolve every highlight before exporting. No partial file was created.", "请先解决全部标注。没有生成不完整的文件。"]
  };

  class Problem extends Error {
    constructor(code, item = 0) {
      super(messages[code][0] + (item ? " Highlight " + item + "." : ""));
      this.code = code;
      this.item = item;
    }
    format(zh = false) {
      return messages[this.code][+zh] + (this.item ? (zh ? " 第 " + this.item + " 条标注。" : " Highlight " + this.item + ".") : "");
    }
  }
  const check = (ok, code, item) => { if (!ok) throw new Problem(code, item); };
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const object = obj => !!obj && typeof obj === "object" && !Array.isArray(obj);
  const encoder = new TextEncoder();
  const bytes = s => encoder.encode(s).length;
  const clean = s => typeof s === "string" && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(s);
  const space = /[\p{White_Space}]+/gu;
  const fold = raw => raw.replace(space, " ");
  const trimmed = text => {
    let first = 0, end = text.length;
    while (first < end && /\p{White_Space}/u.test(text[first])) first++;
    while (end > first && /\p{White_Space}/u.test(text[end - 1])) end--;
    return text.slice(first, end);
  };
  const length = text => Array.from(text).length;
  const lines = s => s.replace(/\r\n?/g, "\n");
  function decode(data, kind = "text") {
    check(data.byteLength <= limits[kind], "size");
    try { return new TextDecoder("utf-8", {fatal:true, ignoreBOM:true}).decode(data); }
    catch { throw new Problem(kind === "json" ? "json" : "input"); }
  }

  // JSON.parse is the syntax authority. Scan validated JSON once more so
  // escaped duplicates cannot silently replace an earlier position or quote.
  function parseJSON(raw) {
    check(typeof raw === "string" && raw.length <= limits.json && bytes(raw) <= limits.json, "size");
    const text = raw.replace(/^\uFEFF/, "");
    let data;
    try {data = JSON.parse(text);} catch {throw new Problem("json");}
    const stack = [];
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === "[" || c === "{") {
        check(stack.length < 64, "json");
        stack.push(c === "{" ? new Set() : null);
      } else if (c === "}" || c === "]") stack.pop();
      else if (c === '"') {
        const begin = i;
        while (text[++i] !== '"') if (text[i] === "\\") i++;
        let j = i + 1;
        while (j < text.length && /\s/.test(text[j])) j++;
        if (text[j] === ":") {
          const key = JSON.parse(text.slice(begin, i + 1));
          const keys = stack[stack.length - 1];
          check(!keys.has(key), "json");
          keys.add(key);
        }
      }
    }
    return data;
  }

  function lower(list, value) {
    let lo = 0, hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (list[mid] < value) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  // Web Annotation positions count Unicode code points. DOM selection
  // offsets count UTF-16 units. A second mapping folds whitespace for search
  // only. Each result is returned in positions from the actual plain text.
  function prepare(raw) {
    check(typeof raw === "string" && raw.length <= limits.text && bytes(raw) <= limits.text, "size");
    const text = lines(raw.replace(/^\uFEFF/, ""));
    check(clean(text) && !text.startsWith("\uFEFF") && /\P{White_Space}/u.test(text), "input");
    const points = new Uint32Array(text.length + 1);
    const row = [0];
    let n = 0;
    for (let i = 0; i < text.length;) {
      points[n++] = i;
      if (text[i] === "\n") row.push(n);
      i += text.codePointAt(i) > 65535 ? 2 : 1;
    }
    points[n] = text.length;
    const units = points.subarray(0, n + 1);
    const point = unit => {
      const at = lower(units, unit);
      check(Number.isSafeInteger(unit) && at <= n && units[at] === unit, "range");
      return at;
    };
    const slice = (start, end) => text.slice(units[Math.max(0, start)], units[Math.min(n, end)]);
    const at = start => {
      const line = lower(row, start + 1);
      return {line, column: start - row[line - 1] + 1};
    };
    const search = fold(text);
    const map = new Uint32Array(search.length + 1);
    let i = 0, u = 0;
    for (const match of text.matchAll(space)) {
      while (u < match.index) map[i++] = u++;
      map[i++] = u;
      u += match[0].length;
    }
    while (u <= text.length) map[i++] = u++;
    return {text, size:n, search, point, slice, at, unit:i => units[i], original:i => point(map[i])};
  }

  function validateRange(doc, start, end) {
    check(Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
      start >= 0 && end <= doc.size && start < end && end - start <= limits.quote, "range");
    const exact = doc.slice(start, end);
    check(trimmed(exact) === exact, "range");
    return exact;
  }
  function mark(doc, start, end) {
    const exact = validateRange(doc, start, end);
    // Avoid leaking text from neighboring paragraphs into a new highlight.
    const edge = /\n[ \t]*\n/;
    const prefix = doc.slice(start - limits.nearby, start).split(edge).pop();
    const suffix = doc.slice(end, end + limits.nearby).split(edge)[0];
    return {start, end, exact, prefix, suffix};
  }
  function selection(doc, startUnit, endUnit) {
    let start = doc.point(startUnit), end = doc.point(endUnit);
    while (start < end && /\p{White_Space}/u.test(doc.slice(start, start + 1))) start++;
    while (end > start && /\p{White_Space}/u.test(doc.slice(end - 1, end))) end--;
    check(start < end, "short");
    return mark(doc, start, end);
  }

  function verify(doc, mark) {
    check(object(mark), "selector");
    const {start, end, exact, prefix, suffix} = mark;
    check(validateRange(doc, start, end) === exact, "context");
    for (const side of [prefix, suffix]) {
      check(clean(side) && side.length <= limits.context * 2 && length(side) <= limits.context, "selector");
    }
    check(doc.slice(start - length(prefix), start) === prefix &&
      doc.slice(end, end + length(suffix)) === suffix, "context");
    return mark;
  }
  function numbered(n, fn) {
    try {return fn();}
    catch (error) {
      if (error instanceof Problem) throw new Problem(error.code, n);
      throw error;
    }
  }
  function validated(doc, marks) {
    check(Array.isArray(marks) && marks.length && marks.length <= limits.count, "amount");
    const known = new Set();
    let total = 0;
    return marks.map((m, i) => numbered(i + 1, () => {
      const item = verify(doc, m);
      const key = item.start + "-" + item.end;
      check(!known.has(key), "duplicate");
      known.add(key);
      total += item.end - item.start;
      check(total <= limits.totalQuote, "amount");
      return item;
    }));
  }

  // Linear-time substring enumeration, including overlaps. Limit the work
  // and fail as a whole instead of silently truncating a repetitive document.
  function budget() {
    let left = limits.work, positions = limits.candidates;
    return {
      scan(n) { left -= n; check(left >= 0, "work"); },
      match() { check(--positions >= 0, "work"); }
    };
  }
  function* occurrences(text, pattern, cost) {
    check(pattern && pattern.length, "range");
    cost.scan(text.length + pattern.length);
    const failure = new Uint32Array(pattern.length);
    for (let i = 1, j = 0; i < pattern.length; i++) {
      while (j && pattern[i] !== pattern[j]) j = failure[j - 1];
      if (pattern[i] === pattern[j]) j++;
      failure[i] = j;
    }
    for (let i = 0, j = 0; i < text.length; i++) {
      while (j && text[i] !== pattern[j]) j = failure[j - 1];
      if (text[i] === pattern[j]) j++;
      if (j === pattern.length) {
        cost.match();
        yield i - j + 1;
        j = failure[j - 1];
      }
    }
  }

  function toMark(doc, quote, position, cost) {
    check(quote || position, "selector");
    let prefix, suffix, start, end;
    if (position) {
      ({start, end} = position);
      validateRange(doc, start, end);
    }
    if (!quote) return mark(doc, start, end);
    check(clean(quote.exact) && quote.exact.length && quote.exact.length <= limits.quote * 2, "selector");
    const value = lines(quote.exact);
    const side = key => {
      if (!own(quote, key)) return "";
      const s = quote[key];
      check(clean(s) && s.length <= limits.context * 2 && length(lines(s)) <= limits.context, "selector");
      return lines(s);
    };
    prefix = side("prefix");
    suffix = side("suffix");
    if (!position) {
      for (const found of occurrences(doc.text, value, cost)) {
        if (!doc.text.endsWith(prefix, found) || !doc.text.startsWith(suffix, found + value.length)) continue;
        check(start === undefined, "ambiguous");
        start = doc.point(found);
        end = doc.point(found + value.length);
      }
      check(start !== undefined, "context");
    }
    verify(doc, {start, end, exact:value, prefix, suffix});
    // Keep the provided context. If both sides are absent we can derive
    // limited paragraph-local context from the proven old position.
    return prefix || suffix ? {start, end, exact:value, prefix, suffix} : mark(doc, start, end);
  }

  async function digest(text) {
    const subtle = globalThis.crypto?.subtle ??
      (typeof require === "function" ? require("node:crypto").webcrypto.subtle : null);
    check(subtle, "digest");
    let data;
    try {data = new Uint8Array(await subtle.digest("SHA-256", encoder.encode(text)));}
    catch {throw new Problem("digest");}
    return btoa(String.fromCharCode(...data)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  }
  const address = async doc => "ni:///sha-256;" + await digest(doc.text);
  const context = "http://www.w3.org/ns/anno.jsonld";
  async function annotationPage(doc, highlights) {
    const marks = validated(doc, highlights);
    const source = await address(doc);
    const items = marks.map(({start, end, exact, prefix, suffix}) => ({
      id: source + "#highlight-" + start + "-" + end,
      type: "Annotation", motivation: "highlighting",
      target: {source, selector: [
        {type:"TextQuoteSelector", exact, prefix, suffix},
        {type:"TextPositionSelector", start, end}
      ]}
    }));
    const id = source + "#highlights-" + await digest(JSON.stringify(items));
    const result = {"@context":context, id, type:"AnnotationPage", items};
    check(bytes(JSON.stringify(result, null, 2) + "\n") <= limits.json, "size");
    return result;
  }

  async function importPage(doc, data) {
    const page = typeof data === "string" ? parseJSON(data) : data;
    check(object(page) || Array.isArray(page), "shape");
    let items;
    if (Array.isArray(page)) items = page;
    else if (page.type === "AnnotationPage") items = page.items;
    else if (Array.isArray(page.rows)) items = page.rows;
    else if (own(page, "target")) items = [page];
    check(Array.isArray(items), "shape");
    check(items.length && items.length <= limits.count, "amount");
    const cost = budget();
    let source;
    const marks = items.map((item, i) => numbered(i + 1, () => {
      check(object(item), "shape");
      const targets = Array.isArray(item.target) ? item.target : [item.target];
      check(targets.length === 1 && object(targets[0]), "shape");
      const target = targets[0];
      const uri = object(target.source) ? target.source.id : target.source;
      check(clean(uri) && uri.trim() && uri.length <= 4096, "source");
      if (source === undefined) source = uri;
      check(uri === source, "source");
      const types = Array.isArray(target.selector) ? target.selector : [target.selector];
      check(types.length && types.length <= 32 && types.every(object), "selector");
      let quote, position;
      for (const selector of types) {
        if (selector.type === "TextQuoteSelector") {
          check(!quote && !own(selector, "refinedBy"), "selector");
          quote = selector;
        } else if (selector.type === "TextPositionSelector") {
          check(!position && !own(selector, "refinedBy"), "selector");
          position = selector;
        }
      }
      return toMark(doc, quote, position, cost);
    }));
    if (/^ni:/i.test(source)) check(source === await address(doc), "source");
    return {marks:validated(doc, marks), bound:source.startsWith("ni:")};
  }

  function location(doc, first, last) {
    const start = doc.original(first), end = doc.original(last);
    return {start, end, ...doc.at(start)};
  }
  function candidates(doc, anchor, cost) {
    const result = [];
    const term = fold(anchor.exact);
    const prefix = fold(anchor.prefix);
    const suffix = fold(anchor.suffix);
    for (const first of occurrences(doc.search, term, cost)) {
      const last = first + term.length;
      const range = location(doc, first, last);
      // An isolated numeral like "15" must not relocate inside "115".
      // The same rule protects letters and combining marks at word edges.
      const word = /[\p{L}\p{M}\p{N}\p{Pc}\u200c\u200d]/u;
      const previous = doc.slice(range.start - 1, range.start);
      const next = doc.slice(range.end, range.end + 1);
      const before = prefix ? doc.search.endsWith(prefix, first) :
        !(word.test(previous) && word.test(doc.slice(range.start, range.start + 1)));
      const after = suffix ? doc.search.startsWith(suffix, last) :
        !(word.test(next) && word.test(doc.slice(range.end - 1, range.end)));
      const legal = range.end - range.start <= limits.quote;
      result.push({...range, before, after, legal,
        verbatim: legal && doc.slice(range.start, range.end) === anchor.exact});
    }
    return result;
  }

  // A possible edit is only a review hint. Require two sufficiently long,
  // unchanged flanks, a single bounded gap, and no paragraph break in it.
  // A near match is never silently substituted for an exact quotation.
  function changedGap(doc, anchor, cost) {
    const left = fold(anchor.prefix), right = fold(anchor.suffix);
    if ([left, right].some(s => length(s.replace(/[^\p{L}\p{N}]/gu, "")) < 4)) return null;
    let hint = null;
    const closings = Array.from(occurrences(doc.search, right, cost));
    if (!closings.length) return null;
    for (const found of occurrences(doc.search, left, cost)) {
      const first = found + left.length;
      const last = closings[lower(closings, first)];
      if (last === undefined || first >= last || last - first > anchor.exact.length + 360) continue;
      const place = location(doc, first, last);
      if (place.end - place.start > limits.quote + 180) continue;
      const fragment = doc.slice(place.start, place.end);
      if (!trimmed(fragment) || /\n[ \t]*\n/.test(fragment) || fold(fragment) === fold(anchor.exact)) continue;
      if (hint) return null;
      hint = place;
    }
    return hint;
  }

  const states = ["same", "moved", "wrapped", "ambiguous", "changed", "context", "missing", "collision", "long"];
  function compare(before, after, marks) {
    const cost = budget();
    const identical = before.text === after.text;
    const rows = validated(before, marks).map((origin, i) => numbered(i + 1, () => {
      const matches = candidates(after, origin, cost);
      const fits = matches.filter(m => m.before && m.after);
      let pick = null, state, hint = null;
      if (identical) {
        pick = fits.find(m => m.start === origin.start && m.end === origin.end);
        check(pick, "context");
      } else if (fits.length === 1) pick = fits[0];
      else if (fits.length > 1) state = "ambiguous";
      else {
        hint = changedGap(after, origin, cost);
        state = hint ? "changed" : !matches.length ? "missing" : matches.length === 1 ? "context" : "ambiguous";
      }
      if (pick && !identical) {
        // An identical paragraph can disappear while its twin survives. An
        // old position resolves the past but cannot identify that survivor.
        const oldFits = candidates(before, origin, cost).filter(m => m.before && m.after);
        if (oldFits.length > 1) {state = "context"; pick = null;}
      }
      if (pick && !pick.legal) {state = "long"; pick = null;}
      if (pick) state = !pick.verbatim ? "wrapped" : pick.start === origin.start ? "same" : "moved";
      return {origin, at:before.at(origin.start), state, matches, hint, pick};
    }));
    // Do not merge two old annotations into one new range, even when every
    // individual search has exactly one context-compatible result.
    const selected = new Map();
    for (const row of rows) {
      if (!row.pick) continue;
      const key = row.pick.start + "-" + row.pick.end;
      const previous = selected.get(key);
      if (previous) {
        previous.state = row.state = "collision";
        previous.pick = row.pick = null;
      } else selected.set(key, row);
    }
    return {before, after, rows, identical};
  }

  function summary(review, verbatim = false) {
    const counts = Object.fromEntries(states.map(s => [s, 0]));
    const {rows} = review;
    let placed = 0, repeated = 0, contextNarrowed = 0;
    for (const row of rows) {
      counts[row.state]++;
      if (row.pick && (!verbatim || row.pick.verbatim)) placed++;
      if (row.matches.length > 1) {
        repeated++;
        if (row.pick && !review.identical) contextNarrowed++;
      }
    }
    return {format:"duet.placement-counts/1", mode:verbatim ? "verbatim" : "fold-whitespace",
      highlights:rows.length, placed, review:rows.length - placed, repeated, contextNarrowed, counts};
  }

  function chooseCandidate(row, index) {
    const candidate = row.matches[index];
    check(row.state === "ambiguous" && Number.isInteger(index) && candidate &&
      candidate.before && candidate.after && candidate.legal, "unresolved");
    return {start:candidate.start, end:candidate.end};
  }

  // Manual choices are new selections made by a reviewer in the revision.
  // They never change the machine result, and no two selections may merge.
  function decisions(review, selected = new Map(), verbatim = false) {
    const marks = [], pending = [];
    for (const id of selected.keys())
      check(Number.isInteger(id) && id >= 0 && id < review.rows.length, "unresolved");
    const rows = review.rows.map((row, i) => numbered(i + 1, () => {
      const manual = selected.has(i);
      const range = manual ? selected.get(i) : row.pick;
      if (!range || (!manual && verbatim && !range.verbatim)) {
        check(!manual, "unresolved");
        pending.push(i);
        return {manual:false, placement:null};
      }
      const placement = mark(review.after, range.start, range.end);
      if (verbatim) check(placement.exact === row.origin.exact, "strict");
      marks.push(placement);
      return {manual, placement};
    }));
    if (marks.length) validated(review.after, marks);
    const counts = summary(review, verbatim);
    if (selected.size) {
      counts.reviewedByHand = selected.size;
      counts.remaining = pending.length;
    }
    return {rows, marks, pending, counts};
  }
  function approved(review, selected = new Map(), verbatim = false) {
    const complete = decisions(review, selected, verbatim);
    check(!complete.pending.length, "unresolved");
    return complete.marks;
  }

  return Object.freeze({Problem, limits, states, check, decode, parseJSON, prepare, mark, selection,
    validateRange, validated, address, annotationPage, importPage, compare, summary, chooseCandidate, decisions, approved});
})();
if (typeof module !== "undefined" && module.exports) module.exports = Anchor;
