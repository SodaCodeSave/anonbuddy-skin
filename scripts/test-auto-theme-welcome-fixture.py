"""Real Chromium UI: auto theme clock/system, persistent welcome schedule, restoration pause."""
import os, subprocess
from pathlib import Path
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
source=subprocess.check_output(["node","--input-type=module","-e","""
import {buildSkinMenuScript} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
const entries=[{id:'light',name:'Light fixture',surface:'#ffffff'},{id:'dark',name:'Dark fixture',surface:'#151520'}].map(t=>({...t,css:buildSkinCss({theme:t,heroDataUrl:'data:image/png;base64,AAAA'})}));
console.log(buildSkinMenuScript({entries,activeId:'light',restoreLast:true,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu',weItems:[{id:'local-image',title:'Local wallpaper',fileUrl:'file:///fixture-local.png',kind:'image'}]}));
"""],cwd=repo,text=True)
markup="""<!doctype html><html><style>.settings-modal__content{height:620px;overflow:hidden}.settings-modal{display:flex}.settings-navigation{width:180px}.settings-modal__content{flex:1}.wb-home-header__title {font-style:italic} #outside{font-style:italic}</style>
<body data-platform="windows" data-application-name="workbuddy"><div id="root"><div data-view-id="sidebar"><div class="conversation-list-header"><span class="logo-workbuddy-title">WorkBuddy AI</span></div></div><div data-view-id="main-content"><div class="wb-home-header__title-wrap"><h1 class="wb-home-header__title"><span>WorkBuddy，我帮你</span></h1></div><i id="outside">Unrelated italic</i></div><div class="settings-modal"><div class="settings-navigation"><div class="settings-navigation__group"><div class="settings-navigation__group-title">Native</div><button class="settings-navigation__item">Native</button></div></div><div class="settings-modal__content"><div class="settings-modal__header">Native header</div><div class="settings-modal__panel">Native panel</div></div></div></div></body></html>"""
def check(name,result):
    assert result,name
    print("PASS",name,flush=True)
