"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const A = require("./src/anchor.cjs");

const file = name => path.join(__dirname, "examples", name);
const load = name => fs.readFileSync(file(name), "utf8");
const original = A.prepare(load("original.txt"));
const revised = A.prepare(load("revised.txt"));
const resolved = A.prepare(load("resolved.txt"));
const page = load("highlights.jsonld");
const highlights = async () => (await A.importPage(original, page)).marks;
const is = code => error => error instanceof A.Problem && error.code === code;
const select = (doc, value, from = 0) => {
  const unit = doc.text.indexOf(value, from);
  assert.notEqual(unit, -1);
  return A.selection(doc, unit, unit + value.length);
};
function compare(a, b, quote) {
  const doc = A.prepare(a);
  return A.compare(doc, A.prepare(b), [select(doc, quote)]).rows[0];
}
function annotation(selector, source = "https://example.invalid/note") {
  return {type:"Annotation", target:{source, selector}};
}
const quoted = (exact, prefix = "", suffix = "") => ({type:"TextQuoteSelector", exact, prefix, suffix});
const pos = (start, end) => ({type:"TextPositionSelector", start, end});

test("the saved highlights use code point ranges, reproducible IDs, quote and position selectors", async () => {
  const {marks, bound} = await A.importPage(original, page);
  assert.equal(bound, true);
  assert.equal(marks.length, 6);
  const model = await A.annotationPage(original, marks);
  assert.deepEqual(model, JSON.parse(page));
  const source = "ni:///sha-256;" + createHash("sha256").update(original.text).digest("base64url");
  assert.ok(model.id.startsWith(source + "#highlights-"));
  assert.equal(new Set(model.items.map(r => r.id)).size, 6);
  for (const row of model.items) {
    const [q, p] = row.target.selector;
    assert.equal(row.target.source, source);
    assert.equal(q.type, "TextQuoteSelector");
    assert.equal(p.type, "TextPositionSelector");
    assert.equal(original.slice(p.start, p.end), q.exact);
    assert.ok(!("body" in row));
  }
});

test("one example covers six distinct outcomes and only three placements", async () => {
  const review = A.compare(original, revised, await highlights());
  assert.deepEqual(review.rows.map(x => x.state), ["same", "moved", "changed", "wrapped", "ambiguous", "missing"]);
  assert.deepEqual(A.summary(review), {
    format:"duet.placement-counts/1", mode:"fold-whitespace", highlights:6, placed:3, review:3,
    repeated:2, contextNarrowed:1,
    counts:{same:1, moved:1, wrapped:1, ambiguous:1, changed:1, context:0, missing:1, collision:0, long:0}
  });
  assert.throws(() => A.approved(review), is("unresolved"));
});

test("context can identify the second match while the wrong lens appears first", async () => {
  const row = A.compare(original, revised, await highlights()).rows[1];
  assert.deepEqual(row.matches.map(c => [c.line, c.before, c.after]), [[4, false, false], [6, true, true]]);
  assert.equal(row.pick.line, 6);
});

test("a surviving literal quote in the wrong trial cannot mask an edited number", async () => {
  const review = A.compare(original, revised, await highlights());
  const row = review.rows[2];
  assert.equal(row.matches.length, 1);
  assert.equal(row.matches[0].line, 15);
  assert.equal(row.pick, null);
  assert.equal(row.hint.line, 8);
  assert.equal(revised.slice(row.hint.start, row.hint.end), "Exposure was 18 ms.");
  assert.equal(row.origin.exact, "Exposure was 15 ms.");
  assert.throws(() => A.chooseCandidate(row, 0), is("unresolved"));
});

