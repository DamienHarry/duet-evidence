// Serialize only this static app before the first example or user input.
const cleanPage = "<!doctype html>\n" + document.documentElement.outerHTML + "\n";
const $ = id => document.getElementById(id);
const terms = {
  local: ["Works locally", "本机处理"], offline: ["↓ Save app", "↓ 离线版"],
  title: ["Do the quotes still match?", "改版之后，引文还对吗？"],
  intro: ["Check your highlights against a new edition. Find changed values, repeated lines and missing text.", "对照两版原文，找出数值变化、重复段落和缺失的引文。"],
  start: ["Compare your texts", "核对自己的文本"], example: ["Load example", "载入示例"],
  try: ["EXAMPLE", "示例"], optics: ["Optics lab notes", "光学实验记录"], edition: ["Choose a revision", "选择新版本"],
  revised: ["New edition", "新版"], resolved: ["Reconciled", "已核对版"], unchanged: ["No edits", "未修改"],
  reading: ["Reading locally…", "正在本地读取…"],
  your: ["Your two editions", "两版原文"], reset: ["Clear texts", "清空原文"],
  format: ["Paste or open UTF-8 text, up to 2 MB per edition. Markdown is read as plain text.", "粘贴或打开 UTF-8 纯文本，每版最多 2 MB。Markdown 按原始文字读取。"],
  original: ["Original", "原版"], revision: ["Revision", "新版"], open: ["Open text", "打开文本"],
  hintA: ["Paste the original. Select a quoted passage, then add a highlight.", "粘贴原版，选中一段引文，再点「添加标注」。"],
  hintB: ["Paste the revised text here.", "在这里粘贴修改后的版本。"],
  editTip: ["Editing this text clears its highlights. Loading a new annotation file replaces the list.", "修改原版会清空标注。导入新的标注文件会替换列表。"],
  add: ["＋ Add selection", "＋ 添加标注"], openMarks: ["Load annotations", "导入标注"],
  exportOriginal: ["Save original highlights", "保存原版标注"],
  lineEnd: ["Line endings are stored as LF. Check the exact edition, including its final newline.", "换行符统一为 LF。请核对版本，包括文末的换行。"],
  notes: ["Bringing highlights from another tool", "从其他工具导入"],
  importHelp: ["Open the original first. Load up to 120 plain-text highlights from one source in a Web Annotation page, an array or a compatible target list. The JSON file may be up to 4 MB.", "先打开原版，再导入同一来源的纯文本标注。支持 Web Annotation 标注页、数组及兼容的目标列表，最多 120 条，文件最多 4 MB。"],
  originalPrivacy: ["Only quote and position selectors are used. Comments, original IDs and URLs are omitted on export. Keep your original file.", "只使用引文和位置选择器，导出时省略原有评论、标识和网址。请保留原始文件。"],
  review: ["Compare highlights →", "核对标注 →"], needText: ["Add the original first.", "请先粘贴或打开原版。"],
  needMarks: ["Add at least one highlight or load a local annotation file.", "请至少选一段文字添加标注，或导入本地标注文件。"],
  needRevision: ["Add the revision to compare.", "加入新版后即可对比。"],
  ready: ["Ready to compare locally.", "已就绪，可以在本机核对。"],
  remove: ["Remove", "移除"], select: ["Show in original", "在原版中定位"],
  fromKnown: ["Source identifier matches.", "原版标识一致。"],
  fromExternal: ["External identifier. Text selections checked locally. Confirm the edition.", "外部来源，已在本机核对文字范围，请确认版本。"],
  report: ["Comparison", "核对结果"], strict: ["Require verbatim text", "要求逐字一致"],
  edit: ["Edit inputs", "编辑输入"], highlights: ["Highlights", "引文标注"],
  filter: ["Filter highlights", "筛选标注"], all: ["All", "全部"], todo: ["Review", "待核对"], placed: ["Located", "已定位"],
  noItems: ["No highlights in this group.", "这一组没有标注。"],
  nav: ["Focus the list, then press J or K to switch.", "聚焦列表后按 J 或 K 切换标注。"],
  previous: ["Previous highlight", "上一条标注"], next: ["Next highlight", "下一条标注"], choose: ["Choose a highlight", "选择标注"],
  same: ["Same position", "位置不变"], moved: ["Moved", "位置变了"], wrapped: ["Spacing changed", "空白变化"],
  ambiguous: ["Repeated", "重复出现"], changed: ["Text changed", "文字有变"], missing: ["Missing", "未找到"],
  context: ["Check context", "核对上下文"], collision: ["Overlapping result", "位置冲突"], long: ["Too long", "过长"],
  byHand: ["Selected by you", "人工重选"], must: ["Needs review", "需复核"], auto: ["Located", "已定位"],
  sameTitle: ["Still in the same place", "仍在原位置"], movedTitle: ["The passage moved", "引文位置有变化"],
  wrappedTitle: ["Only whitespace changed", "仅空白字符有变化"],
  changedTitle: ["Same context, different text", "上下文相同，原文有变"],
  ambiguousTitle: ["Several passages match", "有多段文字吻合"], missingTitle: ["No matching passage", "未找到匹配的引文"],
  collisionTitle: ["Two highlights point to one place", "多条标注指向同一处"], contextTitle: ["The location is uncertain", "位置无法确定"],
  longTitle: ["Too much intervening space", "空白字符过多"], byHandTitle: ["You chose a new passage", "已手动选择新版段落"],
  sameBody: ["The quote and its context match at the original character position.", "原位置的引文和上下文均吻合。"],
  identicalBody: ["The texts are identical after line ending normalization. The original position still applies.", "统一换行后，两版文字完全相同。保留原来的位置。"],
  movedBody: ["The text and surrounding words match at a new position. The character offsets will be updated.", "新版的文字与上下文都吻合。导出时将更新字符位置。"],
  wrappedBody: ["The words match after folding whitespace. The new highlight keeps the revision’s actual spacing.", "合并连续空白后文字吻合。新版标注会保留实际空白。"],
  strictBody: ["Verbatim mode treats a change in spacing or line breaks as unresolved.", "逐字模式会把空白或换行差异保留为待核对。"],
  changedBody: ["The surrounding text now encloses a different passage. Compare the two readings before choosing a replacement.", "相同的前后文中出现了不同的文字。请核对两次读数，再决定是否重选。"],
  trapBody: ["The old quote still appears elsewhere, with different context. It has not been moved to that passage.", "旧引文在别处仍能找到，但上下文不同。工具已保留原标注，等待核对。"],
  ambiguousBody: ["Review all the surrounding words. The old offset alone cannot identify the right passage.", "请查看每处的上下文。仅凭原来的字符位置无法确定哪一处正确。"],
  missingBody: ["Neither a matching quote nor a unique pair of surrounding phrases was found. Review the revised text by hand.", "未找到匹配引文，也无法用前后文定位到唯一片段。请人工检查新版。"],
  contextBody: ["The words appear in the revision, but their context differs or the original had indistinguishable copies.", "新版有相同的文字，但上下文不同，或原版存在无法区分的重复段落。"],
  collisionBody: ["The original highlights were distinct. Select different passages to avoid merging them.", "原版中这几条标注的位置不同。请选取不同区间，避免合并。"],
  longBody: ["The potential match exceeds 4,096 code points. Select a shorter passage.", "候选文字超过 4,096 个码点，请选取较短段落。"],
  byHandBody: ["This new selection will be saved. The automatic result is preserved in the counts.", "将保存你选定的新段落，统计中仍保留自动核对结果。"],
  old: ["Original", "原版"], now: ["Revision", "新版"], hint: ["Between the same phrases", "相同前后文之间"],
  alternative: ["Other occurrences", "其他出现位置"], matches: ["Occurrences in the revision", "新版中的原句"],
  prior: ["Previous results", "上一组"], more: ["More results", "下一组"],
  chooseThis: ["Use this occurrence", "选用这处"], sameSides: ["Context matches", "上下文吻合"],
  differentSides: ["Context differs", "上下文不同"], beforeDiff: ["Different prefix", "前文不同"], afterDiff: ["Different suffix", "后文不同"],
  noChoice: ["Review needed", "需要复核"],
  manual: ["Select a passage in the revision", "在新版中重新选取"], undo: ["Undo choice", "撤销选择"],
  manualTitle: ["Revised text", "新版原文"],
  manualTip: ["Select the exact passage to highlight in the new text. Check the wording below, then confirm.", "在新版中选中要标注的原文，核对下方所选文字后确认。"],
  chooseRange: ["Select some text above.", "请在上方选择文字。"],
  cancel: ["Cancel", "取消"], confirm: ["Use selected text", "使用所选原文"],
  counts: ["Counts only", "仅导出统计"], savePage: ["Save new highlights", "保存新版标注"],
  hold: ["Review every unresolved highlight before saving a new set.", "处理全部待核对标注后才能保存新版。"],
  allow: ["Ready to save the full set", "可以保存整套新版标注"],
  beforeSave: ["Verify the wording and the intended source before sharing.", "分享前请核对原文和引用意图。"],
  privacy: ["Annotation files contain selected text, nearby context, positions and an identifier derived from the document. Keep your original files.", "标注文件包含引文、附近的上下文、位置和由文档生成的标识。请保留原始文件。"],
  countsPrivacy: ["Counts omit the text, positions and document identifier. Save app contains only the program and sample.", "统计省略文字、位置和文档标识。离线版只包含程序和示例。"],
  help: ["How matching works and how to check from the command line", "定位规则和命令行用法"],
  evidence: ["What counts as a match", "怎样判断匹配"],
  explain: ["The app looks for literal text and checks the prefix and suffix. It folds whitespace for matching while preserving the original selection. Case, punctuation and units matter.", "先查找原句，再核对前后文。查找时可合并连续空白，保存时保留选区原样。大小写、标点和单位都必须吻合。"],
  skip: ["If words change between two matching phrases, the gap is only a hint. Similarity alone cannot change a highlight.", "相同前后文之间的不同内容只作为提示。文字相似不会自动改动标注。"],
  boundary: ["Use plain text from the same source. PDF coordinates and page structure are outside this check. A text match cannot establish that a claim is true.", "使用来自同一来源的纯文本。这里不处理 PDF 坐标或网页结构。匹配文字不能证明观点正确。"],
  cli: ["Offline check", "离线检查"], cliIntro: ["With Node.js 22+, run in the repository root, using your local paths.", "在仓库根目录使用 Node.js 22+ 运行，路径替换为本地文件。"],
  cliExit: ["0 means all located. 1 means at least one needs review. 2 means an input or file error. Add --verbatim to require identical spacing.", "0 表示全部定位，1 表示至少一条需要复核，2 表示输入或文件错误。加 --verbatim 要求空白也完全相同。"],
  python: ["The Python replay CLI can also export unique direct quotes from one source. See the repository for the complete example.", "Python 重放命令也能从单个来源导出位置唯一的直接引文，仓库内有完整示例。"],
  footer: ["Local text comparison. Nothing is uploaded or saved in browser storage.", "仅在本机比对文本，不上传内容，不写入浏览器存储。"],
  github: ["Source and guides ↗", "源码和指南 ↗"],
  discard: ["Clear this review, including any unsaved selections?", "清空当前核对内容及尚未保存的选择？"],
  clearManual: ["This change clears your manual choices. Continue?", "这次修改将清空人工重选结果。继续吗？"],
  failed: ["Could not read this file. Use a local UTF-8 file.", "读取失败，请使用本地 UTF-8 文件。"]
};

