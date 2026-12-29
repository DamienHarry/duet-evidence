"""Private offline review, edition changes and Web Annotation round trips."""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = Path(__file__).resolve().parent
URL = "https://duet.test/"
APP = (BASE / "index.html").read_bytes()


def example(name):
    return (BASE / "examples" / name).read_bytes()


def cli(second="revised", code=1, *extra):
    args = [
        "node",
        "anchors.cjs",
        "examples/original.txt",
        "examples/" + second + ".txt",
        "examples/highlights.jsonld",
        *extra,
    ]
    result = subprocess.run(args, cwd=BASE, capture_output=True, timeout=10)
    assert result.returncode == code and not result.stderr
    return json.loads(result.stdout)


def handoff(directory):
    target = directory / "handoff"
    args = [
        sys.executable,
        "-B",
        "duet.py",
        "examples/bench-packet.json",
        "--replay",
        "examples/bench-replay.json",
        "--export-highlights",
        "S1",
        str(target),
    ]
    command = subprocess.run(args, cwd=BASE, capture_output=True, timeout=10)
    assert command.returncode == 0 and not command.stderr and json.loads(command.stdout)["exported"] == 5
    return (target / "original.txt").read_bytes(), (target / "highlights.jsonld").read_bytes()


def check(browser, engine, lang, exports):
    ctx = browser.new_context(
        locale=lang,
        accept_downloads=True,
        offline=engine == "chromium",
        viewport={"width": 1280, "height": 970},
    )
    pages = {URL: APP}
    errors = []

    def serve(route):
        if route.request.url in pages:
            return route.fulfill(body=pages[route.request.url], content_type="text/html;charset=utf-8")
        errors.append(route.request.url)
        return route.abort()

    ctx.route("**/*", serve)
    p = ctx.new_page()
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text[:125]) if m.type == "error" else None)
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(9000)
    get = p.locator

    def click(selector):
        get(selector).click()

    def select(selector, phrase):
        get(selector).evaluate(
            """(el, text) => {
          const i=el.value.indexOf(text);
          if(i<0) throw Error("The requested fixture passage was absent");
          el.focus();
          el.setSelectionRange(i, i+text.length);
          el.dispatchEvent(new Event("select"));
        }""",
            phrase,
        )

    def upload(selector, body, name="LOCAL_PRIVATE.txt"):
        if isinstance(body, str):
            body = body.encode()
        mime = "text/plain" if name.endswith("txt") else "application/ld+json"
        get(selector).set_input_files({"name": name, "mimeType": mime, "buffer": body})

    def save(selector, name):
        with p.expect_download() as done:
            click(selector)
        data = done.value
        assert data.suggested_filename == name
        return data.path().read_bytes()

    def counts():
        return json.loads(save("#saveCounts", "counts.json"))

    def wait_view(n, state):
        expect(get("#rows button")).to_have_count(n)
        expect(get("#panel")).to_have_attribute("data-tone", state)

    def choose(index):
        click('#rows [data-index="' + str(index) + '"]')

    p.goto(URL)
    wait_view(6, "issue")
    assert get("html").get_attribute("lang") == ("zh-CN" if lang == "zh" else "en")
    assert get("#old mark strong").inner_text() == "15"
    assert get("#now mark strong").inner_text() == "18"
    assert "Control run." in get("#hits").inner_text() and get("#hits button").count() == 0
    expect(get("#savePage")).to_be_disabled()
    if os.getenv("CAPTURE_DOCS") == "1" and engine == "chromium":
        (BASE / "docs").mkdir(exist_ok=True)
        p.screenshot(path=BASE / "docs" / ("anchor-" + lang + ".png"), full_page=True)
    assert counts() == exports["review"]
    click("#lang")
    wait_view(6, "issue")
    click("#lang")
    click("#todo")
    wait_view(3, "issue")
    click("#next")
    expect(get("#hits button")).to_have_count(2)
    assert "10" in get("#hits .candidate h4").first.inner_text()
    get("#hits button").last.click()
    wait_view(6, "ok")
    assert "17" in get("#newMeta").inner_text()
    report = counts()
    assert report["reviewedByHand"] == 1 and report["remaining"] == 2
    click("#undo")
    wait_view(6, "review")
    assert counts() == exports["review"]
    choose(1)
    wait_view(6, "ok")
    assert "Lens B." in get("#now").inner_text() and "Lens C." in get("#hits").inner_text()
    p.keyboard.press("j")
    expect(get("#now mark strong")).to_have_text("18")
    p.keyboard.press("k")
    expect(get("#now")).to_contain_text("Lens B.")
    choose(2)
    click("#manual")
    expect(get("#confirm")).to_be_disabled()
    select("#passage", "Exposure was 18 ms.")
    expect(get("#confirm")).to_be_enabled()
    click("#confirm")
    wait_view(6, "ok")
    assert get("#now mark").text_content() == "Exposure was 18 ms."
    click("#undo")
    click("#strict")
    assert counts() == exports["strict"]
    click("#manual")
    select("#passage", "Exposure was 18 ms.")
    expect(get("#confirm")).to_be_disabled()
    click("#cancel")
    click("#strict")
    click("#demoResolved")
    wait_view(6, "ok")
    expect(get("#savePage")).to_be_enabled()
    assert counts() == exports["good"]
    assert save("#savePage", "highlights.moved.jsonld") == exports["page"]
    click("#strict")
    assert counts()["review"] == 1
    expect(get("#savePage")).to_be_disabled()
    click("#demoSame")
    wait_view(6, "ok")
    assert counts()["counts"]["same"] == 6
    assert save("#savePage", "highlights.moved.jsonld") == example("highlights.jsonld")
    click("#demoRevised")
    wait_view(6, "issue")
    click("#edit")
    expect(get("#markList .markEntry")).to_have_count(6)
    assert save("#saveOriginal", "highlights.jsonld") == example("highlights.jsonld")
    click("#review")
    assert counts() == exports["review"]

    # Load the two exact files created by the existing Python replay.
    click("#new")
    expect(get("#original")).to_have_value("")
    expect(get("#review")).to_be_disabled()
    upload("#originalFile", exports["excerpt"])
    expect(get("#openMarks")).to_be_enabled()
    upload("#marksFile", exports["python"], "LOCAL_PRIVATE.jsonld")
    expect(get("#markList .markEntry")).to_have_count(5)
    upload("#revisionFile", example("resolved.txt"))
    expect(get("#review")).to_be_enabled()
    click("#review")
    wait_view(5, "ok")
    assert counts()["placed"] == 5
    click("#edit")
    upload("#marksFile", '{"items":[]}', "bad.json")
    expect(get("#error")).to_be_visible()
    expect(get("#markList .markEntry")).to_have_count(0)
    expect(get("#saveOriginal")).to_be_disabled()
    expect(get("#review")).to_be_disabled()
    upload("#originalFile", b"\x00\x80")
    expect(get("#error")).to_be_visible()
    expect(get("#original")).to_have_value("")
    click("#reset")
    private = (
        "PRIVATE_HEADER\n\nNote 🎉. Mars 7. Sky is clear.\n\nPRIVATE_FOOTER <img src=/should-never-load>"
    )
    new = private.replace("Mars 7", "Mars 9")
    get("#original").fill(private)
    select("#original", " Mars 7. ")
    click("#add")
    expect(get("#markList .markEntry")).to_have_count(1)
    assert "Mars 7." in get("#markList").inner_text()
    click("#add")
    expect(get("#error")).to_be_visible()
    expect(get("#markList .markEntry")).to_have_count(1)
    saved = save("#saveOriginal", "highlights.jsonld")
    assert b"PRIVATE_" not in saved
    q, pos = json.loads(saved)["items"][0]["target"]["selector"]
    assert q["exact"] == "Mars 7." and pos["start"] == private.index("Mars 7.")
    assert pos["end"] == pos["start"] + 7
    assert q["prefix"] == "Note 🎉. "
    get("#revision").fill(new)
    click("#review")
    wait_view(1, "issue")
    click("#manual")
    select("#passage", "Mars 9.")
    click("#confirm")
    wait_view(1, "ok")
    done = counts()
    assert done["remaining"] == 0 and done["reviewedByHand"] == 1 and done["review"] == 1
    assert "PRIVATE_" not in json.dumps(done) and "Mars" not in json.dumps(done)
    new_page = save("#savePage", "highlights.moved.jsonld")
    assert b"PRIVATE_" not in new_page and b"Mars 9." in new_page
    assert get("img").count() == 0 and not p.evaluate("localStorage.length || sessionStorage.length")
    clean = save("#offline", "duet-evidence.html")
    assert b"PRIVATE_" not in clean and b"Mars 9." not in clean
    click("#edit")
    get("#original").fill(new)
    expect(get("#markList .markEntry")).to_have_count(0)
    expect(get("#review")).to_be_disabled()
    upload("#marksFile", saved, "wrong.jsonld")
    expect(get("#error")).to_be_visible()
    expect(get("#review")).to_be_disabled()
    upload("#marksFile", new_page, "right.jsonld")
    expect(get("#review")).to_be_enabled()
    click("#review")
    wait_view(1, "ok")
    assert counts()["counts"]["same"] == 1
    click("#new")
    assert "PRIVATE_" not in get("body").text_content()
    assert not get("#revision").input_value() and not get("#passage").input_value()

    # A newer file selection must win even when the earlier read finishes later.
    p.evaluate("""() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        if (this.name === "old.txt") return new Promise(resolve => {
          window.resumeRead = () => read.call(this).then(resolve);
        });
        return read.call(this);
      };
    }""")
    upload("#originalFile", "PRIVATE_LATE", "old.txt")
    p.wait_for_function("!!window.resumeRead")
    upload("#originalFile", "New document", "new.txt")
    expect(get("#original")).to_have_value("New document")
    p.evaluate("() => window.resumeRead()")
    assert get("#original").input_value() == "New document"

    pages[URL + "local"] = clean
    p.goto(URL + "local")
    wait_view(6, "issue")
    assert "PRIVATE_" not in get("body").text_content()
    for width in (320, 356, 390, 540, 700, 768, 850, 851, 950, 1120, 1320):
        p.set_viewport_size({"width": width, "height": 890})
        p.wait_for_function("""() => (document.querySelector('#reader').firstElementChild.id
            === 'panel') === (innerWidth <= 850)""")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), width
    p.set_viewport_size({"width": 390, "height": 850})
    get("#compactPicker").select_option("1")
    expect(get("#now")).to_contain_text("Lens B.")
    click("#next")
    expect(get("#now mark strong")).to_have_text("18")
    click("#help summary")
    expect(get("#help pre")).to_be_visible()
    ctx.close()
    assert not errors, errors
    print(engine, lang, "highlights, manual review, Unicode, Python import and offline export OK", flush=True)


def main():
    engine = os.getenv("TEST_ENGINE", "chromium")
    if engine not in ("chromium", "webkit", "firefox"):
        raise ValueError("Unexpected engine")
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        output = folder / "next.jsonld"
        excerpt, page = handoff(folder)
        exports = {
            "review": cli("revised", 1, "--check"),
            "strict": cli("revised", 1, "--verbatim", "--check"),
            "good": cli("resolved", 0, "--output", str(output)),
            "page": output.read_bytes(),
            "excerpt": excerpt,
            "python": page,
        }
    with sync_playwright() as pw:
        b = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper() + "_PATH") or None)
        try:
            for lang in ("en", "zh"):
                check(b, engine, lang, exports)
        finally:
            b.close()


if __name__ == "__main__":
    main()