test("two identical paragraphs stay ambiguous, even at a familiar offset", () => {
  const text = "Field note. Inspect the baseline. Repeat tomorrow.";
  const old = A.prepare(text), fresh = A.prepare(text + "\n\n" + text);
  const report = A.compare(old, fresh, [select(old, "Inspect the baseline.")]);
  const row = report.rows[0];
  assert.equal(row.matches[0].start, row.origin.start);
  assert.equal(row.state, "ambiguous");
  assert.equal(row.pick, null);
  assert.throws(() => A.approved(report), is("unresolved"));
  const [confirmed] = A.approved(report, new Map([[0, A.chooseCandidate(row, 1)]]));
  assert.equal(confirmed.start, row.matches[1].start);
  assert.throws(() => A.chooseCandidate(row, 2), is("unresolved"));
  assert.throws(() => A.chooseCandidate(row, "0"), is("unresolved"));
});

test("a removed twin must not silently retarget the surviving passage", () => {
  const note = "Field note. Inspect the baseline. Repeat tomorrow.";
  const first = A.prepare(note + "\n\n" + note + "\n\nNew.");
  const second = A.prepare(note + "\n\nNew.");
  const selected = select(first, "Inspect the baseline.", note.length);
  const row = A.compare(first, second, [selected]).rows[0];
  assert.equal(row.state, "context");
  assert.equal(row.pick, null);
  const unchanged = A.compare(first, first, [selected]).rows[0];
  assert.equal(unchanged.state, "same");
  assert.equal(unchanged.pick.start, selected.start);
});

test("an isolated quote cannot match the interior of another number or word", () => {
  for (const [a, b] of [["15", "115"], ["15", "150"], ["rain", "train"], ["新", "更新"], ["e", "e\u0301"]]) {
    const row = compare(a, b, a);
    assert.equal(row.state, "context");
    assert.equal(row.pick, null);
  }
});

test("collision blocks two different annotations mapping to the same new place", () => {
  const a = A.prepare("Left old. Mark A.\n\nB. Mark Right new.");
  const b = A.prepare("Left old. Mark Right new.");
  const m1 = {...select(a, "Mark"), suffix:" "};
  const m2 = {...select(a, "Mark", 18), prefix:" "};
  const review = A.compare(a, b, [m1, m2]);
  assert.deepEqual(review.rows.map(row => row.state), ["collision", "collision"]);
  assert.equal(A.summary(review).placed, 0);
  assert.throws(() => A.approved(review), is("unresolved"));
});

test("only whitespace is folded, never punctuation, case, units, or decimal points", () => {
  const row = compare("光 😀 20\u2003ms", "光\t😀\n20   ms", "光 😀 20\u2003ms");
  assert.equal(row.state, "wrapped");
  assert.equal(row.pick.end, Array.from("光\t😀\n20   ms").length);
  for (const revised of ["20 mS", "2.0 ms", "20ms", "2O ms", "20 μs", "２０ ms"]) {
    assert.equal(compare("20 ms", revised, "20 ms").state, "missing");
  }
  assert.equal(compare("é", "e\u0301", "é").state, "missing");
});

test("a verified new page can be checked without relying on old offsets", async () => {
  const report = A.compare(original, resolved, await highlights());
  assert.equal(A.summary(report).placed, 6);
  assert.equal(A.summary(report, true).placed, 5);
  assert.throws(() => A.approved(report, new Map(), true), is("unresolved"));
  const next = A.approved(report);
  const saved = await A.annotationPage(resolved, next);
  const reload = await A.importPage(resolved, saved);
  assert.deepEqual(reload.marks, next);
  assert.equal(A.summary(A.compare(resolved, resolved, next)).counts.same, 6);
  assert.equal(next[3].exact, "The scale reads\n20 micrometres.");
  await assert.rejects(A.importPage(A.prepare(resolved.text + "\n"), saved), is("source"));
});

test("no change hint from a single flank, two plausible gaps or a paragraph crossing", () => {
  const text = "Trial. 15 ms. Stable.";
  assert.equal(compare(text, "Trial. 18 ms.", "15 ms.").hint, null);
  assert.equal(compare(text, "Trial. 18 ms. Stable.\n\nTrial. 17 ms. Stable.", "15 ms.").hint, null);
  assert.equal(compare(text, "Trial. 18 ms.\n\nOther. Stable.", "15 ms.").hint, null);
  assert.equal(compare(text, "Trial. 18 ms. Stable.", "15 ms.").state, "changed");
});

