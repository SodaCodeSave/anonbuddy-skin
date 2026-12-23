"""Compare two simulated host settings implementations. No real WorkBuddy or credentials."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
generator="""import{buildSkinMenuScript}from'./src/skin-menu.mjs';console.log(buildSkinMenuScript({entries:[{id:'fixture',name:'Fixture',css:''}],activeId:null,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu',version:'1.0.10',repo:'https://github.com/SodaCodeSave/anonbuddy-skin'}));"""
source=subprocess.check_output(["node","--input-type=module","-e",generator],cwd=repo,text=True)
versions=[
 {"title":"settings-section-title","card":"settings-group-card","row":"settings-row","name":"settings-row-title","desc":"settings-row-description",
  "input":"wb-input","button":"wb-button","primary":"wb-button-primary","switch":"wb-switch","thumb":"wb-switch-thumb","range":"wb-slider"},
 {"title":"PreferenceSection_heading__B7","card":"PreferenceSection_card__B7","row":"PreferenceRow_root__B7","name":"PreferenceRow_title__B7","desc":"PreferenceRow_description__B7",
  "input":"WbInput_root__B7","button":"WbButton_root__B7","primary":"WbButton_primary__B7","switch":"WbSwitch_root__B7","thumb":"WbSwitch_thumb__B7","range":"WbSlider_root__B7"},
]
def check(label,condition):
 assert condition,label
 print("PASS",label,flush=True)
def host_markup(c):
 return f"""<div class="settings-modal__header">原生常规</div><div class="settings-modal__panel" id="native-panel" style="display:grid">
  <h3 class="{c['title']}">常规</h3><div class="{c['card']}">
    <div class="{c['row']}" id="native-row"><div><div class="{c['name']}">PRIVATE_NATIVE_TITLE</div><div class="{c['desc']}">PRIVATE_NATIVE_DESCRIPTION</div></div>
     <button class="{c['switch']}" role="switch" aria-checked="true" data-action="native-sensitive" onclick="window.nativeClicks++"><span class="{c['thumb']}"></span></button></div>
    <div class="{c['row']}"><div><div class="{c['name']}">旧原生开关</div></div><button class="{c['switch']}" role="switch" aria-checked="false" onclick="window.nativeClicks++"><span class="{c['thumb']}"></span></button></div>
    <div class="{c['row']}"><div><div class="{c['name']}">原生输入</div></div><input class="{c['input']}" id="native-secret-input" name="secret-key" type="text" value="PRIVATE_NATIVE_VALUE"/></div>
    <div class="{c['row']}"><div><div class="{c['name']}">原生滑块</div></div><input class="{c['range']}" type="range" value="77"/></div>
    <div class="{c['row']}"><div><div class="{c['name']}">原生操作</div></div><button class="{c['button']}" onclick="window.nativeClicks++">恢复</button><button class="{c['primary']}" onclick="window.nativeClicks++">保存</button></div>
    <div class="{c['row']}"><button class="wb-button-danger" onclick="window.nativeClicks++">不应匹配删除按钮</button></div>
  </div></div>"""
def styling(c):
 return f"""
.{c['title']}{{font-size:12px;font-weight:600;color:var(--host-muted);line-height:18px}}
.{c['card']}{{background:var(--host-card);border:1px solid var(--host-border);border-radius:16px}}
.{c['row']}{{display:flex;align-items:center;justify-content:space-between;gap:9px;padding:9px 17px;min-height:40px;border-bottom:1px solid var(--host-border);font-size:13px}}
.{c['name']}{{font-size:14px;font-weight:600;line-height:20px;color:var(--host-text)}}
.{c['desc']}{{font-size:11px;line-height:16px;color:var(--host-muted)}}
.{c['input']}{{height:32px;padding:5px 10px;border:1px solid var(--host-border);border-radius:9px;background:var(--host-input);font-size:13px;color:var(--host-text)}}
.{c['button']}{{height:29px;padding:4px 12px;border:1px solid var(--host-border);border-radius:7px;background:var(--host-input);color:var(--host-text);font-size:12px}}
.{c['primary']}{{height:29px;padding:4px 12px;border:0;border-radius:7px;background:var(--host-accent);color:white;font-size:12px}}
.{c['switch']}{{width:42px;height:24px;padding:0;position:relative;border:0;border-radius:12px;background:#a9afb4;cursor:pointer}}
.{c['switch']}[aria-checked=true]{{background:var(--host-accent)}}
.{c['thumb']}{{width:20px;height:20px;border-radius:50%;background:white;position:absolute;top:2px;left:2px}}
.{c['switch']}[aria-checked=true] .{c['thumb']}{{transform:translateX(18px)}}
.{c['range']}{{height:22px;accent-color:var(--host-accent)}}
"""
def markup(c):
 return """<!doctype html><html lang=zh-CN><meta charset=utf-8><style>
*{box-sizing:border-box}body{margin:0;font:13px system-ui;color:var(--host-text);--host-card:#fdfdfd;--host-text:#283941;--host-muted:#667781;--host-input:#eef3f5;--host-border:#d5dfe2;--host-accent:#087f89}
body.dark{--host-card:#303944;--host-text:#eef2f5;--host-muted:#a5b4bc;--host-input:#36434d;--host-border:#54616b;--host-accent:#3e9fb2}
.settings-modal{display:flex;position:fixed;inset:0;background:#f5f5f5}.settings-navigation{width:213px;flex:none;padding:16px 12px;background:#f0f0f0;border-right:1px solid #e8e8e8}
.settings-navigation__group{margin:14px 0}.settings-navigation__group-title{font-size:12px;color:#777;padding:6px 10px}
.settings-navigation__item{border:0;text-align:left;background:transparent;color:inherit;padding:10px;display:flex;align-items:center;gap:10px;width:100%;border-radius:8px;font:13px system-ui;cursor:pointer}
.settings-navigation__item--active{background:#e1e5e5;font-weight:600}.settings-modal__content{min-width:0;flex:1;height:100%;overflow:hidden;background:#f5f5f5}
.settings-modal__header{padding:16px 18px 8px;font-weight:600;font-size:16px;color:var(--host-text)}.settings-modal__panel{padding:0 18px 18px}
body.dark .settings-modal,body.dark .settings-modal__content{background:#222b31}body.dark .settings-navigation{background:#293237;border-color:#39454b}body.dark .settings-navigation__item--active{background:#414d54}
"""+styling(c)+"""</style><body data-platform=windows data-application-name=workbuddy><div id=root><div class=settings-modal><div class=settings-navigation><div class=settings-navigation__group><div class=settings-navigation__group-title>设置</div><button class="settings-navigation__item settings-navigation__item--active" id=native>常规设置</button></div></div><div class=settings-modal__content>"""+host_markup(c)+"""</div></div></div><script>window.nativeClicks=0;document.querySelector('.settings-modal__content').addEventListener('click',e=>{if(e.target.closest('[data-action]'))window.nativeClicks++});</script></body></html>"""
out=Path(os.environ.get("PREVIEW_DIR",str(repo.parent)))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
 for index,c in enumerate(versions):
  ctx=browser.new_context(viewport={"width":898,"height":678})
  ctx.route("http://fixture.test/**",lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup(c)))
  page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto("http://fixture.test/renderer/index.html?windowKind=settings")
  page.screenshot(path=str(out/f"anonbuddy-native-host-{index+1}.png"))
  baseline=page.locator("#native-panel").inner_html()
  page.evaluate("""()=>{window.hostStyleReads=0;const real=window.getComputedStyle;window.getComputedStyle=function(el,...args){if(el?.closest?.('.settings-modal__content,.settings-navigation')&&!el.closest('[data-wb-plugin-pane],.wb-p-nav-group'))window.hostStyleReads++;return real.call(window,el,...args)}}""")
  page.evaluate(source)
  page.locator("#anonbuddy-skin-menu-custom-entry").click()
  prefix=f"宿主 {index+1} "
  check(prefix+"无原生样式采样或诊断入口",page.evaluate("window.hostStyleReads===0&&typeof window.__anonbuddySkin.settings.nativeAppearance==='undefined'") and page.locator("[data-wb-native-role],[data-wb-native-match],[data-wb-native-diagnostic]").count()==0)
  check(prefix+"未复制宿主卡片行输入类",page.locator(f'#anonbuddy-skin-menu-settings-pane .{c["card"]},#anonbuddy-skin-menu-settings-pane .{c["row"]},#anonbuddy-skin-menu-settings-pane .{c["input"]}').count()==0 and page.locator("[data-wb-copy=brand]").count()==1)
  check(prefix+"自制亮色输入和行独立",page.locator("[data-wb-copy=brand]").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 241, 247)" and page.locator(".wb-p-setting-row").first.evaluate("e=>getComputedStyle(e).paddingLeft")=="12px")
  check(prefix+"不复制原生值、ID、事件或敏感文本",page.locator('#anonbuddy-skin-menu-settings-pane [name=secret-key]').count()==0 and page.locator('#anonbuddy-skin-menu-settings-pane [data-action]').count()==0 and "PRIVATE_NATIVE" not in page.locator('#anonbuddy-skin-menu-settings-pane').inner_text())
  page.locator("[data-wb-copy=brand]").fill("My plugin");page.locator("[data-wb-copy-save]").click()
  page.locator("[data-wb-settings-tab=interface]").click()
  check(prefix+"独立开关尺寸和状态",page.locator("[data-wb-nav-hidden=assistant]").evaluate("e=>getComputedStyle(e).width")=="36px" and not page.locator("[data-wb-nav-hidden=assistant]").is_checked())
  page.locator("[data-wb-nav-hidden=assistant]").check()
  check(prefix+"插件交互不触发宿主操作、原生表单不修改",page.evaluate("window.nativeClicks")==0 and page.locator("#native-secret-input").input_value()=="PRIVATE_NATIVE_VALUE" and page.locator("#native-panel").inner_html()==baseline)
  page.locator("[data-wb-settings-tab=home]").click()
  page.screenshot(path=str(out/f"anonbuddy-self-contained-{index+1}-light.png"))
  page.evaluate("document.body.classList.add('dark')")
  check(prefix+"宿主深色类不改变自制组件主题",page.locator("[data-wb-copy=brand]").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 241, 247)")
  page.emulate_media(color_scheme="dark")
  page.wait_for_function("getComputedStyle(document.querySelector('[data-wb-copy=brand]')).backgroundColor==='rgb(53, 50, 63)'")
  check(prefix+"系统媒体深色动态切换",page.locator("[data-wb-copy=brand]").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(53, 50, 63)")
  page.screenshot(path=str(out/f"anonbuddy-self-contained-{index+1}-dark.png"))
  nxt=versions[1-index]
  page.evaluate("(css)=>{const s=document.createElement('style');s.textContent=css;document.head.append(s)}",styling(nxt))
  page.evaluate("(html)=>{document.querySelector('#native-panel').outerHTML=html}",host_markup(nxt).split('</div>',1)[1])
  page.wait_for_function("document.querySelector('#native-panel').style.display==='none'")
  check(prefix+"宿主重挂载不采样或复制新类且原生状态不被改写",not page.locator("[data-wb-copy=brand]").evaluate("(e,cls)=>e.classList.contains(cls)",nxt["input"]) and page.evaluate("window.hostStyleReads===0"))
  page.locator("#native").click()
  check(prefix+"返回原生面板恢复原始 display",page.locator("#native-panel").evaluate("e=>e.style.display")=="grid")
  page.locator("#native-panel").evaluate("e=>e.style.setProperty('display','grid','important')")
  page.locator("#anonbuddy-skin-menu-custom-entry").click()
  page.locator("#native").click()
  check(prefix+"原生 display 优先级完整恢复",page.locator("#native-panel").evaluate("e=>e.style.getPropertyPriority('display')")=="important" and page.locator("#native-panel").evaluate("e=>e.style.display")=="grid")
  page.locator("#anonbuddy-skin-menu-settings-entry").click();page.evaluate(source)
  check(prefix+"重新注入仅一个插件面板/导航入口",page.locator("#anonbuddy-skin-menu-custom-entry").count()==1 and page.locator("#anonbuddy-skin-menu-settings-entry").count()==1)
  page.locator("#anonbuddy-skin-menu-custom-entry").click();page.evaluate("window.__anonbuddySkin.dispose()")
  check(prefix+"停用恢复宿主面板且无脚本错误",page.locator("#native-panel").evaluate("e=>e.style.display")=="grid" and page.locator("#anonbuddy-skin-menu-custom-entry").count()==0 and not errors)
  ctx.close()
 browser.close()
