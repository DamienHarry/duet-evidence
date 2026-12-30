"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {createHash} = require("node:crypto");
const build = require("./build.cjs");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").replaceAll("\r\n", "\n");

test("offline review is reproducible and pins a single local script and stylesheet", () => {
  const html = read("index.html");
  assert.equal(build(), html);
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(html.includes("default-src 'none'"));
  assert.doesNotMatch(html, /@@[A-Z_]+@@|<script[^>]+src=|<link[^>]+stylesheet/);
  for (const tag of ["script", "style"]) {
    const blocks = [...html.matchAll(new RegExp("<" + tag + ">([\\s\\S]*?)<\\/" + tag + ">", "gi"))];
    assert.equal(blocks.length, 1);
    const content = blocks[0][1];
    const hash = createHash("sha256").update(content).digest("base64");
    assert.ok(html.includes(tag + "-src 'sha256-" + hash + "'"));
    if (tag === "script") {
      assert.doesNotThrow(() => new vm.Script(content));
      for (const file of ["src/anchor.cjs", "src/app.js", "src/gaps.cjs", "src/gaps-ui.js", "LICENSE"]) assert.ok(content.includes(read(file)));
    }
  }
});

test("the plain text in the replay fixture is the same edition used by the browser", () => {
  const packet = JSON.parse(read("examples/bench-packet.json"));
  assert.equal(packet.sources.S1, read("examples/original.txt"));
  assert.doesNotMatch(read("index.html"), /localStorage|indexedDB|sessionStorage|XMLHttpRequest|fetch\(|\binnerHTML\s*=/);
  assert.ok(!read("index.html").includes(packet.sources.S2));
});
