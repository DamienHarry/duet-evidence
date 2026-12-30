"""Optional interactive omission review on isolated, in-memory pages."""
from pathlib import Path
import json
import os
import subprocess
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent
URL = "https://duet.test/"
DEMO = ROOT/"examples"/"omissions"


def cli(lang, second, *args):
    def name(key):
        return DEMO/(key+lang+".txt")
    call = ["node", ROOT/"omissions.cjs", name("readings")]
    if second=="revised":
        call.append(name("first"))
    call.extend([name(second),"--watch",name("phrase"),*args])
    return json.loads(subprocess.check_output(call, timeout=12))


def verify(browser,engine,lang):
    en=not lang
    ctx=browser.new_context(locale="zh-CN" if en else "en-US", accept_downloads=True,
                            viewport={"width":1280,"height":900},offline=engine=="chromium")
    pages={URL:(ROOT/"index.html").read_bytes()}
    errors=[]
    def respond(route):
        key=route.request.url.split("#")[0]
        if key not in pages:
            errors.append("unexpected external request")
            return route.abort()
        return route.fulfill(content_type="text/html;charset=utf-8",body=pages[key])
    ctx.route("**/*",respond)
    p=ctx.new_page()
    get,click=p.locator,p.click
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:errors.append(m.text[:145]) if m.type=="error" else None)
    p.on("dialog",lambda d:d.accept())
    p.set_default_timeout(8500)

    def download(selector,expected):
        with p.expect_download() as transfer:
            click(selector)
        item=transfer.value
        assert item.suggested_filename==expected
        raw=item.path().read_bytes()
        item.delete()
        return raw
    def report():
        raw=download("#gCounts","duet-omissions.json")
        for secret in ("PRIVATE_","电机","upgrade","workstation",'"start"','"line"'):
            assert secret.encode() not in raw
        return json.loads(raw)
    def file(side,text,name="source.txt"):
        get("#gFile"+side).set_input_files(dict(name=name,mimeType="text/plain",
            buffer=text.encode() if isinstance(text,str) else text))
    def clear():
        click("#gClear")
        for selector in ["#gRaw","#gFirst","#gSecond","#gWatch","#gFileA","#gFileB"]:
            expect(get(selector)).to_have_value("")
        assert "PRIVATE_" not in p.content()
        assert p.evaluate("[localStorage.length,sessionStorage.length]")==[0,0]
        expect(get("#gComparisons")).to_be_empty()
        expect(get("#gCounts")).to_be_disabled()

    p.goto(URL+"#gaps"+lang)
    expect(get("html")).to_have_attribute("lang","en" if en else "zh-CN")
    expect(get("#gEdition0 .gText .gKept")).to_have_count(2)
    expect(get("#gEdition1 mark")).to_have_text("Replacing the motor" if en else "更换电机")
    assert report()==cli(lang,"revised")
    # A full quote, unlike the counts, includes the original omission.
    page=json.loads(download('[data-save="B"]',"full-quote-B.jsonld"))
    quote,position=page["items"][0]["target"]["selector"]
    source=download('[data-source="B"]',"source-B.txt").decode()
    assert source[position["start"]:position["end"]]==quote["exact"]
    assert ("Replacing" if en else "电机") in quote["exact"]
    click("#gUseBoth")
    expect(get("#reviewPanel")).to_be_visible()
    expect(get("#old")).to_contain_text("alone" if en else "六个工位")
    click("#showGaps")
    click('[data-demo-gap="mixed"]')
    assert report()==cli(lang,"both")
    edge=47 if en else 13
    click(f'[data-cap="{edge-1}"]')
    low=report()
    assert low==cli(lang,"both","--gap",str(edge-1))
    assert low["editions"][0]["minimumContaining"]==edge
    expect(get("[data-control=mode]")).to_have_count(0)
    click(f'[data-cap="{edge}"]')
    get("[data-control=mode]").select_option("hidden")
    expect(get(".gHit:is(mark)")).to_have_count(1)
    get("[data-control=mode]").select_option("clear")
    expect(get(".gText mark")).to_have_count(0)
    get("#gCap").fill("280")
    expect(get("#gResults")).to_be_hidden()
    get("#gCap").press("Enter")
    click("#gAcross")
    full=report()
    assert full==cli(lang,"both","--across") and full["editions"][0]["placements"]=="3"
    get("[data-control=mode]").select_option("hidden")
    click("[data-control=next]")
    expect(get("[data-control=number]")).to_have_value("2")
    expect(get(".gWhere")).to_contain_text("Line 5" if en else "第 5 行")
    click("[data-control=prev]")
    box=get("[data-control=number]")
    box.fill("0")
    box.press("Enter")
    expect(box).to_have_attribute("aria-invalid","true")
    box.fill("2")
    box.press("Enter")
    expect(box).to_have_value("2")
    click('[data-demo-gap="multi"]')
    m=report()["editions"][0]
    assert (m["parts"],m["placements"],m["containing"])==(3,"4","3")
    click("#gModify")
    get("#gRaw").fill("replaced")
    click("#gCancel")
    assert report()["editions"][0]==m
    click("#gEdit")
    expect(get("#gRaw")).to_have_value("")
    # Input is text, even when it resembles HTML. Preserve astral offsets.
    get("#gRaw").fill("🎨 red [...] block")
    file("A","🧭\r\n🎨 red PRIVATE_A <em> block","PRIVATE_file.txt")
    expect(get("#gFirst")).to_have_value("🧭\n🎨 red PRIVATE_A <em> block")
    file("B","🎨 red PRIVATE_B block","PRIVATE_other.txt")
    expect(get("#gSecond")).to_have_value("🎨 red PRIVATE_B block")
    get("#gWatch").fill("PRIVATE_A")
    click("#gRun")
    expect(get("#gComparisons em")).to_have_count(0)
    expect(get("#gEdition0 .gText")).to_contain_text("<em>")
    assert report()["verdict"]=="changed"
    click("#lang")
    expect(get("#gFirst")).to_have_value("🧭\n🎨 red PRIVATE_A <em> block")
    obj=json.loads(download('[data-save="A"]',"full-quote-A.jsonld"))
    quote,where=obj["items"][0]["target"]["selector"]
    assert where["start"]==2 and "PRIVATE_A" in quote["exact"]
    saved=download("#offline","duet-evidence.html")
    assert b"PRIVATE_" not in saved
    get("#gWatch").fill("PRIVATE_missing")
    expect(get("#gCounts")).to_be_disabled()
    click("#gRun")
    assert all(r["state"]=="none" for r in report()["editions"])
    click("#gModify")
    file("A",b"\xff\xfe")
    expect(get("#gError")).to_be_visible()
    expect(get("#gFirst")).to_have_value("")
    expect(get("#gResults")).to_be_hidden()
    clear()
    # A slow file must not reappear after Clear.
    p.evaluate("""() => {
      const read=File.prototype.arrayBuffer;
      File.prototype.arrayBuffer=function() {
        if(this.name!=='late.txt')return read.call(this);
        return new Promise(resolve=>{window.finishLate=()=>resolve(read.call(this))});
      };
    }""")
    file("A","PRIVATE_LATE","late.txt")
    p.wait_for_function("!!window.finishLate")
    clear()
    p.evaluate("window.finishLate()")
    expect(get("#gFirst")).to_have_value("")
    get("#gRaw").fill("a…z")
    get("#gFirst").fill("a z")
    click("#gRun")
    expect(get("#gError")).to_be_visible()
    get("#gRaw").fill("a[…]z")
    get("#gFirst").fill("a"+"x"*4300+"z")
    click("#gRun")
    assert report()["verdict"]=="missing"
    click(".gTight")
    expect(get('[data-save="A"]')).to_be_disabled()
    assert report()["verdict"]=="unique"
    clear()
    for route in ("readings","multigap","gaps"):
        pages[URL+route]=saved
        p.goto(URL+route+"#"+route+lang)
        expect(get("#gResults")).to_be_visible()
        expect(get("[data-demo-gap][aria-pressed=true]")).to_have_count(1)
        assert "PRIVATE_" not in p.content()
        if route=="readings":
            assert report()==cli(lang,"both")
        elif route=="multigap":
            assert report()["editions"][0]["placements"]=="4"
        else:
            assert report()==cli(lang,"revised")
    ctx.close()
    assert not errors,errors
    print(engine,lang or "en","OK · omissions, boundaries, rank, CLI, Web Annotation, handoff, private offline copy",flush=True)


if __name__=="__main__":
    engine=os.getenv("TEST_ENGINE","chromium")
    with sync_playwright() as pw:
        browser=getattr(pw,engine).launch(executable_path=os.getenv(engine.upper()+"_PATH") or None)
        try:
            for lang in ("","-zh"):
                verify(browser,engine,lang)
        finally:
            browser.close()