let zh = navigator.language.toLowerCase().startsWith("zh");
const t = key => terms[key][+zh];
const local = (en, cn) => zh ? cn : en;
const txt = (id, value) => { $(id).textContent = value; };
const node = (tag, value = "", cls = "") => {
  const el = document.createElement(tag);
  el.textContent = value;
  if (cls) el.className = cls;
  return el;
};
const clip = (s, size = 90) => s.length <= size ? s :
  s.slice(0, /[\uD800-\uDBFF]/.test(s[size - 1]) ? size - 1 : size) + "…";
const nameAt = n => local("Highlight " + n, "标注 " + n);
const lineAt = n => local("line " + n, "第 " + n + " 行");
const countLabel = n => local(n + " highlight" + (n === 1 ? "" : "s"), n + " 条标注");
const packed = data => JSON.stringify(data, null, 2) + "\n";
const join = (...parts) => parts.filter(Boolean).join(" · ");
const errorText = error => error instanceof Anchor.Problem ? error.format(zh) : t(error || "failed");
const visible = id => $(id).hidden = false;

function download(name, content, mime) {
  const url = URL.createObjectURL(new Blob([content], {type:mime + ";charset=utf-8"}));
  const link = node("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function jump(id) {
  $(id).focus({preventScroll:true});
  $(id).scrollIntoView({block:"start"});
}

let source = null, marks = [], imported = "", report = null, outcome = null;
let manual = new Map(), verbatim = false, example = "";
let selected = 0, filter = "all", page = 0, visibleIds = [];
let token = 0, busy = false, failure = null, actionFailure = null;
const compact = matchMedia("(max-width:850px)");
const perPage = 3;

function closeManual() {
  $("manualBox").hidden = true;
  $("manual").setAttribute("aria-expanded", "false");
  $("passage").value = "";
  txt("selection", "");
  $("confirm").disabled = true;
  actionFailure = null;
  $("actionError").hidden = true;
  txt("actionError", "");
}
function clearReport() {
  closeManual();
  report = outcome = null;
  manual = new Map();
  filter = "all";
  page = selected = 0;
  visibleIds = [];
  for (const id of ["old", "now", "flags", "hits", "rows", "totals", "compactPicker", "title",
    "reason", "tag", "oldMeta", "newMeta", "decision", "rule", "index", "otherTitle", "otherSize"]) {
    $(id).replaceChildren();
  }
  $("saveCounts").disabled = $("savePage").disabled = true;
  $("reviewPanel").hidden = true;
}
function invalidate() {
  token++;
  busy = false;
  failure = null;
}
function removeMarks() {
  source = null;
  imported = "";
  marks = [];
  $("markList").replaceChildren();
  txt("markStatus", "");
  $("saveOriginal").disabled = true;
}
function empty() {
  invalidate();
  clearReport();
  removeMarks();
  example = "";
  $("original").value = $("revision").value = "";
  $("strict").checked = verbatim = false;
  $("help").open = false;
}
function canLeave() {
  if (manual.size || (!example && ($("original").value || $("revision").value))) return confirm(t("discard"));
  return true;
}
function reset() {
  if (!canLeave()) return;
  empty();
  paint();
  jump("original");
}
function showProblem(error) {
  busy = false;
  failure = error instanceof Anchor.Problem ? error : "failed";
  paint();
  $("error").scrollIntoView({block:"nearest"});
}
function run(after, focus = false) {
  clearReport();
  try {
    report = Anchor.compare(source, after, marks);
    outcome = Anchor.decisions(report, manual, verbatim);
    const changed = report.rows.findIndex(row => row.state === "changed");
    selected = changed >= 0 ? changed : outcome.pending[0] ?? 0;
    failure = null;
    paint();
    if (focus) jump("panel");
  } catch (err) {
    clearReport();
    showProblem(err);
  }
}
async function demo(key = "revised") {
  if (!canLeave()) return;
  empty();
  example = key;
  const n = token;
  try {
    const first = examples["original.txt"], second = examples[key + ".txt"];
    const doc = Anchor.prepare(first);
    const data = await Anchor.importPage(doc, examples["highlights.jsonld"]);
    if (n !== token) return;
    $("original").value = first;
    $("revision").value = second;
    source = doc;
    marks = data.marks;
    imported = "fromKnown";
    run(Anchor.prepare(second));
  } catch (err) {
    if (token === n) showProblem(err);
  }
}
function edit() {
  if (manual.size && !confirm(t("clearManual"))) return;
  invalidate();
  clearReport();
  example = "";
  paint();
  $("editor").scrollIntoView({block:"start"});
  $("original").focus({preventScroll:true});
}
function renderEditor() {
  const hasOriginal = !!$("original").value.trim();
  const hasRevision = !!$("revision").value.trim();
  $("add").disabled = $("openMarks").disabled = busy || !hasOriginal;
  $("saveOriginal").disabled = busy || !marks.length;
  $("review").disabled = busy || !marks.length || !hasRevision;
  txt("ready", t(!hasOriginal ? "needText" : !marks.length ? "needMarks" : !hasRevision ? "needRevision" : "ready"));
  txt("markStatus", join(countLabel(marks.length), imported && t(imported)));
  const list = document.createDocumentFragment();
  for (const [i, m] of marks.entries()) {
    const row = node("div", "", "markEntry");
    const locate = node("button", (i + 1) + ". " + clip(m.exact), "textBtn");
    locate.title = t("select") + " · " + lineAt(source.at(m.start).line);
    locate.onclick = () => {
      $("original").focus();
      $("original").setSelectionRange(source.unit(m.start), source.unit(m.end));
    };
    const drop = node("button", t("remove"), "textBtn");
    drop.setAttribute("aria-label", t("remove") + " · " + nameAt(i + 1));
    drop.disabled = busy;
    drop.onclick = () => {
      invalidate();
      marks.splice(i, 1);
      if (!marks.length) imported = "";
      paint();
      const buttons = $("markList").querySelectorAll(".markEntry button:last-child");
      (buttons[Math.min(i, marks.length - 1)] || $("add")).focus();
    };
    row.append(locate, drop);
    list.append(row);
  }
  $("markList").replaceChildren(list);
}

function inputChanged(before) {
  invalidate();
  if (before) removeMarks();
  paint();
}
function getOriginal() {
  if (!source) {
    const input = $("original");
    const doc = Anchor.prepare(input.value);
    if (doc.text !== input.value) {
      const a = input.selectionStart, b = input.selectionEnd;
      const shown = input.value;
      input.value = doc.text;
      const delta = shown.length - doc.text.length;
      input.setSelectionRange(Math.max(0, a - delta), Math.max(0, b - delta));
    }
    source = doc;
  }
  return source;
}
function add() {
  invalidate();
  try {
    const doc = getOriginal(), input = $("original");
    const choice = Anchor.selection(doc, input.selectionStart, input.selectionEnd);
    marks = Anchor.validated(doc, [...marks, choice]);
    paint();
    $("markList").scrollTop = $("markList").scrollHeight;
  } catch (err) { showProblem(err); }
}
function compareInputs() {
  invalidate();
  try {
    const next = Anchor.prepare($("revision").value);
    $("revision").value = next.text;
    run(next, true);
  } catch (err) { showProblem(err); }
}

async function read(file, kind) {
  if (!file) return;
  invalidate();
  const id = token;
  busy = true;
  if (kind === "marks" || kind === "original") removeMarks();
  if (kind !== "marks") $(kind).value = "";
  paint();
  try {
    const type = kind === "marks" ? "json" : "text";
    Anchor.check(file.size <= Anchor.limits[type], "size");
    const content = Anchor.decode(await file.arrayBuffer(), type);
    if (token !== id) return;
    if (kind === "marks") {
      const data = await Anchor.importPage(getOriginal(), content);
      if (token !== id) return;
      marks = data.marks;
      imported = data.bound ? "fromKnown" : "fromExternal";
    } else {
      const doc = Anchor.prepare(content);
      $(kind).value = doc.text;
      if (kind === "original") source = doc;
    }
    busy = false;
    paint();
  } catch (err) {
    if (token === id) showProblem(err);
  }
}
for (const kind of ["original", "revision", "marks"]) {
  const input = $(kind + "File");
  $("open" + kind[0].toUpperCase() + kind.slice(1)).onclick = () => input.click();
  input.onchange = () => {
    const file = input.files[0];
    input.value = "";
    read(file, kind);
  };
}
$("original").oninput = () => inputChanged(true);
$("revision").oninput = () => inputChanged(false);
$("add").onclick = add;
$("review").onclick = compareInputs;
$("edit").onclick = edit;
$("reset").onclick = $("new").onclick = reset;
$("example").onclick = () => demo();
for (const el of document.querySelectorAll("[data-example]")) el.onclick = () => demo(el.dataset.example);

function tone(i) {
  if (outcome.rows[i].placement) return "ok";
  return ["ambiguous", "wrapped", "context"].includes(report.rows[i].state) ? "review" : "issue";
}
const stateName = i => t(outcome.rows[i].manual ? "byHand" : report.rows[i].state);
const shown = i => filter === "all" || (filter === "placed") === !!outcome.rows[i].placement;

function renderList() {
  const n = report.rows.length, left = outcome.pending.length;
  const items = [
    [n, local("highlights", "条标注"), ""], [n-left, local("located", "条已定位"), "ok"],
    [left, local("to review", "条待核对"), left ? "attention" : ""]
  ];
  $("totals").replaceChildren();
  for (const [number, label, cl] of items) {
    const part = node("span", "", cl);
    part.append(node("b", String(number)), " " + label);
    $("totals").append(part);
  }
  txt("listSize", n);
  $("strict").checked = verbatim;
  for (const el of document.querySelectorAll("[data-filter]")) {
    const key = el.dataset.filter;
    el.textContent = t(key) + " " + ({all:n, todo:left, placed:n-left})[key];
    el.setAttribute("aria-pressed", String(filter === key));
    el.disabled = (key === "todo" && !left) || (key === "placed" && n === left);
  }
  visibleIds = report.rows.map((_, i) => i).filter(shown);
  if (!visibleIds.includes(selected)) selected = visibleIds[0] ?? 0;
  $("noItems").hidden = !!visibleIds.length;
  const fragment = document.createDocumentFragment();
  $("compactPicker").replaceChildren();
  for (const i of visibleIds) {
    const item = node("button", "", "row");
    item.dataset.index = String(i);
    item.dataset.tone = tone(i);
    item.setAttribute("aria-current", String(i === selected));
    const number = node("span", String(i + 1).padStart(2, "0"), "number");
    const quote = node("span", clip(report.rows[i].origin.exact, 240), "clip");
    quote.dir = "auto";
    const badge = node("span", stateName(i), "rowState");
    if (verbatim && report.rows[i].state === "wrapped" && !outcome.rows[i].manual) badge.textContent += " · " + t("must");
    item.append(number, quote, badge);
    item.onclick = () => selectItem(i, compact.matches ? "panel" : "list");
    fragment.append(item);
    const label = (i + 1) + " / " + n + " · " + stateName(i);
    $("compactPicker").append(new Option(label, String(i)));
  }
  $("rows").replaceChildren(fragment);
  $("compactPicker").value = String(selected);
  const item = $("rows").querySelector('[aria-current="true"]');
  if (item) {
    const rect = item.getBoundingClientRect(), list = $("rows").getBoundingClientRect();
    if (rect.bottom > list.bottom) $("rows").scrollTop += rect.bottom - list.bottom + 4;
    else if (rect.top < list.top) $("rows").scrollTop += rect.top - list.top - 4;
  }
  const idx = visibleIds.indexOf(selected);
  $("previous").disabled = idx <= 0;
  $("next").disabled = idx < 0 || idx >= visibleIds.length - 1;
  txt("index", nameAt(selected + 1) + " / " + n);
}

function selectItem(id, focus = "") {
  if (!report || !visibleIds.includes(id)) return;
  invalidate();
  closeManual();
  selected = id;
  page = 0;
  paint();
  if (focus === "panel") jump("panel");
  if (focus === "list") $("rows").querySelector('[aria-current="true"]').focus({preventScroll:true});
}
function move(step) {
  const i = visibleIds.indexOf(selected);
  if (i >= 0) selectItem(visibleIds[i + step]);
}
for (const el of document.querySelectorAll("[data-filter]")) el.onclick = () => {
  if (el.disabled) return;
  invalidate();
  closeManual();
  page = 0;
  filter = el.dataset.filter;
  paint();
  if (compact.matches) jump("panel");
};
$("compactPicker").onchange = () => selectItem(Number($("compactPicker").value));
$("previous").onclick = () => move(-1);
$("next").onclick = () => move(1);
document.addEventListener("keydown", event => {
  if (!report || !$("reader").contains(event.target) || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
      /^(TEXTAREA|SELECT|INPUT)$/.test(event.target.tagName)) return;
  if (event.key === "j" || event.key === "k") {
    event.preventDefault();
    move(event.key === "j" ? 1 : -1);
    $("rows").querySelector('[aria-current="true"]')?.focus({preventScroll:true});
    if (compact.matches) jump("panel");
  }
});

// Underline the differing middle of two readings. Extend to whole decimal
// digits so a change from 15 to 18 is visible as two complete numbers.
function changedText(el, value, other) {
  if (!other || other === value || !globalThis.Intl?.Segmenter) {
    el.textContent = value;
    return;
  }
  const segment = new Intl.Segmenter(undefined, {granularity:"grapheme"});
  const split = s => Array.from(segment.segment(s), part => part.segment);
  const a = split(value), b = split(other);
  let first = 0, end = a.length, last = b.length;
  while (first < end && a[first] === b[first]) first++;
  while (end > first && last > first && a[end - 1] === b[last - 1]) {end--; last--;}
  const digit = v => v && /\p{Nd}/u.test(v);
  while (first > 0 && digit(a[first - 1]) && (digit(a[first]) || digit(b[first]))) first--;
  while (end < a.length && digit(a[end]) && digit(a[end - 1])) end++;
  if (end <= first) {el.textContent = value; return;}
  el.append(a.slice(0, first).join(""), node("strong", a.slice(first, end).join("")), a.slice(end).join(""));
}
function passage(el, doc, range, other = "", short = false) {
  const {start, end} = range;
  const full = doc.slice(start, end);
  const edge = /\n[ \t]*\n/;
  const prefix = doc.slice(start - 64, start).split(edge).pop();
  const suffix = doc.slice(end, end + 64).split(edge)[0];
  const mark = node("mark");
  if (short && full.length > 260) mark.textContent = clip(full, 260);
  else changedText(mark, full, other);
  el.replaceChildren(prefix, mark, suffix);
}
function description(row, index) {
  if (outcome.rows[index].manual) return t("byHandBody") + " " + join(local("Initially", "自动结果"), t(row.state));
  if (report.identical) return t("identicalBody");
  if (row.state === "wrapped" && verbatim) return t("strictBody");
  if (row.state === "changed" && row.matches.length) return t("trapBody");
  if (row.pick && row.matches.length > 1) {
    return local("The quote appears " + row.matches.length + " times. Only the passage on line " +
      row.pick.line + " matches both sides of the original highlight.",
      "引文出现 " + row.matches.length + " 次。只有第 " + row.pick.line + " 行的前后文都与原标注吻合。");
  }
  return t(row.state + "Body");
}
function drawCandidates(row, main) {
  const items = row.matches.map((m, i) => ({m, i}))
    .filter(({m}) => !main || m.start !== main.start || m.end !== main.end);
  $("other").hidden = !items.length;
  $("hits").replaceChildren();
  if (!items.length) return;
  txt("otherTitle", t(main ? "alternative" : "matches"));
  const start = page * perPage;
  const end = Math.min(items.length, start + perPage);
  txt("otherSize", items.length > perPage ? (start + 1) + "–" + end + " / " + items.length : String(items.length));
  $("pager").hidden = items.length <= perPage;
  $("hitPrev").disabled = !page;
  $("hitNext").disabled = end >= items.length;
  for (const {m, i} of items.slice(start, end)) {
    const el = node("div", "", "candidate");
    const state = m.before && m.after ? "sameSides" : !m.before && !m.after ? "differentSides" :
      !m.before ? "beforeDiff" : "afterDiff";
    const col = local("column " + m.column, "第 " + m.column + " 列");
    const content = node("blockquote");
    passage(content, report.after, m, "", true);
    el.append(node("h4", join(lineAt(m.line), col, t(state))), content);
    if (row.state === "ambiguous" && m.before && m.after && m.legal && (!verbatim || m.verbatim)) {
      const use = node("button", t("chooseThis"));
      use.setAttribute("aria-label", join(t("chooseThis"), lineAt(m.line), col));
      use.onclick = () => choose(Anchor.chooseCandidate(row, i));
      el.append(use);
    }
    $("hits").append(el);
  }
}
function renderDetail() {
  const row = report.rows[selected];
  const {placement, manual:chosen} = outcome.rows[selected];
  const shown = placement || row.hint || row.pick;
  const label = chosen ? "byHand" : row.state;
  $("panel").dataset.tone = tone(selected);
  txt("title", t(label + "Title"));
  txt("tag", t(placement ? chosen ? "byHand" : "auto" : "must"));
  txt("reason", description(row, selected));
  txt("oldMeta", join(t("old"), lineAt(row.at.line)));
  const contrast = !!(shown && (row.hint || chosen));
  passage($("old"), report.before, row.origin, contrast ? report.after.slice(shown.start, shown.end) : "");
  $("newBlock").hidden = !shown;
  $("newBlock").classList.toggle("hint", !!row.hint && !chosen);
  $("now").replaceChildren();
  txt("newMeta", "");
  if (shown) {
    const line = report.after.at(shown.start).line;
    txt("newMeta", join(t("now"), lineAt(line), row.hint && !chosen && t("hint")));
    passage($("now"), report.after, shown, contrast ? row.origin.exact : "");
  }
  const warning = row.state === "changed" && row.matches.length ? t("changedBody") :
    row.state === "wrapped" && row.matches.length > 1 ? t("wrappedBody") : "";
  txt("flags", chosen ? "" : warning);
  drawCandidates(row, shown);
  $("undo").hidden = !chosen;
  $("actionError").hidden = !actionFailure;
  txt("actionError", actionFailure ? errorText(actionFailure) : "");
  if (!$("manualBox").hidden) readSelection();
}

$("hitPrev").onclick = () => {
  if (page) {page--; renderDetail();}
};
$("hitNext").onclick = () => {
  if (!$("hitNext").disabled) {page++; renderDetail();}
};

function readSelection() {
  if (!report || $("manualBox").hidden) return null;
  const input = $("passage");
  $("confirm").disabled = true;
  $("selection").dataset.error = "false";
  if (input.selectionStart === input.selectionEnd) {
    txt("selection", t("chooseRange"));
    return null;
  }
  try {
    const pick = Anchor.selection(report.after, input.selectionStart, input.selectionEnd);
    const choices = new Map(manual);
    choices.set(selected, pick);
    Anchor.decisions(report, choices, verbatim);
    txt("selection", join(lineAt(report.after.at(pick.start).line), pick.exact));
    $("confirm").disabled = false;
    return pick;
  } catch (err) {
    $("selection").dataset.error = "true";
    txt("selection", errorText(err));
    return null;
  }
}
function choose(range) {
  try {
    const next = new Map(manual);
    if (range) next.set(selected, range);
    else next.delete(selected);
    const result = Anchor.decisions(report, next, verbatim);
    invalidate();
    manual = next;
    outcome = result;
    filter = "all";
    page = 0;
    closeManual();
    paint();
    jump("panel");
  } catch (err) {
    actionFailure = err;
    renderDetail();
  }
}
$("manual").onclick = () => {
  if (!$("manualBox").hidden) {
    closeManual();
    return;
  }
  visible("manualBox");
  $("manual").setAttribute("aria-expanded", "true");
  $("passage").value = report.after.text;
  $("passage").setSelectionRange(0, 0);
  readSelection();
  jump("passage");
  $("manualBox").scrollIntoView({block:"nearest"});
};
for (const event of ["keyup", "mouseup", "select", "touchend", "selectionchange"]) {
  $("passage").addEventListener(event, readSelection);
}
$("confirm").onclick = () => {
  const selection = readSelection();
  if (selection) choose(selection);
};
$("cancel").onclick = () => {
  closeManual();
  $("manual").focus();
};
$("undo").onclick = () => choose(null);
$("strict").onchange = () => {
  if (manual.size && !confirm(t("clearManual"))) {
    $("strict").checked = verbatim;
    return;
  }
  invalidate();
  closeManual();
  manual.clear();
  verbatim = $("strict").checked;
  outcome = Anchor.decisions(report, manual, verbatim);
  filter = "all";
  page = 0;
  paint();
};

function renderExport() {
  const left = outcome.pending.length;
  const count = manual.size;
  txt("decision", left ? local(left + (left === 1 ? " highlight needs" : " highlights need") + " review",
    "还有 " + left + " 条标注需要核对") : t("allow"));
  const byHand = count ? local(count + " selected by hand.", count + " 条由你重选。") + " " : "";
  txt("rule", byHand + t(left ? "hold" : "beforeSave"));
  $("savePage").disabled = !!left;
  $("saveCounts").disabled = false;
}
async function exportSet(revised) {
  const id = token;
  try {
    const doc = revised ? report.after : source;
    const anchors = revised ? Anchor.approved(report, manual, verbatim) : marks;
    const data = await Anchor.annotationPage(doc, anchors);
    if (id === token) download(revised ? "highlights.moved.jsonld" : "highlights.jsonld",
      packed(data), "application/ld+json");
  } catch (err) {
    if (id === token) showProblem(err);
  }
}
$("saveOriginal").onclick = () => exportSet(false);
$("savePage").onclick = () => exportSet(true);
$("saveCounts").onclick = () => {
  if (outcome) download("counts.json", packed(outcome.counts), "application/json");
};
$("offline").onclick = () => download("duet-evidence.html", cleanPage, "text/html");

function arrange() {
  const initial = $(compact.matches ? "panel" : "listPanel");
  if ($("reader").firstElementChild !== initial) $("reader").prepend(initial);
}
function paint() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = "Duet Evidence · " + local("Quote review", "引文核对");
  for (const el of document.querySelectorAll("[data-l]")) el.textContent = t(el.dataset.l);
  for (const el of document.querySelectorAll("[data-aria]")) {
    el.setAttribute("aria-label", t(el.dataset.aria));
    if (el.tagName === "BUTTON") el.title = t(el.dataset.aria);
  }
  for (const el of document.querySelectorAll("[data-hint]")) el.placeholder = t(el.dataset.hint);
  for (const btn of document.querySelectorAll("[data-example]"))
    btn.setAttribute("aria-pressed", String(example === btn.dataset.example));
  txt("lang", zh ? "English" : "中文");
  $("lang").lang = zh ? "en" : "zh-CN";
  $("sample").hidden = !example;
  $("error").hidden = !failure;
  txt("error", failure ? errorText(failure) : "");
  $("editor").hidden = !!report;
  $("reviewPanel").hidden = !report;
  $("loading").hidden = !busy;
  if (!report) return renderEditor();
  renderList();
  renderDetail();
  renderExport();
}
$("lang").onclick = () => {
  zh = !zh;
  paint();
  gapPanel.translate();
};
compact.addEventListener("change", arrange);
const gapPanel = setupGaps();
arrange();
gapPanel.start();
paint();
demo();
