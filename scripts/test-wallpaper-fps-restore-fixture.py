"""Real Chromium fixture for FPS instance API and reversible personalization pause."""
import os,tempfile,json,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
hero="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=="
generator="""
import {buildSkinMenuScript,CSS_SENTINELS} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
const [hero,wwglUrl,pkgUrl]=process.argv.slice(1);
const css=buildSkinCss({theme:{id:'fixture'},heroDataUrl:hero});
const template=buildSkinCss({theme:{id:CSS_SENTINELS.id,colors:CSS_SENTINELS},heroDataUrl:CSS_SENTINELS.hero});
console.log(buildSkinMenuScript({entries:[{id:'fixture',css,name:'Fixture'}],activeId:'fixture',restoreLast:true,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu',cssTemplate:template,wwglUrl,weItems:[{id:'scene',title:'Scene',kind:'static',rawType:'scene',fileUrl:hero,heroUrl:hero,pkgUrl},{id:'still',title:'Still',kind:'static',fileUrl:hero,heroUrl:hero},{id:'video',title:'Video',kind:'video',fileUrl:'data:video/mp4;base64,AAAA',heroUrl:hero}]}));
"""
markup="""<!doctype html><html lang=zh><style>body{margin:0}.settings-modal__content{height:650px;overflow:hidden}.settings-modal{position:absolute;top:120px;left:20px;right:20px;background:#eee}.settings-navigation{width:180px}.wb-buddy-avatar{width:60px;height:50px}.wb-buddy-avatar svg{width:100%;height:100%}.native-nav{display:block}</style><body data-platform=windows data-application-name=workbuddy><div id=root><span class=logo-workbuddy-title>WorkBuddy AI</span><h1 class=wb-home-header__title><span>WorkBuddy，我帮你</span></h1><div data-view-id=sidebar style="backdrop-filter:blur(2px)"><button class=conversation-list-tab-button>助理</button></div><div class=promo-banner>Promo</div><div class=wb-home-input-slot><div class=cr-input-container><textarea></textarea></div><div class=wb-buddy-avatar><svg viewBox="0 0 40 40"><rect width="40" height="40"/></svg></div></div><div class=settings-modal><div class=settings-navigation><div class=settings-navigation__group><div class=settings-navigation__group-title>Native</div><button class=settings-navigation__item>Native</button></div></div><div class=settings-modal__content><div class=settings-modal__header></div><div class=settings-modal__panel></div></div></div></div></body></html>"""
def check(name,condition):
    assert condition,name
    print("PASS",name,flush=True)