test("DOM selections and line numbers use Unicode code points after LF normalization", () => {
  const doc = A.prepare("\ufeffA💡\r\n🎼测量\t结果\rB");
  assert.equal(doc.text, "A💡\n🎼测量\t结果\nB");
  assert.equal(doc.size, 11);
  const q = select(doc, "测量\t结果");
  assert.equal(q.start, 4);
  assert.equal(q.end, 9);
  assert.deepEqual(doc.at(q.start), {line:2, column:2});
  assert.deepEqual(doc.at(doc.size), {line:3, column:2});
  assert.throws(() => doc.point(2), is("range"));
  assert.throws(() => A.selection(doc, 0, 2), is("range"));
  assert.throws(() => A.selection(doc, 0, 0), is("short"));
  assert.equal(select(doc, "\t结果\n").exact, "结果");
});

test("position-only, quote-only, single items, lists and Hypothesis-style targets", async () => {
  const doc = A.prepare("💡 First data. Last data.");
  const q = quoted("data", "Last ", ".");
  const p = pos(19, 23);
  for (const input of [
    annotation(q), annotation(p), annotation([p, q]), [annotation([q, p])],
    {type:"AnnotationPage", items:[annotation([p, q])]},
    {rows:[{id:"ignored", text:"PRIVATE", target:[annotation([{type:"RangeSelector"}, q]).target]}]},
  ]) {
    const loaded = await A.importPage(doc, JSON.stringify(input));
    assert.equal(loaded.bound, false);
    assert.equal(loaded.marks[0].start, 19);
    const exported = JSON.stringify(await A.annotationPage(doc, loaded.marks));
    assert.doesNotMatch(exported, /PRIVATE|example\.invalid|ignored|RangeSelector/);
  }
  await assert.rejects(A.importPage(doc, annotation(quoted("data"))), is("ambiguous"));
  await assert.rejects(A.importPage(doc, annotation([q, pos(8, 12)])), is("context"));
});

test("invalid coordinates, damaged sources or conflicting selector combinations cannot migrate", async () => {
  const doc = A.prepare("First data. Last data.");
  for (const [model, code] of [
    [{}, "shape"], [{type:"AnnotationPage"}, "shape"],
    [annotation(quoted("absent")), "context"],
    [annotation([pos(0,5), quoted("wrong")]), "context"],
    [annotation([pos(0,5), quoted("First", "", " other")]), "context"],
    [annotation([pos(0,5), pos(0,5)]), "selector"],
    [annotation([quoted("First"), quoted("Last")]), "selector"],
    [annotation({type:"FragmentSelector"}), "selector"],
    [annotation({...pos(0, 5), refinedBy:quoted("First")}), "selector"],
    [annotation(pos(0, 5), "ni:///sha-256;test"), "source"],
    [[annotation(pos(0, 5)), annotation(pos(12,16), "other")], "source"],
    [[annotation(pos(0, 5)), annotation(quoted("First"))], "duplicate"],
    [annotation(quoted("data", "x".repeat(513))), "selector"],
    [annotation(pos(0,6)), "range"], [annotation(pos(6,6)), "range"],
    [annotation(pos(-1,2)), "range"], [annotation(pos(1.1,4)), "range"],
    [annotation(pos("0",5)), "range"], [annotation(pos(0,500)), "range"],
    [annotation(pos(1,true)), "range"],
    [{target:[annotation(quoted("First")).target,annotation(quoted("Last")).target]}, "shape"],
    [{rows:[]}, "amount"], [Array(121).fill(annotation(pos(1,2))), "amount"]
  ]) await assert.rejects(A.importPage(doc, model), is(code));
});

