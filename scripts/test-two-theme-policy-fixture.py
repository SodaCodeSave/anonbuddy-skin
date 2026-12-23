"""Production loader and browser setting cards (no WorkBuddy data)."""
import os,subprocess,json
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
source=subprocess.check_output(["node","--input-type=module","-e",'''
import {defaults,prepareApply} from './src/cli.mjs';
import {buildInjectionPayload} from './src/injector.mjs';
const deps=defaults({readActiveId:()=>null});
const prepared=await prepareApply({roots:[deps.bundledThemesRoot,deps.userThemesRoot],deps,requested:'last'});
console.log((await buildInjectionPayload({...prepared,weItems:[],deps})).expression);
'''],cwd=repo,text=True)
markup='''<!doctype html><meta charset=utf-8><style>.settings-modal{height:600px;display:flex}.settings-navigation{width:180px}.settings-modal__content{height:600px;flex:1;overflow:hidden}.settings-modal__panel{height:100%}</style><body data-platform=windows><div id=root><div class=settings-modal><div class=settings-navigation><div class=settings-navigation__group><button class=settings-navigation__item>功能</button></div></div><div class=settings-modal__content><div class=settings-modal__panel></div></div></div></div></body>'''
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/tmp/chromium"),args=["--no-sandbox"])
 page=browser.new_page(viewport={"width":970,"height":700})
 page.route("http://fixture.test/**",lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
 page.goto("http://fixture.test/renderer/index.html");page.evaluate('''()=>{localStorage.setItem("anonbuddySkinLastTheme","aisu");localStorage.setItem("anonbuddySkinBootTheme","miku-sea");localStorage.setItem("anonbuddySkinAutomaticTheme",JSON.stringify({mode:"off",light:"aisu",dark:"custom-old",dayStart:"07:00",nightStart:"19:00"}));localStorage.setItem("workbuddyCustomThemes",JSON.stringify([{id:"custom-old",name:"old",dataUrl:"data:image/png;base64,eA==",colors:{accent:"#ff0000"}}]));}''')
 original=page.evaluate("localStorage.getItem('workbuddyCustomThemes')")
 page.evaluate("localStorage.setItem('anonbuddySkinSurfaceProfile',JSON.stringify({inputMaterial:'mask',ink:'light',chromeAlpha:64}))")
 page.evaluate(source)
 page.locator("#anonbuddy-skin-menu-settings-entry").click()
 cards=page.locator("[data-wb-theme-id]")
 assert cards.count()==2 and set(cards.evaluate_all("es=>es.map(e=>e.dataset.wbThemeId)"))=={"native","codex-minimal"}
 assert cards.evaluate_all("es=>es.every(e=>!!e.querySelector('svg')&&Math.abs(e.getBoundingClientRect().width/e.getBoundingClientRect().height-4/3)<.04)")
 assert page.evaluate("localStorage.getItem('workbuddyCustomThemes')")==original
 assert page.evaluate("window.__anonbuddySkin.lastTheme()") in ("__native__",None)
 assert page.locator("[data-wb-auto-theme=light] option").evaluate_all("es=>es.map(e=>e.value)")==["__native__","codex-minimal"]
 assert page.locator("[data-wb-auto-theme=dark]").input_value()=="__native__"
 assert page.evaluate("window.__anonbuddySkin.importFromDataUrl('data:image/png;base64,eA==','blocked').then(()=>false,()=>true)")
 assert "上传图片作为新皮肤" not in page.locator("#anonbuddy-skin-menu-settings-pane").inner_text()
 page.locator("[data-wb-theme-id=codex-minimal]").click()
 assert page.evaluate("document.documentElement.dataset.anonbuddySkin")== "codex-minimal"
 cards.locator("xpath=..").first.screenshot(path=str(repo.parent/"two-theme-cards-fixture.png"))
 page.locator("[data-wb-settings-tab=appearance]").click()
 surface=page.locator("[data-wb-surface-profile]")
 assert surface.is_visible()
 assert page.evaluate("window.__anonbuddySkin.surfaceProfile.get().inputColor")=="#ffffff" and page.evaluate("window.__anonbuddySkin.surfaceProfile.get().ink")=="auto"
 assert page.locator("[data-wb-surface=chat]").is_checked() and not page.locator("[data-wb-surface=side]").is_checked()
 page.locator("[data-wb-surface=chatColor]").fill("#37323e")
 assert page.locator("[data-wb-surface=chatInk]").input_value()=="auto"
 page.locator("[data-wb-surface=chatInk]").select_option("light")
 page.locator("[data-wb-surface=side]").check()
 page.locator("[data-wb-surface=top]").check()
 page.locator("[data-wb-surface=sideMaterial]").select_option("glass")
 assert page.locator("[data-wb-surface=sideBlur]").is_visible()
 page.locator("[data-wb-surface=topMaterial]").select_option("clear")
 assert not page.locator("[data-wb-surface=topAlpha]").is_visible()
 page.locator("[data-wb-surface=sideColor]").fill("#18202a")
 assert page.locator("[data-wb-surface=sideColor]").input_value()=="#18202a"
 assert not page.locator("[data-wb-surface=topColor]").is_visible()
 page.locator("[data-wb-surface=sideBlur]").evaluate("e=>{e.value='11';e.dispatchEvent(new Event('change',{bubbles:true}))}")
 page.locator("[data-wb-material=glass]").click()
 assert page.locator("[data-wb-material=glass]").get_attribute("aria-pressed")=="true"
 assert page.locator("[data-wb-surface=blur]").is_visible()
 page.locator("[data-wb-surface=inputColor]").fill("#ffbfd7")
 assert page.locator("[data-wb-surface=inputColor]").input_value()=="#ffbfd7"
 page.locator("[data-wb-surface=ink]").select_option("light")
 page.locator("[data-wb-surface=blur]").evaluate("e=>{e.value='20';e.dispatchEvent(new Event('change',{bubbles:true}))}")
 assert page.evaluate("window.__anonbuddySkin.surfaceProfile.get()")=={"chat":True,"side":True,"top":True,"chromeAlpha":64,"chatColor":"#37323e","chatInk":"light","sideMaterial":"glass","topMaterial":"clear","sideAlpha":64,"topAlpha":64,"sideColor":"#18202a","topColor":"#ffffff","sideBlur":11,"topBlur":14,"inputMaterial":"glass","inputAlpha":70,"inputColor":"#ffbfd7","blur":20,"ink":"light"}
 page.set_viewport_size({"width":970,"height":1100})
 page.locator(".settings-modal").evaluate("e=>e.style.height='1050px'")
 page.locator(".settings-modal__content").evaluate("e=>e.style.height='1050px'")
 page.locator("#anonbuddy-skin-menu-settings-pane .wb-p-panel-body").evaluate("e=>e.scrollTop=0")
 surface.screenshot(path=str(repo.parent/"codex-surface-settings-fixture.png"))
 page.locator("[data-wb-material=clear]").click()
 assert not page.locator("[data-wb-surface=inputColor]").is_visible() and not page.locator("[data-wb-surface=blur]").is_visible() and not page.locator("[data-wb-surface=inputAlpha]").is_visible()
 page.locator("[data-wb-surface-reset]").click()
 assert page.locator("[data-wb-material=solid]").get_attribute("aria-pressed")=="true"
 assert not page.locator("[data-wb-surface=side]").is_checked()
 assert page.evaluate("window.__anonbuddySkin.surfaceProfile.get().inputColor")== "#ffffff"
 page.locator("[data-wb-settings-tab=theme]").click()
 print("PASS actual surface-profile settings controls and conditional fields")
 page.evaluate("window.__anonbuddySkin.setTheme('aisu')")
 assert page.evaluate("document.documentElement.dataset.anonbuddySkin")=="codex-minimal"
 page.locator("[data-wb-theme-id=native]").click()
 assert page.evaluate("!document.documentElement.dataset.anonbuddySkin")
 assert page.evaluate("localStorage.getItem('workbuddyCustomThemes')")==original
 print("PASS production menu has native + Codex only, 4:3 SVG cards, migrates old selection, blocks old themes, retains saved data")
 page.locator("#"+page.evaluate("window.__anonbuddySkin.settings.customEntryId")).click()
 page.locator("[data-wb-settings-tab=features]").click()
 daily=page.locator("[data-wb-daily-claim]");author=page.locator("[data-wb-reply-model-author]")
 assert not daily.is_checked() and author.is_checked()
 daily.check();assert page.evaluate("window.__anonbuddySkin.buddyStationClaim.enabled()")
 daily.uncheck();assert not page.evaluate("window.__anonbuddySkin.buddyStationClaim.enabled()")
 author.uncheck();assert not page.evaluate("window.__anonbuddySkin.replyModelAuthor.enabled()")
 author.check();assert page.evaluate("window.__anonbuddySkin.replyModelAuthor.enabled()")
 print("PASS real feature settings switch daily reward and model author")
 browser.close()
