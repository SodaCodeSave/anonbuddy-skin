"""Optional real Chromium CDP mock WorkBuddy main+child on loopback, no WorkBuddy required."""
import os,tempfile,subprocess,time,json,urllib.request,socket
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
with socket.socket() as s:s.bind(("127.0.0.1",9334))
with tempfile.TemporaryDirectory() as d:
    root=Path(d);(root/"renderer").mkdir()
    html=root/"renderer"/"index.html";html.write_text('''<style>.wb-home-route{height:600px}.wb-home-input-slot{position:absolute;bottom:20px}.wb-home-header__title-wrap::before{content:"SECRET_PSEUDO";background-image:url(data:image/png;base64,SECRET_IMAGE)}</style><aside data-view-id="sidebar"><div class="conversation-row">SECRET_CHAT</div></aside><main data-view-id="main-content"><div class="wb-home-route"><div class="wb-home-route__body"><div class="wb-home-header"><div class="wb-home-header__title-wrap"><h1 class="wb-home-header__title" id="SECRET_ID" title="SECRET_TITLE">SECRET_GREETING</h1></div></div><div class="wb-home-input-slot"><div class="cr-input-container"><textarea>SECRET_INPUT</textarea><img src="data:image/png;base64,SECRET_IMAGE"/></div></div></div></div></main>''')
    proc=subprocess.Popen([os.environ.get("CHROMIUM","/usr/bin/chromium"),"--headless","--no-sandbox","--disable-gpu","--remote-debugging-address=127.0.0.1","--remote-debugging-port=9334",f"--user-data-dir={root}/profile","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen("http://127.0.0.1:9334/json/version",timeout=1).close();break
            except OSError:time.sleep(.2)
        with sync_playwright() as p:
            browser=p.chromium.connect_over_cdp("http://127.0.0.1:9334");ctx=browser.contexts[0]
            main=ctx.pages[0];main.goto(html.as_uri())
            child=ctx.new_page();child.goto(html.as_uri()+"?windowKind=settings")
            with urllib.request.urlopen("http://127.0.0.1:9334/json/list") as res:actual=json.load(res)
            selected=json.loads(subprocess.check_output(["node","--input-type=module","-e",'import {discoverMainDevtools} from "./src/main-devtools.mjs"; console.log(JSON.stringify(await discoverMainDevtools(9334)));'],text=True,cwd=repo))
            assert selected["id"]==next(x["id"] for x in actual if x["url"]==html.as_uri())
            assert selected["debugAddress"]=="127.0.0.1:9334"
            assert selected["frontendUrl"] is None or selected["frontendUrl"].startswith(("http://127.0.0.1:9334/devtools/","devtools://devtools/bundled/"))
            print("PASS actual Chromium CDP main target, child excluded, frontend local or rejected")
            main.evaluate("localStorage.setItem('SECRET_STORAGE','SECRET_VALUE')")
            child.evaluate("document.querySelector('.wb-home-route').style.width='13px'")
            export_js='import {exportMainLayout} from "./src/layout-diagnostics.mjs"; console.log(JSON.stringify(await exportMainLayout(9334,{folder:process.argv[1],commit:"a".repeat(40)})));'
            result=json.loads(subprocess.check_output(["node","--input-type=module","-e",export_js,str(root/"reports")],cwd=repo,text=True))
            report_file=Path(result["file"])
            assert report_file.is_file() and report_file.parent==root/"reports"
            data=report_file.read_text()
            assert "SECRET_" not in data and str(root) not in data and "data:image" not in data
            report=json.loads(data);assert report["schema"]==1 and report["commit"]=="a"*40
            assert report["anchors"]["header"] and report["anchors"]["composer"] and report["anchors"]["sidebar"]
            route=report["nodes"][report["anchors"]["route"][0]]
            assert route["rect"]["width"]>13 and route["style"]["height"]=="600px"
            title=report["nodes"][report["anchors"]["titleWrap"][0]]
            assert title["before"]["backgroundImage"] is True
            assert all(n["parent"] is None or n["parent"]<n["id"] for n in report["nodes"])
            assert result["nodes"]==len(report["nodes"])<=300
            print("PASS CDP report correct main geometry, ancestry, pseudo layout, exclusion of text, input, URL, storage and child window")
            main.evaluate("document.querySelector('.wb-home-route').style.display='none'")
            failed=subprocess.run(["node","--input-type=module","-e",export_js,str(root/"reports")],cwd=repo,capture_output=True,text=True)
            assert failed.returncode!=0 and len(list((root/"reports").glob("*.json")))==1
            print("PASS hidden home fails closed without report")
            main.evaluate("""()=>{document.querySelector('.wb-home-route').insertAdjacentHTML('afterend','<section class=conversation-shell><header class=conversation-header>SECRET_CHAT_TITLE</header><div class=conversation-timeline><p>SECRET_CHAT_BODY <code class=cr-inline-code>SECRET_CODE</code></p></div><div class=conversation-bottom-gradient style="height:22px;background-image:linear-gradient(transparent,#000)"></div><div class=cr-input-container><textarea>SECRET_CHAT_EDITOR</textarea></div></section>')}""")
            result=json.loads(subprocess.check_output(["node","--input-type=module","-e",export_js,str(root/"reports")],cwd=repo,text=True))
            raw=Path(result["file"]).read_text();chat=json.loads(raw)
            assert chat["page"]=="chat" and chat["anchors"]["chatShell"] and chat["anchors"]["chatTimeline"] and chat["anchors"]["chatGradient"] and chat["anchors"]["chatTag"]
            assert "SECRET_" not in raw and len(chat["nodes"])<=300 and chat["nodes"][chat["anchors"]["chatGradient"][0]]["backgroundImage"] is True
            print("PASS chat diagnostics geometry only, excludes message, code, input and title text")

    finally:
        proc.terminate();proc.wait(timeout=10)
