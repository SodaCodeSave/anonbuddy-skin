"""Chromium automatic corner recognition fixture: real settings file picker + composer replacement; no WorkBuddy installation."""
import os
import struct
from pathlib import Path
import subprocess
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

repo=Path(__file__).resolve().parents[1]
source=subprocess.check_output(["node","--input-type=module","-e","""
import {buildSkinMenuScript} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
const css=buildSkinCss({theme:{id:'fixture'},heroDataUrl:'data:image/png;base64,AAAA'});
console.log(buildSkinMenuScript({entries:[{id:'fixture',css,name:'Fixture'}],activeId:null,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu'}));
"""],cwd=repo,text=True)
def image(fmt):
    out=BytesIO()
    Image.new("RGBA" if fmt!="JPEG" else "RGB",(90,60),(170,90,230,120) if fmt!="JPEG" else (170,90,230)).save(out,format=fmt)
    return out.getvalue()
def check(name, result):
    assert result,name
    print("PASS",name,flush=True)
markup="""<!doctype html><html><style>
body{margin:0}.wb-home-route{position:relative;width:600px;margin:110px auto 0}.wb-home-input-slot{position:relative;width:600px;height:120px;}
textarea{box-sizing:border-box;width:600px;height:100px}
._opaqueAnimal_c8{position:absolute;right:14px;top:-42px;width:75px;height:44px;z-index:2}
._opaqueAnimal_c8 canvas{width:100%;height:100%;background:#182538;border-radius:16px}
.user-avatar{position:absolute;right:100px;top:-42px;width:44px;height:44px}
.send-icon{position:absolute;right:0;top:3px;width:30px;height:30px}.settings-modal{position:absolute;top:290px;left:30px;right:30px;display:flex;background:#f5f5f5}.settings-navigation{width:180px}.settings-modal__content{flex:1;height:620px;overflow:hidden}
</style><body data-application-name="workbuddy" data-platform="windows"><div id="root"><div data-view-id="main-content"><div class="wb-home-route"><div class="_opaqueAnimal_c8" id="native-buddy"><canvas width="75" height="44"></canvas></div><div class="user-avatar" id="avatar"><svg width="44" height="44"></svg></div><div class="wb-home-input-slot"><textarea id="composer"></textarea><button class="send-icon" id="send"><svg width="20" height="20"></svg></button></div></div></div>
<div class="settings-modal"><div class="settings-navigation"><div class="settings-navigation__group"><div class="settings-navigation__group-title">Native</div><button class="settings-navigation__item">Native</button></div></div><div class="settings-modal__content"><div class="settings-modal__header">Native header</div><div class="settings-modal__panel">Native panel</div></div></div></div></body></html>"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    ctx=browser.new_context(viewport={"width":898,"height":980})
    ctx.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
    main=ctx.new_page();child=ctx.new_page();errors=[]
    for page in (main,child):
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto("http://fixture.test/app"+("?windowKind=settings" if page==child else ""));page.evaluate(source)
    main.evaluate("""()=>{window.clicked=0;for(const id of ['native-buddy','send','avatar'])document.getElementById(id).onclick=()=>window.clicked++;localStorage.setItem('anonbuddySkinBuddyPicker',JSON.stringify({id:'1700000000000-old',phase:'request',expires:Date.now()+60000}))}""")
    main.evaluate(source)
    before=main.locator("#composer").bounding_box()
    child.locator("#anonbuddy-skin-menu-custom-entry").click()
    file=child.locator("[data-wb-buddy-file]")
    reset=child.locator("[data-wb-buddy-reset]")
    def upload(fmt):
        file.set_input_files({"name":"buddy."+fmt.lower(),"mimeType":"image/"+fmt.lower(),"buffer":image(fmt)})
        child.wait_for_function("document.querySelector('[data-wb-buddy-status]').textContent.includes('已保存')")
    def wait_applied():
        main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("obsolete request retired and no location/apply UI",main.evaluate("localStorage.getItem('anonbuddySkinBuddyPicker')===null") and child.locator("[data-wb-buddy-locate],[data-wb-buddy-apply],[data-wb-buddy-cancel-location]").count()==0 and main.locator("[data-anonbuddy-picker]").count()==0)
    for fmt in ["PNG","JPEG","WEBP"]:
        upload(fmt);wait_applied()
        child.wait_for_function("document.querySelector('[data-wb-buddy-result]').textContent.includes('已应用')")
        check(fmt+" upload immediately replaces unknown-class upper-right Buddy",main.locator("[data-anonbuddy-buddy-image]").count()==1 and child.locator("[data-anonbuddy-buddy-image]").count()==0)
    check("composer layout untouched and no host action or overlay",main.locator("#composer").bounding_box()==before and main.evaluate("window.clicked")==0 and main.locator("[data-anonbuddy-picker]").count()==0)
    check("diagnostic only structural class/tag/rectangle",main.evaluate("(()=>{const d=window.__anonbuddySkin.settings.buddyDiagnostic();return d.reason==='corner'&&d.matched===1&&d.candidates.every(c=>!('src' in c)&&!('text' in c))})()"))
    main.evaluate("const e=document.querySelector('#native-buddy');const n=e.cloneNode(true);n.removeAttribute('data-anonbuddy-buddy-image');e.replaceWith(n)")
    wait_applied();check("dynamic remount reapplies automatically",main.locator("[data-anonbuddy-buddy-image]").count()==1)
    main.reload();main.evaluate(source);wait_applied()
    check("image persists across restart without selection",main.locator("#native-buddy").get_attribute("data-anonbuddy-buddy-image")=="1")
    # Another independently plausible unknown visual: no speculative selection.
    main.evaluate("""()=>{const old=document.querySelector('#native-buddy');const second=old.cloneNode(true);second.id='ambiguous';second.className='_opaqueAnimal_alt';second.style.cssText='position:absolute;right:96px;top:-42px;width:75px;height:44px;';second.removeAttribute('data-anonbuddy-buddy-image');old.after(second)}""")
    main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    child.wait_for_function("document.querySelector('[data-wb-buddy-result]').textContent.includes('多个')")
    check("multiple plausible candidates keep native",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    # Previously persisted manual choice remains usable if uniquely compatible.
    child.evaluate("""()=>localStorage.setItem('anonbuddySkinBuddyLocation',JSON.stringify({tag:'DIV',classes:['_opaqueAnimal_c8'],visualTag:'CANVAS',visualClasses:[]}))""")
    wait_applied()
    check("migrated old confirmed descriptor disambiguates safely",main.evaluate("window.__anonbuddySkin.settings.buddyDiagnostic().reason==='migrated'"))
    main.evaluate("document.querySelector('#ambiguous').remove()")
    reset.click()
    main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("restore removes image and old locator",main.evaluate("!localStorage.getItem('anonbuddySkinBuddyImage')&&!localStorage.getItem('anonbuddySkinBuddyLocation')"))
    upload("PNG");wait_applied()
    # Direct raster image lacking dedicated wrapper; explicit dimensions retained.
    main.evaluate("""()=>{const old=document.querySelector('#native-buddy'),img=document.createElement('img');img.id=old.id;img.className='_opaqueAnimal_c8';img.src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="75" height="44"%3E%3Crect width="75" height="44" fill="black"/%3E%3C/svg%3E';old.replaceWith(img)}""")
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-direct')")
    check("direct image replacement keeps measured layout",main.locator("#composer").bounding_box()==before and main.locator("#native-buddy").evaluate("e=>getComputedStyle(e).content.includes('data:image/webp')"))
    direct=Image.open(BytesIO(main.locator("#native-buddy").screenshot())).convert("RGB")
    check("direct image visually repainted",direct.getpixel((37,22))[0]>80)
    main.evaluate("""()=>{const old=document.querySelector('#native-buddy'),next=document.createElement('canvas');next.id=old.id;next.className='_opaqueAnimal_c8';next.width=75;next.height=44;const ctx=next.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,75,44);old.replaceWith(next)}""")
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-direct')")
    direct_canvas=Image.open(BytesIO(main.locator("#native-buddy").screenshot())).convert("RGB")
    check("direct canvas visually repainted",direct_canvas.getpixel((37,22))[0]>80)
    main.evaluate("""()=>{const old=document.querySelector('#native-buddy'),next=document.createElement('div');next.id=old.id;next.className='_opaqueAnimal_c8';next.style.backgroundImage='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2775%27 height=%2744%27%3E%3C/svg%3E")';old.replaceWith(next)}""")
    wait_applied()
    check("CSS background sprite automatically replaced",main.locator("#native-buddy").evaluate("e=>getComputedStyle(e).backgroundImage.includes('data:image/webp')"))
    main.evaluate("document.querySelector('#native-buddy').className='user-avatar'")
    main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("unrelated avatar class rejected",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    main.evaluate("document.querySelector('#native-buddy').className='_opaqueAnimal_c8'")
    wait_applied()
    child.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(true)")
    main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("one-click pause restores native and retains image",main.evaluate("!!localStorage.getItem('anonbuddySkinBuddyImage')"))
    child.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(false)")
    wait_applied()
    check("resume automatically reapplies without location",main.locator("[data-anonbuddy-buddy-image]").count()==1)
    child.screenshot(path=str(repo.parent/"anonbuddy-buddy-auto-settings.png"))
    main.screenshot(path=str(repo.parent/"anonbuddy-buddy-auto-composer.png"))
    reset.click();main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("CSS sprite restored",main.locator("#native-buddy").evaluate("e=>getComputedStyle(e).backgroundImage.includes('data:image/svg+xml')"))
    check("no runtime errors",not errors)
    browser.close()