test("strict JSON rejects escaped duplicate names, excessive nesting and malformed UTF-8", () => {
  for (const raw of ['{"a":1,"\\u0061":2}', '[{"x":{"z":0,"z":9}}]', "null null",
    "[".repeat(65) + "]".repeat(65), '{"invalid":NaN}', '"partial']) {
    assert.throws(() => A.parseJSON(raw), is("json"));
  }
  const value = '{"__proto__":{"exact":"{ \\"name\\": words. }"},"constructor":{"exact":"\\u0433"}}';
  assert.deepEqual(A.parseJSON("\uFEFF" + value), JSON.parse(value));
  assert.throws(() => A.decode(Uint8Array.of(0xFF)), is("input"));
  assert.throws(() => A.decode(Uint8Array.of(0xFF), "json"), is("json"));
  for (const value of ["\uFEFF\uFEFFx", "a\u0000b", "\uD800", "\uDCFF", "\r\n\t"])
    assert.throws(() => A.prepare(value), is("input"));
});

test("bounded work and validated mark limits never return a partial result", () => {
  assert.throws(() => A.prepare("🙂".repeat(500001)), is("size"));
  assert.throws(() => A.parseJSON(" ".repeat(4_000_001)), is("size"));
  const wide = A.prepare("x".repeat(4100));
  assert.throws(() => A.mark(wide, 0, 4097), is("range"));
  const repeated = A.prepare("a".repeat(20001));
  assert.throws(() => A.compare(A.prepare("a"), repeated, [A.mark(A.prepare("a"), 0, 1)]), is("work"));
  const duplicate = A.mark(wide, 0, 1);
  assert.throws(() => A.compare(wide, wide, [duplicate, duplicate]), is("duplicate"));
  assert.throws(() => A.validated(wide, Array.from({length:50}, (_, i) => A.mark(wide, i, i + 4000))), is("amount"));
  assert.throws(() => A.validated(wide, []), is("amount"));
});

test("excessive inserted whitespace can never create an unreadable range", () => {
  const row = compare("Hello Earth", "Hello" + " ".repeat(4096) + "Earth", "Hello Earth");
  assert.equal(row.state, "long");
  assert.equal(row.pick, null);
});

test("hand selections can complete a review without rewriting its machine counts", async () => {
  const review = A.compare(original, revised, await highlights());
  const changes = new Map();
  changes.set(2, select(revised, "Exposure was 18 ms."));
  changes.set(4, A.chooseCandidate(review.rows[4], 1));
  const partial = A.decisions(review, changes);
  assert.deepEqual(partial.pending, [5]);
  assert.equal(partial.counts.review, 3);
  assert.equal(partial.counts.remaining, 1);
  assert.equal(partial.counts.reviewedByHand, 2);
  assert.throws(() => A.approved(review, changes), is("unresolved"));
  assert.throws(() => A.approved(review, changes, true), is("strict"));
  changes.set(5, select(revised, "The frame was saved."));
  const final = A.approved(review, changes);
  assert.equal(final.length, 6);
  assert.equal(final[2].exact, "Exposure was 18 ms.");
  assert.equal(final[4].start, review.rows[4].matches[1].start);
  const saved = await A.annotationPage(revised, final);
  assert.deepEqual((await A.importPage(revised, saved)).marks, final);
  assert.equal(A.summary(review).review, 3);
  changes.set(5, changes.get(2));
  assert.throws(() => A.approved(review, changes), is("duplicate"));
  changes.set(99, changes.get(2));
  assert.throws(() => A.decisions(review, changes), is("unresolved"));
});

test("300 deterministic Unicode selections round trip through UTF-16 offsets, export and reload", async () => {
  let r = 82911;
  const pick = list => list[(r = (Math.imul(r, 1664525) + 1013904223) >>> 0) % list.length];
  const tokens = ["光", "🌐", "A", "µ", "æ", "👩🏽‍💻", "e\u0301", "🏔️", "📊", "עברית", "हिन्दी", "𝄞"];
  for (let i = 0; i < 300; i++) {
    const prefix = pick(tokens) + "\n\nNote " + i + " " + pick(tokens) + ". ";
    const exact = pick(tokens) + pick([" ", "\t", "   ", "\n", "\u3000"]) + pick(tokens);
    const text = prefix + exact + " remains.";
    const doc = A.prepare(text);
    const choice = A.selection(doc, prefix.length, prefix.length + exact.length);
    assert.equal(choice.exact, exact);
    assert.equal(choice.start, [...prefix].length);
    assert.equal(choice.end, [...(prefix + exact)].length);
    const marks = (await A.importPage(doc, JSON.stringify(await A.annotationPage(doc, [choice])))).marks;
    assert.deepEqual(marks, [choice]);
    const next = A.prepare("Revision.\n\n" + text);
    const moved = A.compare(doc, next, marks).rows[0];
    assert.equal(moved.state, "moved");
    assert.equal(next.slice(moved.pick.start, moved.pick.end), exact);
    assert.equal(moved.pick.line, doc.at(choice.start).line + 2);
  }
});

