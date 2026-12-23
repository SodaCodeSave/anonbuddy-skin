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
markup="""<!doctype html><html><style>body{margin:0}.settings-modal__content{height:620px;overflow:hidden}.wb-buddy-avatar,.buddy-avatar{width:75px;height:44px}.wb-buddy-avatar svg,.buddy-avatar svg{width:100%;height:100%}.wb-home-input-slot{margin:40px}.native-input{width:400px;height:80px}.settings-modal{position:absolute;top:180px;left:30px;right:30px;display:flex;background:#f5f5f5}.settings-navigation{width:180px}.settings-modal__content{flex:1}</style>
<body data-platform="windows" data-application-name="workbuddy"><div id="root"><div data-view-id="sidebar"><div class="buddy-avatar" id="sidebar-avatar"><svg></svg></div></div>
<div data-view-id="main-content"><div class="wb-home-input-slot"><div class="wb-buddy-avatar" id="buddy"><svg viewBox="0 0 75 44"><rect x="0" y="0" width="75" height="44" fill="black"/></svg></div><textarea class="native-input" id="composer"></textarea><div class="buddy-avatar" id="unrelated"><svg></svg><button>send</button></div><div class="user-avatar"><svg></svg></div></div></div>
<div class="settings-modal"><div class="settings-navigation"><div class="settings-navigation__group"><div class="settings-navigation__group-title">Native</div><button class="settings-navigation__item">Native</button></div></div><div class="settings-modal__content"><div class="settings-modal__header">Native header</div><div class="settings-modal__panel">Native panel</div></div></div></div></body></html>"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    ctx=browser.new_context(viewport={"width":898,"height":900})
    ctx.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
    main=ctx.new_page();child=ctx.new_page();errors=[]
    for page in [main,child]:
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto("http://fixture.test/app"+("?windowKind=settings" if page==child else ""));page.evaluate(source)
    rect=main.locator("#composer").bounding_box(); original=main.locator("#buddy").bounding_box()
    child.locator("#anonbuddy-skin-menu-custom-entry").click()
    choose=child.locator("[data-wb-buddy-file]");reset=child.locator("[data-wb-buddy-reset]")
    status=child.locator("[data-wb-buddy-status]")
    check("default unchanged",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    choose.set_input_files({"name":"fake.png","mimeType":"image/png","buffer":b"<svg onload=alert(1)>test</svg>"})
    status.get_by_text("仅支持真实",exact=False).wait_for()
    check("SVG rejected",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    huge=bytearray(image("PNG"));huge[16:20]=struct.pack(">I",65535)
    choose.set_input_files({"name":"huge.png","mimeType":"image/png","buffer":bytes(huge)})
    child.wait_for_function("document.querySelector('[data-wb-buddy-status]').textContent.includes('图片尺寸无效')")
    check("oversized dimensions rejected before decode",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    for fmt in ["PNG","JPEG","WEBP"]:
        choose.set_input_files({"name":"buddy."+fmt.lower(),"mimeType":"image/"+fmt.lower(),"buffer":image(fmt)})
        child.wait_for_function("document.querySelector('[data-wb-buddy-status]').textContent.includes('已保存')")
        check(fmt+" preview",child.locator("[data-wb-buddy-preview]").is_visible())
        main.wait_for_function("document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
        check(fmt+" applied only to dedicated visual",main.locator("[data-anonbuddy-buddy-image]").count()==1 and not child.locator("#buddy").get_attribute("data-anonbuddy-buddy-image"))
        check(fmt+" preserved composer layout",main.locator("#composer").bounding_box()==rect and main.locator("#buddy").bounding_box()==original)
        if fmt=="PNG":
            alpha=child.locator("[data-wb-buddy-preview]").evaluate("""async e=>{await e.decode();const c=document.createElement('canvas');c.width=e.naturalWidth;c.height=e.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(e,0,0);return ctx.getImageData(0,0,1,1).data[3]}""")
            check("transparent raster retains alpha",alpha==120)
    choose.set_input_files({"name":"broken.webp","mimeType":"image/webp","buffer":b"RIFFxxxxWEBPVP8X"+b"\x00"*20})
    child.wait_for_function("document.querySelector('[data-wb-buddy-status]').textContent.includes('失败')")
    check("invalid decode keeps old image",main.locator("[data-anonbuddy-buddy-image]").count()==1)
    old=child.evaluate("localStorage.getItem('anonbuddySkinBuddyImage')")
    child.evaluate("""()=>{window.savedStorageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='anonbuddySkinBuddyImage')throw new DOMException('Quota exceeded','QuotaExceededError');return window.savedStorageSet.call(this,k,v)}}""")
    choose.set_input_files({"name":"replacement.png","mimeType":"image/png","buffer":image("PNG")})
    child.wait_for_function("document.querySelector('[data-wb-buddy-status]').textContent.includes('无法保存')")
    check("storage failure preserves old image",child.evaluate("localStorage.getItem('anonbuddySkinBuddyImage')")==old and main.locator("[data-anonbuddy-buddy-image]").count()==1)
    child.evaluate("()=>{Storage.prototype.setItem=window.savedStorageSet}")
    main.evaluate("const clone=document.querySelector('#buddy').cloneNode(true);clone.removeAttribute('data-anonbuddy-buddy-image');document.querySelector('#buddy').replaceWith(clone)")
    main.wait_for_function("document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("dynamic remount reapplied",main.locator("#buddy").get_attribute("data-anonbuddy-buddy-image")=="1")
    main.evaluate("""()=>{const slot=document.querySelector('.wb-home-input-slot');const home=slot.parentElement;home.classList.add('wb-home-route');const buddy=document.querySelector('#buddy');slot.before(buddy)}""")
    main.wait_for_function("document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("home composer adjacent dedicated visual",main.locator("[data-anonbuddy-buddy-image]").count()==1)
    main.reload();main.evaluate(source)
    check("reload persistent",main.locator("#buddy").get_attribute("data-anonbuddy-buddy-image")=="1")
    main.evaluate(source)
    check("reinjection idempotent",main.locator("#anonbuddy-skin-menu-buddy-style").count()==1)
    main.evaluate("document.querySelector('#buddy').className='unknown-avatar'")
    main.wait_for_function("!document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("unknown target not replaced",main.evaluate("window.__anonbuddySkin.settings.buddyDiagnostic().matched")==0)
    main.evaluate("document.querySelector('#buddy').className='wb-buddy-avatar'")
    main.wait_for_function("document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
    child.screenshot(path=str(repo.parent/"anonbuddy-buddy-settings-fixture.png"))
    main.screenshot(path=str(repo.parent/"anonbuddy-buddy-composer-fixture.png"))
    reset.click();main.wait_for_function("!document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
    check("restore default synchronized",main.locator("[data-anonbuddy-buddy-image]").count()==0)
    choose.set_input_files({"name":"buddy.png","mimeType":"image/png","buffer":image("PNG")})
    main.wait_for_function("document.querySelector('#buddy').hasAttribute('data-anonbuddy-buddy-image')")
    main.evaluate("window.__anonbuddySkin.dispose()")
    check("dispose restores untouched native visual",main.locator("[data-anonbuddy-buddy-image]").count()==0 and main.locator("#anonbuddy-skin-menu-buddy-style").count()==0)
    check("no errors",not errors)
    browser.close()
