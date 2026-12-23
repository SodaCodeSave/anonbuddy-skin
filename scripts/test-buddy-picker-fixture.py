"""Chromium fixture: real settings file picker + composer replacement; no WorkBuddy installation."""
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
    main.evaluate("""()=>{window.clicked=0;for(const id of ['native-buddy','send','avatar'])document.getElementById(id).onclick=()=>window.clicked++}""")
    before=main.locator("#composer").bounding_box()
    child.locator("#anonbuddy-skin-menu-custom-entry").click()
    child.locator("[data-wb-buddy-file]").set_input_files({"name":"buddy.png","mimeType":"image/png","buffer":image("PNG")})
    child.wait_for_function("!document.querySelector('[data-wb-buddy-apply]').disabled")
    child.locator("[data-wb-buddy-apply]").click()
    check("unknown buddy not automatically replaced",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    locate=child.locator("[data-wb-buddy-locate]");clear=child.locator("[data-wb-buddy-clear-location]")
    locate.click();main.locator("[data-wb-buddy-candidate]").wait_for()
    check("selection only exposes intended right corner mascot",main.locator("[data-wb-buddy-candidate]").count()==1 and child.locator("[data-wb-buddy-candidate]").count()==0)
    # Click the shield above a real send button; host must not receive it.
    r=main.locator("#send").bounding_box()
    main.mouse.click(r["x"]+r["width"]/2,r["y"]+r["height"]/2)
    check("blocked wrong selection without host action",main.evaluate("window.clicked")==0 and main.locator("[data-wb-buddy-candidate]").count()==1)
    main.keyboard.press("Escape");main.locator("[data-wb-buddy-candidate]").wait_for(state="detached")
    child.wait_for_function("!document.querySelector('[data-wb-buddy-locate]').disabled")
    check("Esc cancels without applying",main.locator("[data-anonbuddy-buddy-image]").count()==0 and clear.is_disabled())
    locate.click();main.locator("[data-wb-buddy-candidate]").click()
    check("first click preview without persistence",main.locator("[data-anonbuddy-buddy-image]").count()==0 and main.evaluate("window.clicked")==0)
    main.screenshot(path=str(repo.parent/"anonbuddy-buddy-picker-preview.png"))
    main.get_by_role("button",name="确认定位").click()
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    child.wait_for_function("!document.querySelector('[data-wb-buddy-clear-location]').disabled")
    check("confirmed visual applied across windows",main.locator("[data-anonbuddy-buddy-image]").count()==1 and main.locator("#composer").bounding_box()==before and main.evaluate("window.clicked")==0)
    check("diagnostic only structural class/tag/rectangle",main.evaluate("(()=>{const d=window.__anonbuddySkin.settings.buddyDiagnostic();return d.manual&&d.matched===1&&d.candidates.every(c=>!('src' in c)&&!('text' in c))})()"))
    main.evaluate("const e=document.querySelector('#native-buddy');const n=e.cloneNode(true);n.removeAttribute('data-anonbuddy-buddy-image');e.replaceWith(n)")
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("dynamic remount remains applied",main.locator("[data-anonbuddy-buddy-image]").count()==1)
    main.reload();main.evaluate(source)
    check("manual target persisted across restart",main.locator("#native-buddy").get_attribute("data-anonbuddy-buddy-image")=="1")
    main.evaluate("document.querySelector('#native-buddy').className='user-avatar'")
    main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("mismatched version leaves native visual",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    main.evaluate("document.querySelector('#native-buddy').className='_opaqueAnimal_c8'")
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    clear.click();main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("clear manual location restores native",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    locate.click();main.locator("[data-wb-buddy-candidate]").wait_for()
    child.locator("[data-wb-buddy-cancel-location]").click()
    main.locator("[data-wb-buddy-candidate]").wait_for(state="detached")
    check("settings-window cancel clears selection",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    locate.click();main.locator("[data-wb-buddy-candidate]").wait_for()
    main.evaluate("const k='anonbuddySkinBuddyPicker'; const v=JSON.parse(localStorage.getItem(k)); v.expires=Date.now()-1; localStorage.setItem(k,JSON.stringify(v))")
    main.locator("[data-wb-buddy-candidate]").wait_for(state="detached")
    child.wait_for_function("!document.querySelector('[data-wb-buddy-locate]').disabled")
    check("expired request removes blocking overlay",main.locator("[data-wb-buddy-shield]").count()==0)
    # Direct native image lacking a dedicated wrapper. The original dimensions
    # are explicit, so CSS content can change without modifying input layout.
    main.evaluate("""()=>{const old=document.querySelector('#native-buddy'),img=document.createElement('img');img.id=old.id;img.className='_opaqueAnimal_c8';img.src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="75" height="44"%3E%3Crect width="75" height="44" fill="black"/%3E%3C/svg%3E';old.replaceWith(img)}""")
    locate.click();main.locator("[data-wb-buddy-candidate]").click();main.get_by_role("button",name="确认定位").click()
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-direct')")
    check("direct image replacement keeps measured layout",main.locator("#composer").bounding_box()==before and main.locator("#native-buddy").evaluate("e=>getComputedStyle(e).content.includes('data:image/webp')"))
    direct=Image.open(BytesIO(main.locator("#native-buddy").screenshot())).convert("RGB")
    check("direct image visually repainted",direct.getpixel((37,22))[0]>80)
    clear.click()
    main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    main.evaluate("""()=>{const old=document.querySelector('#native-buddy'),next=document.createElement('div');next.id=old.id;next.className='_opaqueAnimal_c8';next.style.backgroundImage='url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2775%27 height=%2744%27%3E%3C/svg%3E")';old.replaceWith(next)}""")
    locate.click();main.locator("[data-wb-buddy-candidate]").click();main.get_by_role("button",name="确认定位").click()
    main.wait_for_function("document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("CSS background sprite can be manually replaced",main.locator("#native-buddy").evaluate("e=>getComputedStyle(e).backgroundImage.includes('data:image/webp')"))
    clear.click();main.wait_for_function("!document.querySelector('#native-buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("CSS sprite restored",main.locator("#native-buddy").evaluate("e=>getComputedStyle(e).backgroundImage.includes('data:image/svg+xml')"))
    child.screenshot(path=str(repo.parent/"anonbuddy-buddy-picker-settings.png"))
    check("no runtime errors",not errors)
    browser.close()