def dt(hour,minute=0):return datetime(2026,12,24,hour,minute,tzinfo=timezone.utc)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    ctx=browser.new_context(timezone_id="UTC",viewport={"width":900,"height":900},color_scheme="light")
    ctx.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
    main=ctx.new_page();child=ctx.new_page();errors=[]
    for page in (main,child):
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.clock.install(time=dt(9))
        page.goto("http://fixture.test/app"+("?windowKind=settings" if page==child else ""));page.evaluate(source)
    child.locator("#anonbuddy-skin-menu-settings-entry").click()
    fld=lambda k: child.locator("[data-wb-auto-theme="+k+"]")
    save=child.locator("[data-wb-auto-theme-save]")
    skin=lambda page:page.evaluate("document.documentElement.dataset.anonbuddySkin||'__native__'")
    def expect_skin(value):
        for page in (main,child):page.wait_for_function("value=>(document.documentElement.dataset.anonbuddySkin||'__native__')===value",arg=value)
    check("default manual mode",fld("mode").input_value()=="off" and skin(main)=="light")
    check("normal title only",main.locator(".wb-home-header__title").evaluate("e=>getComputedStyle(e).fontStyle")=="normal" and main.locator(".wb-home-header__title i").first.evaluate("e=>getComputedStyle(e).fontStyle")=="normal" and main.locator("#outside").evaluate("e=>getComputedStyle(e).fontStyle")=="italic")
    fld("mode").select_option("system");fld("light").select_option("light");fld("dark").select_option("dark");save.click()
    main.emulate_media(color_scheme="dark");expect_skin("dark")
    check("system dark changes main and child",skin(main)==skin(child)=="dark")
    main.emulate_media(color_scheme="light");expect_skin("light")
    check("system light switches back",skin(main)=="light")
    child.locator("[data-wb-theme-id=dark]").click();expect_skin("dark")
    check("manual theme choice disables rules",fld("mode").input_value()=="off")
    main.emulate_media(color_scheme="dark");main.emulate_media(color_scheme="light")
    main.clock.fast_forward(20000)
    check("manual choice not overridden",skin(main)=="dark")
    fld("mode").select_option("time");fld("light").select_option("light");fld("dark").select_option("dark")
    fld("dayStart").fill("20:00");fld("nightStart").fill("06:00");save.click();expect_skin("dark")
    main.clock.set_fixed_time(dt(21));main.clock.fast_forward(16000);expect_skin("light")
    check("time window crosses midnight day slot",skin(main)=="light")
    main.clock.set_fixed_time(dt(2));main.clock.fast_forward(16000);expect_skin("light")
    check("post-midnight stays in wrapped period",skin(main)=="light")
    main.clock.set_fixed_time(dt(6));main.clock.fast_forward(16000);expect_skin("dark")
    check("night boundary exact",skin(main)=="dark")
    fld("light").select_option("we-local-image");save.click()
    main.clock.set_fixed_time(dt(21));main.clock.fast_forward(16000);expect_skin("we-local-image")
    check("existing wallpaper selected by rule, no settings window wallpaper",main.locator("#anonbuddy-skin-bg").count()==1 and child.locator("#anonbuddy-skin-bg").count()==0)
    main.reload();main.evaluate(source);expect_skin("we-local-image")
    check("auto config survives reload",skin(main)=="we-local-image")
    # Simulate a stored missing theme from old configuration; retain current theme.
    main.evaluate("""()=>{const k='anonbuddySkinAutomaticTheme';const s=JSON.parse(localStorage.getItem(k));s.light='deleted-theme';localStorage.setItem(k,JSON.stringify(s))}""")
    child.wait_for_function("document.querySelector('[data-wb-auto-theme-status]').textContent.includes('不存在')")
    main.reload();main.evaluate(source)
    check("missing target fallback retains last wallpaper",skin(main)=="we-local-image")
    child.locator("#anonbuddy-skin-menu-custom-entry").click()
    title=main.locator(".wb-home-header__title")
    child.locator("[data-wb-copy=title]").fill("我的默认欢迎语");child.locator("[data-wb-copy-save]").click()
    main.wait_for_function("document.querySelector('.wb-home-header__title').textContent==='我的默认欢迎语'")
    mode=child.locator("[data-wb-welcome-mode]");mode.select_option("time")
    child.locator("[data-wb-welcome=morning]").fill("早上好，主人");child.locator("[data-wb-welcome=noon]").fill("午安");child.locator("[data-wb-welcome=evening]").fill("晚安");child.locator("[data-wb-welcome=night]").fill("")
    child.locator("[data-wb-welcome-save]").click()
    main.clock.set_fixed_time(dt(10,59));main.clock.fast_forward(2000)
    main.wait_for_function("document.querySelector('.wb-home-header__title').textContent==='早上好，主人'")
    check("scheduled morning welcome animates normally",title.locator("i").count()==6 and title.locator("i").first.evaluate("e=>getComputedStyle(e).fontStyle")=="normal")
    main.clock.set_fixed_time(dt(11));main.clock.fast_forward(2000)
    main.wait_for_function("document.querySelector('.wb-home-header__title').textContent==='午安'")
    check("welcome time boundary automatically updates",title.inner_text()=="午安")
    main.clock.set_fixed_time(dt(23));main.clock.fast_forward(2000)
    main.wait_for_function("document.querySelector('.wb-home-header__title').textContent==='我的默认欢迎语'")
    check("empty phase uses existing personalized default",title.inner_text()=="我的默认欢迎语")
    main.reload();main.evaluate(source)
    check("welcome schedule persists",title.inner_text()=="我的默认欢迎语")
    child.locator("[data-wb-welcome-reset]").click()
    main.clock.set_fixed_time(dt(9));main.clock.fast_forward(2000)
    check("default mode restores personalized default",title.inner_text()=="我的默认欢迎语")
    # Shared one-click restore marker only, full controller implemented separately.
    child.evaluate("localStorage.setItem('anonbuddySkinRestorePaused','1')")
    main.wait_for_function("document.querySelector('.wb-home-header__title').textContent==='WorkBuddy，我帮你'")
    check("restore marker restores original welcome and italic native font",title.inner_text()=="WorkBuddy，我帮你" and title.evaluate("e=>getComputedStyle(e).fontStyle")=="italic")
    main.reload();main.evaluate(source)
    check("paused startup native and no overwrite of last theme",skin(main)=="__native__" and main.evaluate("localStorage.getItem('anonbuddySkinLastTheme')")=="we-local-image")
    child.evaluate("localStorage.removeItem('anonbuddySkinRestorePaused')")
    main.wait_for_function("document.querySelector('.wb-home-header__title').textContent==='我的默认欢迎语'")
    check("explicit unpause resumes welcome",title.inner_text()=="我的默认欢迎语")
    # Import a real local raster via the existing custom theme entry point,
    # then select it as an automatic rule in the independent settings renderer.
    child.evaluate("""async()=>{const c=document.createElement('canvas');c.width=c.height=16;const ctx=c.getContext('2d');ctx.fillStyle='#9373cd';ctx.fillRect(0,0,16,16);await window.__anonbuddySkin.importFromDataUrl(c.toDataURL(),'Fixture custom')}""")
    custom_id=child.evaluate("window.__anonbuddySkin.customThemes().at(-1).id")
    expect_skin(custom_id)
    child.locator("#anonbuddy-skin-menu-settings-entry").click()
    fld("mode").select_option("system");fld("light").select_option(custom_id);fld("dark").select_option("dark");save.click()
    main.emulate_media(color_scheme="dark");expect_skin("dark")
    main.emulate_media(color_scheme="light");expect_skin(custom_id)
    check("custom imported theme participates in automatic rules across windows",skin(main)==custom_id)
    child.locator("#anonbuddy-skin-menu-custom-entry").click()
    child.screenshot(path=str(repo.parent/"anonbuddy-welcome-schedule-fixture.png"))
    child.locator("#anonbuddy-skin-menu-settings-entry").click();child.screenshot(path=str(repo.parent/"anonbuddy-auto-theme-fixture.png"))
    check("no runtime errors",not errors)
    browser.close()
