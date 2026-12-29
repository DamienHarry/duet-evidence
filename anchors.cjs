#!/usr/bin/env node
"use strict";
/* Local plain text only. No URI resolution, URL loading or JSON-LD expansion. */
const fs = require("node:fs");
const A = require("./src/anchor.cjs");
const help = [
  "Usage: node anchors.cjs ORIGINAL.txt REVISED.txt HIGHLIGHTS.jsonld",
  "                        [--check | --output NEW.jsonld] [--locations] [--verbatim]",
  "",
  "Default output contains counts only. --locations adds line and code point",
  "positions. --verbatim sends whitespace-only matches to review. --check is",
  "read-only. --output writes a new, complete Web Annotation page with the",
  "new text selections and neighboring context, excluding bodies and source URLs.",
  "",
  "Exit 0 for a report or success, 1 for an unresolved check or blocked export,",
  "2 for invalid or unreadable input or a write failure. Use -- before paths."
].join("\n");

class ArgumentError extends Error {}
class LocalError extends Error {}

function options(args) {
  const paths = [], flags = new Set();
  let positional = false, output = "";
  for (let i = 0; i < args.length; i++) {
    const word = args[i];
    if (!positional && word === "--") {positional = true; continue;}
    if (positional || !word.startsWith("-")) {paths.push(word); continue;}
    if (flags.has(word) || !["--check", "--output", "--locations", "--verbatim"].includes(word)) {
      throw new ArgumentError(help);
    }
    flags.add(word);
    if (word === "--output") {
      output = args[++i];
      if (!output || output.startsWith("-")) throw new ArgumentError(help);
    }
  }
  const check = flags.has("--check");
  if (paths.length !== 3 || !paths.every(Boolean) || (output && check)) throw new ArgumentError(help);
  return {paths, output, check, positions:flags.has("--locations"), verbatim:flags.has("--verbatim")};
}

function read(file, kind = "text") {
  let fd;
  try {
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) throw new LocalError();
    A.check(stat.size <= A.limits[kind], "size");
    const data = Buffer.alloc(stat.size);
    let used = 0;
    while (used < data.length) {
      const n = fs.readSync(fd, data, used, data.length - used, null);
      if (!n) throw new LocalError();
      used += n;
    }
    if (fs.readSync(fd, Buffer.alloc(1), 0, 1, null)) throw new LocalError();
    return A.decode(data, kind);
  } catch (err) {
    if (err instanceof A.Problem) throw err;
    throw new LocalError("Use readable local files that do not change during the check.");
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function location({start, end, line, column}) {
  return {start, end, line, column};
}
function locations(review) {
  return review.rows.map(({origin, at, state, matches, pick, hint}, i) => ({
    number:i + 1, state, original:location({...origin, ...at}),
    proposed:pick ? location(pick) : null,
    possibleEdit:hint ? location(hint) : null,
    candidates:matches.map(m => ({...location(m), prefix:m.before, suffix:m.after, verbatim:m.verbatim}))
  }));
}

async function main(args) {
  if (args.length === 1 && ["-h", "--help"].includes(args[0])) {
    console.log(help);
    return 0;
  }
  const opts = options(args);
  const [first, second, file] = opts.paths;
  const before = A.prepare(read(first));
  const after = A.prepare(read(second));
  const {marks} = await A.importPage(before, read(file, "json"));
  const review = A.compare(before, after, marks);
  const counts = A.summary(review, opts.verbatim);
  if (opts.positions) counts.locations = locations(review);
  if (opts.output && !counts.review) {
    const next = A.approved(review, new Map(), opts.verbatim);
    const output = await A.annotationPage(after, next);
    try {
      fs.writeFileSync(opts.output, JSON.stringify(output, null, 2) + "\n", {flag:"wx", mode:0o600});
    } catch {
      throw new LocalError("Cannot write output. Choose a new path in a writable directory.");
    }
  }
  process.stdout.write(JSON.stringify(counts, null, 2) + "\n");
  return (opts.check || opts.output) && counts.review ? 1 : 0;
}
if (require.main === module) {
  main(process.argv.slice(2)).then(code => {process.exitCode = code;}).catch(error => {
    if (error instanceof A.Problem || error instanceof ArgumentError || error instanceof LocalError) {
      console.error(error.message);
    } else console.error("Cannot complete the review. Check the local files and options.");
    process.exitCode = 2;
  });
}
module.exports = {options, read, locations};
