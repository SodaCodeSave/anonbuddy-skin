"""Optional real Chromium CDP mock WorkBuddy main+child on loopback, no WorkBuddy required."""
import os,tempfile,subprocess,time,json,urllib.request,socket
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
with socket.socket() as s:s.bind(("127.0.0.1",9334))
with tempfile.TemporaryDirectory() as d:
    root=Path(d);(root/"renderer").mkdir()
    html=root/"renderer"/"index.html";html.write_text("<h1>Main WorkBuddy fixture</h1>")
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
    finally:
        proc.terminate();proc.wait(timeout=10)