function folder(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "duet-fixture-"));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  return dir;
}
function cli(status, ...args) {
  const run = spawnSync(process.execPath, [path.join(__dirname, "anchors.cjs"), ...args],
    {encoding:"utf8", timeout:10000, env:{...process.env, NODE_OPTIONS:""}});
  assert.ifError(run.error);
  assert.equal(run.status, status, run.stderr);
  assert.doesNotMatch(run.stdout + run.stderr, /PRIVATE|Lens A|Exposure was|Inspect the baseline|ni:\/\/\//);
  if (status !== 2) assert.equal(run.stderr, "");
  else assert.equal(run.stdout, "");
  return run.stdout;
}
const args = (revision = "revised") => [file("original.txt"), file(revision + ".txt"), file("highlights.jsonld")];

test("CLI counts match the library and keep excerpts, positions, document identity and paths private", async () => {
  const report = A.compare(original, revised, await highlights());
  const raw = cli(0, ...args());
  assert.deepEqual(JSON.parse(raw), A.summary(report));
  assert.equal(cli(1, ...args(), "--check"), raw);
  assert.doesNotMatch(raw, /column|source|digest|start|line|[0-9a-zA-Z]{25}/);
  const detailed = JSON.parse(cli(1, ...args(), "--locations", "--check"));
  assert.equal(detailed.locations[2].possibleEdit.line, 8);
  assert.equal(detailed.locations[2].candidates[0].line, 15);
  assert.equal(detailed.locations[2].proposed, null);
  assert.equal(detailed.locations[1].proposed.line, 6);
});

test("CLI export is all-or-nothing for a review and never overwrites an existing path", async t => {
  const dir = folder(t);
  const out = path.join(dir, "PRIVATE next.jsonld");
  cli(1, ...args(), "--output", out);
  assert.equal(fs.existsSync(out), false);
  cli(1, ...args("resolved"), "--verbatim", "--output", out);
  assert.equal(fs.existsSync(out), false);
  const approved = JSON.parse(cli(0, ...args("resolved"), "--output", out));
  assert.equal(approved.review, 0);
  const exact = fs.readFileSync(out, "utf8");
  const next = A.approved(A.compare(original, resolved, await highlights()));
  assert.deepEqual(JSON.parse(exact), await A.annotationPage(resolved, next));
  assert.equal(JSON.parse(cli(0, file("resolved.txt"), file("resolved.txt"), out, "--check")).counts.same, 6);
  cli(2, ...args("resolved"), "--output", out);
  assert.equal(fs.readFileSync(out, "utf8"), exact);
});

test("CLI malformed inputs, duplicate flags and wrong sources fail without printing names", t => {
  const dir = folder(t);
  const bad = path.join(dir, "PRIVATE.json");
  fs.writeFileSync(bad, '{"PRIVATE":"SECRET"');
  for (const extra of [["--check", "--output", bad], ["--check","--check"], ["--unknown"],
    ["--output"], ["--output", "--locations"]]) cli(2, ...args(), ...extra);
  cli(2, file("original.txt"), file("resolved.txt"), bad);
  cli(2, file("revised.txt"), file("resolved.txt"), file("highlights.jsonld"));
  cli(2, dir, file("resolved.txt"), file("highlights.jsonld"));
  cli(2, path.join(dir,"MISSING-PRIVATE"), file("resolved.txt"), file("highlights.jsonld"));
  assert.match(cli(0, "--help"), /--verbatim/);
});
