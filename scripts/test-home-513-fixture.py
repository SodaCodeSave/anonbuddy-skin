"""Chrome fixture based on sanitized WorkBuddy 5.13 layout report; no private content."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
source=subprocess.check_output(["node","--input-type=module","-e",'''
import {buildSkinMenuScript} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
import {loadTheme} from './src/theme-schema.mjs';
import {readFileSync} from 'node:fs';
const t=await loadTheme('themes/codex-minimal'), m=t.manifest;
const css=buildSkinCss({theme:m,heroDataUrl:'data:image/png;base64,'+readFileSync(t.heroPath).toString('base64')});
console.log(buildSkinMenuScript({entries:[{...m,accent:m.colors.accent,surface:m.colors.surface,css}],activeId:'codex-minimal',styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu'}));
'''],cwd=repo,text=True)
markup='''<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;font:14px system-ui;overflow:hidden}#root{height:100%;padding-top:30px}
.layout-window-frame{position:relative;width:100%;height:100%}.layout-window-frame__nav{position:absolute;top:0;bottom:0;display:flex;flex-direction:column}
.conversation-sidebar{overflow:hidden;height:100%}.conversation-list{height:100%;border-right:1px solid #eee;display:flex;flex-direction:column}
.conversation-list-header{padding:12px}.conversation-list-tab-button{margin:8px;width:calc(100% - 16px);border:0;padding:12px;text-align:left}
.layout-window-frame__body{position:absolute;top:0;bottom:0;display:flex;flex-direction:column;overflow:hidden}
.layout-window-frame__content,.layout-window-frame__row,.layout-window-frame__main,.layout-window-frame__outlet{display:flex;flex:1;min-height:0;min-width:0}
.layout-window-frame__outlet{flex-direction:column}
.wb-home-route{position:relative;display:flex;flex-direction:column;width:100%;height:100%;overflow:hidden}
.route-top{height:64px;flex:none}.wb-home-route__body{flex:1 1 0%;min-height:0;overflow:auto}
.wb-home-page{display:flex;flex-direction:column;position:relative;align-items:center;max-width:848px;min-height:max(432px,100%);margin:auto;padding:0 24px;overflow-x:clip}
.wb-home-page__main-content{display:flex;flex:1 1 0;flex-direction:column;align-items:center;justify-content:center;width:100%;max-width:none}
.wb-home-header{display:flex;flex-direction:column;align-items:center;width:100%;position:relative;margin:0 0 48px;min-height:40px}
.wb-home-header__title-wrap{display:flex;flex-direction:column;align-items:center;width:100%}.wb-home-header__title{font-size:29px;line-height:42px;margin:0}
.wb-home-composer{display:flex;position:relative;flex-direction:column;width:100%;min-height:228px}
.wb-home-recommend-transition{height:32px;margin-bottom:16px}
.wb-home-composer__input-slot,.wb-home-route__input-wrap{position:relative;width:100%}
.cr-input-box__main{display:flex;flex-direction:column;position:static}
.cr-input-container{display:flex;flex-direction:column;position:relative;height:143px;border:1px solid #ccc;min-height:96px;padding:12px;justify-content:space-between}
.cr-input-editor-wrapper{min-height:72px;display:flex;flex-direction:column}.cr-input-container textarea{flex:1;resize:none;border:0;min-height:72px}.cr-input-toolbar{display:flex;align-items:center;justify-content:space-between;height:56px}.cr-input-toolbar__left,.cr-input-toolbar__right{display:flex;align-items:center;gap:8px}.cr-input-toolbar__right{justify-content:flex-end}
.wb-home-composer__below-input{min-height:236px;margin-top:36px}.cr-input-footer{height:36px;margin-top:4px;display:flex;align-items:center;gap:4px;padding:0 12px}.cr-input-footer__items{display:flex;align-items:center;gap:4px}.cr-input-container{z-index:2}.cr-input-toolbar{z-index:16}.cr-input-footer-item{height:32px;white-space:nowrap}
.wb-home-route__growth-buddy{position:absolute;top:-78px;right:0;width:120px;height:120px;pointer-events:none;background:transparent}
.wb-growth-buddy{font-size:60px;text-align:center;color:#6986dc}.wb-home-route__footer{height:37px;flex:none;text-align:center;padding:8px;font-size:12px}
</style><body data-platform="windows" data-application-name="workbuddy"><div class=codebuddy-menubar style="position:absolute;top:0;width:100%;height:30px;background:#fff">文件　编辑　窗口</div><div id=root><div class=layout-window-frame>
<aside class=layout-window-frame__nav data-view-id=sidebar style="width:298px;left:0px"><div class=conversation-sidebar style="width:298px"><div class=conversation-list style="width:298px"><div class=conversation-list-header><div class=conversation-list-brand-block style="display:flex;flex-direction:column"><div class=conversation-list-brand-line><span class=logo-workbuddy-title>WorkBuddy</span></div><span id=version style="font-size:10px">5.13.2</span></div></div><button class="conversation-list-tab-button active">新建任务</button><button class=conversation-list-tab-button>定时任务</button></div></div></aside>
<div class=layout-window-frame__body data-view-id=main-content style="width:calc(100% - 298px);left:298px"><div class=layout-window-frame__content><div class=layout-window-frame__row><div class=layout-window-frame__main><div class=layout-window-frame__outlet><div style="display:contents"><main class=wb-home-route><div class=route-top></div><div class=wb-home-route__body><div class="wb-home-page wb-home-page--no-scene-tabs wb-home-page--entered"><div class=wb-home-page__main-content><header class=wb-home-header><div class=wb-home-header__title-wrap><h1 class=wb-home-header__title><span>我们要构建什么？</span></h1></div></header><section class=wb-home-composer><div class=wb-home-recommend-transition>推荐入口</div><div class=wb-home-composer__input-slot><div class=wb-home-route__input-wrap><div class=wb-home-route__growth-buddy><div class=wb-growth-buddy>✧</div></div><div class=wb-home-route__input><div class="cr-theme cr-input-box"><div class=cr-input-box__main><div class=cr-input-container-wrapper><div class=cr-input-container><div class=cr-input-editor-wrapper><textarea id=prompt readonly placeholder="随心输入"></textarea></div><div class=cr-input-toolbar><div class=cr-input-toolbar__left><button id=upload class=cr-add-menu__trigger aria-label="添加附件">＋</button></div><div class=cr-input-toolbar__right><button id=model>模型</button><button id=send>发送</button></div></div></div></div><div class="cr-input-footer cr-input-footer--single-line"><div class=cr-input-footer__items><button class=cr-input-footer-item id=workspace>工作目录</button><button id=permission class="cr-input-footer-item cr-permission-setting" aria-label="权限模式">帮我批准</button></div></div></div></div></div></div></div><div class=wb-home-composer__below-input>其他推荐</div></section></div></div></div><footer class=wb-home-route__footer>免责声明</footer></main></div></div></div></div></div></div></div></div><script>window.sends=0;window.approvalClicks=0;document.querySelector('#send').onclick=()=>window.sends++;document.querySelector('#permission').onclick=()=>window.approvalClicks++;</script>'''
def check(label,ok,details=""):
 assert ok,f"{label}: {details}"
 print("PASS",label,details,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/tmp/chromium"),args=["--no-sandbox"])
 page=browser.new_page(viewport={"width":1206,"height":844})
 page.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
 page.goto("http://fixture.test/renderer/index.html")
 page.evaluate(source)
 page.evaluate("window.__anonbuddySkin.icon.setHidden(true)")
 def metrics():
  return page.evaluate('''()=>{const r=s=>{let a=document.querySelector(s).getBoundingClientRect();return {x:a.x,y:a.y,w:a.width,h:a.height,right:a.right,bottom:a.bottom}};return {nav:r('.layout-window-frame__nav'),list:r('.conversation-list'),main:r('.layout-window-frame__body'),body:r('.wb-home-route__body'),header:r('.wb-home-header'),title:r('.wb-home-header__title'),composer:r('.wb-home-composer'),input:r('.cr-input-container'),buddy:r('.wb-home-route__growth-buddy'),footer:r('.wb-home-route__footer')}}''')
 check("initial readonly empty editor retains host height",page.locator("#prompt").bounding_box()["height"]>=72)
 page.locator("#prompt").evaluate("e=>e.removeAttribute('readonly')")
 m=metrics();print(m)
 check("preserve host 298px sidebar and edge alignment",abs(m["nav"]["w"]-298)<1 and abs(m["list"]["right"]-m["main"]["x"])<1)
 check("compact 740px composer is centered on actual pane",abs(m["composer"]["w"]-740)<1 and abs(m["composer"]["x"]+m["composer"]["w"]/2-m["main"]["x"]-m["main"]["w"]/2)<1)
 check("composer at body bottom above footer",abs(m["body"]["bottom"]-m["composer"]["bottom"]-14)<2,m)
 check("header above composer and centered",m["header"]["bottom"]<=m["composer"]["y"] and abs(m["title"]["x"]+m["title"]["w"]/2-m["main"]["x"]-m["main"]["w"]/2)<2,m)
 check("native input opaque and not blurred",page.locator(".cr-input-container").evaluate("e=>getComputedStyle(e).backgroundColor")== "rgb(255, 255, 255)" and page.locator(".cr-input-container").evaluate("e=>getComputedStyle(e).backdropFilter")=="none")
 check("only recommendation display suppressed",page.locator(".wb-home-recommend-transition").evaluate("e=>getComputedStyle(e).display")=="none" and page.locator(".wb-home-composer__below-input").evaluate("e=>getComputedStyle(e).display")=="none")
 page.wait_for_function("window.__anonbuddySkin.settings.composerPermissionStatus()==='moved'")
 a=page.locator("#upload").bounding_box();b=page.locator("#permission").bounding_box()
 check("genuine permission control is adjacent to plus",abs(b["x"]-(a["x"]+a["width"]+12))<2 and page.evaluate("window.approvalClicks")==0)
 check("footer permission stays in original React parent but old slot removed",page.locator("#permission").evaluate("e=>e.parentElement.classList.contains('cr-input-footer__items')&&getComputedStyle(e).position==='absolute'"))
 page.locator("#permission").click();check("click is the native permission handler",page.evaluate("window.approvalClicks")==1)
 check("workspace native footer remains visible",page.locator("#workspace").is_visible())

 check("native editor height retained",m["input"]["h"]>=120,m["input"])
 colors=[page.locator(sel).evaluate("e=>getComputedStyle(e).backgroundColor") for sel in [".codebuddy-menubar",".layout-window-frame__nav"]];check("menubar and sidebar background match",colors[0]==colors[1],colors)
 page.locator("#prompt").fill("local fixture");page.locator("#send").click();check("native input and send click retained",page.evaluate("window.sends")==1 and page.locator("#prompt").input_value()=="local fixture")
 page.wait_for_timeout(200)
 check("typing short text does not resize composer",abs(metrics()["input"]["h"]-m["input"]["h"])<1)
 page.locator("#prompt").fill("第一行\n第二行")
 page.locator(".cr-input-editor-wrapper").evaluate("e=>e.style.minHeight='140px'")
 check("native host can expand long input",metrics()["input"]["h"]>m["input"]["h"] and page.locator("#prompt").input_value()=="第一行\n第二行")
 page.locator(".cr-input-editor-wrapper").evaluate("e=>e.style.removeProperty('min-height')")
 page.locator("#prompt").fill("");page.locator("#prompt").blur()
 check("clearing input returns same native height",abs(metrics()["input"]["h"]-m["input"]["h"])<1)
 page.evaluate("window.__anonbuddySkin.copy.setLogoEnabled(true)")
 check("optional logo contains official mark and wordmark",page.locator("[data-anonbuddy-workbuddy-logo] svg").count()==2)
 brand=page.locator("[data-anonbuddy-workbuddy-logo]").bounding_box();version=page.locator("#version").bounding_box();row=page.locator(".conversation-list-brand-block").bounding_box()
 check("version right aligned and vertically centered",abs(version["x"]+version["width"]-row["x"]-row["width"])<2 and abs(version["y"]+version["height"]/2-brand["y"]-brand["height"]/2)<2)
 check("native toolbar button spacing restored",page.locator(".cr-input-toolbar__right").evaluate("e=>getComputedStyle(e).columnGap")=="12px")

 # Regression: native 5.13 shells may retain minimum widths, content-box
 # sizing and vertical margins when the Codex layout replaces their geometry.
 page.add_style_tag(content="""
   .wb-home-route__body {width:100%;box-sizing:content-box;padding:0 12px}
   .wb-home-page {min-width:920px;box-sizing:content-box}
   .wb-home-page__main-content {min-width:920px;margin-block:32px;box-sizing:content-box}
 """)
 def overflow():
  return page.locator(".wb-home-route__body").evaluate("e=>({w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight,x:getComputedStyle(e).overflowX,y:getComputedStyle(e).overflowY})")
 o=overflow();check("normal homepage has no horizontal or vertical overflow",o["sw"]<=o["w"]+1 and o["sh"]<=o["h"]+1,o)
 m=metrics();check("scrollport stays inside actual content pane",abs(m["body"]["right"]-m["main"]["right"])<1 and abs(m["body"]["x"]-m["main"]["x"])<1,m["body"])
 # User screenshot has a wider sidebar. The layout must follow the host split.
 page.evaluate("""()=>{const n=document.querySelector('.layout-window-frame__nav'),s=document.querySelector('.conversation-sidebar'),l=document.querySelector('.conversation-list'),b=document.querySelector('.layout-window-frame__body');for(const e of [n,s,l])e.style.width='318px';b.style.left='318px';b.style.width='calc(100% - 318px)'}""")
 o=overflow();check("1206x844 with 318px sidebar has no scroll overflow",o["sw"]==o["w"] and o["sh"]==o["h"],o)
 page.locator(".cr-input-editor-wrapper").evaluate("e=>e.style.minHeight='850px'")
 o=overflow();check("long draft can genuinely scroll vertically without horizontal overflow",o["sh"]>o["h"] and o["sw"]==o["w"] and o["y"]=="auto",o)
 page.locator(".wb-home-route__body").evaluate("e=>e.scrollTop=e.scrollHeight")
 check("native composer footer can be reached",page.locator("#workspace").evaluate("e=>e.getBoundingClientRect().bottom<=document.querySelector('.wb-home-route__body').getBoundingClientRect().bottom"))
 page.locator(".cr-input-editor-wrapper").evaluate("e=>e.style.removeProperty('min-height')")
 o=overflow();check("clearing long draft removes overflow again",o["sh"]==o["h"] and o["sw"]==o["w"],o)
 page.screenshot(path=str(repo.parent/"codex-513-compact-height-fixture.png"))
 # Host resizer keeps widths coupled. The theme must not interfere.
 page.evaluate('''()=>{const n=document.querySelector('.layout-window-frame__nav'),s=document.querySelector('.conversation-sidebar'),l=document.querySelector('.conversation-list'),b=document.querySelector('.layout-window-frame__body');for(const e of [n,s,l])e.style.width='340px';b.style.left='340px';b.style.width='calc(100% - 340px)'}''')
 m=metrics();check("host resize stays aligned",m["nav"]["w"]==340 and m["main"]["x"]==340 and m["list"]["right"]==340)
 page.wait_for_function("()=>{let a=document.querySelector('#upload').getBoundingClientRect(),b=document.querySelector('#permission').getBoundingClientRect();return Math.abs(b.left-a.right-12)<2}")
 check("permission follows sidebar resizing",True)
 page.set_viewport_size({"width":950,"height":550});m=metrics();check("short viewport no overlap",m["header"]["bottom"]<=m["composer"]["y"] and m["input"]["right"]<=m["main"]["right"],m)
 page.evaluate("window.__anonbuddySkin.copy.setLogoEnabled(false)")
 check("disabling logo restores native version layout",not page.locator("[data-anonbuddy-brand-layout]").count())
 page.evaluate("window.__anonbuddySkin.clearTheme()")
 page.wait_for_function("!document.querySelector('[data-anonbuddy-permission-offset]')")
 check("permission position restored on native theme",page.locator("#permission").evaluate("e=>!e.hasAttribute('data-anonbuddy-permission-offset')&&getComputedStyle(e).position!=='absolute'"))
 check("native recommendations restored",page.locator(".wb-home-composer__below-input").evaluate("e=>getComputedStyle(e).display")!="none")
 page.evaluate("document.querySelector('#permission').remove();window.__anonbuddySkin.setTheme('codex-minimal')")
 page.wait_for_function("window.__anonbuddySkin.settings.composerPermissionStatus()==='native-control-unavailable'")
 check("missing native control does not invent a permission button",page.locator("[data-anonbuddy-permission-offset]").count()==0)
 # Chat and sidebar use their own native scrollports.
 page.evaluate("""()=>{const list=document.querySelector('.conversation-list');list.style.overflowY='auto';list.insertAdjacentHTML('beforeend','<div style="min-height:2000px">sidebar history</div>');document.querySelector('.wb-home-route').outerHTML='<section class="chat-scroll" style="height:100%;overflow:auto"><div style="height:2000px">chat history</div></section>'}""")
 for selector in [".conversation-list",".chat-scroll"]:
  check(selector+" still scrolls",page.locator(selector).evaluate("e=>{e.scrollTop=50;return e.scrollTop===50&&e.scrollHeight>e.clientHeight}"))
 browser.close()