with tempfile.TemporaryDirectory() as d:
    root=Path(d);pagepath=root/"fixture.html";pagepath.write_text(markup)
    engine=root/"wwgl.js";engine.write_text("""window.__fpsCalls=[];window.WebWallGL={bytesSource:()=>({}),mount:async(holder,opt)=>{window.__fpsCalls.push(['mount',opt.fps]);holder.append(document.createElement('canvas'));return {setFps:v=>window.__fpsCalls.push(['setFps',v]),pause:()=>window.__fpsCalls.push(['pause']),resume:()=>window.__fpsCalls.push(['resume']),setVolume:()=>{},destroy:()=>window.__fpsCalls.push(['destroy'])}}};""")
    pkg=root/"fake.pkg";pkg.write_bytes(b"mock scene")
    source=subprocess.check_output(["node","--input-type=module","-e",generator,hero,engine.as_uri(),pkg.as_uri()],cwd=repo,text=True)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox","--allow-file-access-from-files"])
        ctx=b.new_context(viewport={"width":1000,"height":900});main=ctx.new_page();child=ctx.new_page();errors=[]
        for page in (main,child):
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(pagepath.as_uri()+("?windowKind=settings" if page==child else ""));page.evaluate(source)
        main.evaluate("window.__nativeRAF=requestAnimationFrame;window.__anonbuddySkin.we.apply('scene')")
        main.wait_for_function("window.__anonbuddySkin.we.wwglActive()")
        check("scene defaults to prior 30 FPS",main.evaluate("window.__fpsCalls[0][1]")==30)
        child.locator("#anonbuddy-skin-menu-settings-entry").click()
        child.locator("[data-wb-settings-tab=appearance]").click()
        select=child.locator("[data-wb-we-fps]")
        for value,expected in (("15",15),("24",24),("30",30),("60",60),("240",240)):
            select.select_option(value)
            main.wait_for_function("window.__fpsCalls.some(x=>x[0]==='setFps'&&x[1]===%s)"%expected)
            check("scene live cap "+value,main.evaluate("requestAnimationFrame===window.__nativeRAF"))
        check("persist FPS",main.evaluate("localStorage.anonbuddySkinWeFps")=="240")
        main.evaluate("window.__anonbuddySkin.we.setPaused(true)")
        child.locator("[data-wb-we-fps]").select_option("24")
        main.wait_for_function("window.__anonbuddySkin.we.fps()==='24'")
        check("FPS change keeps manual pause",main.evaluate("window.__anonbuddySkin.we.paused()"))
        main.evaluate("window.__anonbuddySkin.we.apply('video')")
        main.wait_for_function("!!window.__anonbuddySkin.we.videoEl()")
        check("video rate untouched",main.evaluate("window.__anonbuddySkin.we.videoEl().playbackRate") == 1)
        main.evaluate("window.__anonbuddySkin.we.apply('still')")
        main.wait_for_function("window.__anonbuddySkin.we.active()==='still'")
        check("static wallpaper no engine",not main.evaluate("window.__anonbuddySkin.we.wwglActive()"))
        # User preferences remain exactly as stored during reversible pause.
        child.evaluate("hero=>localStorage.setItem('anonbuddySkinBuddyImage',hero)",hero)
        main.evaluate("""(hero)=>{window.__anonbuddySkin.hiddenElements.add('.promo-banner');window.__anonbuddySkin.navigation.set(['assistant']);window.__anonbuddySkin.copy.set({brand:'My AI',title:'My welcome'});localStorage.setItem('user-chat-fixture','keep');}""",hero)
        main.wait_for_function("document.querySelector('.wb-buddy-avatar').hasAttribute('data-anonbuddy-buddy-image')")
        check("Buddy and navigation customizations active",not main.locator(".conversation-list-tab-button").is_visible())
        keys=["anonbuddySkinLastTheme","anonbuddySkinWeTheme","anonbuddySkinWeFps","anonbuddySkinHiddenElements","anonbuddySkinCopy","anonbuddySkinBuddyImage","anonbuddySkinNavHidden","user-chat-fixture"]
        saved=main.evaluate("keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]))",keys)
        restore=child.locator("[data-wb-restore-personalization]")
        restore.click();main.wait_for_function("window.__anonbuddySkin.restorePersonalization.paused()&&!document.documentElement.dataset.anonbuddySkin")
        check("pause clears visuals without deleting data",main.locator(".promo-banner").is_visible() and main.locator(".logo-workbuddy-title").inner_text()=="WorkBuddy AI" and not main.locator("#anonbuddy-skin-menu").is_visible())
        check("native Buddy and navigation restored",not main.locator(".wb-buddy-avatar").get_attribute("data-anonbuddy-buddy-image") and main.locator(".conversation-list-tab-button").is_visible())
        check("stored preferences and chat untouched",main.evaluate("keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]))",keys)==saved)
        check("pause preserves settings and native filter",child.locator("#anonbuddy-skin-menu-settings-pane").is_visible() and main.locator("[data-view-id=sidebar]").evaluate("e=>e.style.backdropFilter")=="blur(2px)")
        main.reload();main.evaluate(source)
        check("pause survives reload",not main.locator("#anonbuddy-skin-menu").is_visible() and main.locator(".promo-banner").is_visible() and main.evaluate("!document.documentElement.dataset.anonbuddySkin"))
        restore.click();main.wait_for_function("!window.__anonbuddySkin.restorePersonalization.paused()&&!document.querySelector('.promo-banner').checkVisibility()")
        check("restore reuses previous theme and profile",main.locator(".logo-workbuddy-title").inner_text()=="My AI" and main.locator("#anonbuddy-skin-menu").is_visible())
        main.wait_for_function("document.querySelector('.wb-buddy-avatar').hasAttribute('data-anonbuddy-buddy-image')")
        check("Buddy and navigation resume",not main.locator(".conversation-list-tab-button").is_visible())
        check("no page errors",not errors)
        b.close()
