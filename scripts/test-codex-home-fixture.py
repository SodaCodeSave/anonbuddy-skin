"""Real Chromium with representative WorkBuddy homepage markup and actual theme loader. No actual actions sent."""
import base64, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
source=subprocess.check_output(["node","--input-type=module","-e",'''
import {buildSkinMenuScript} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
import {listThemes} from './src/theme-store.mjs';
import {loadTheme} from './src/theme-schema.mjs';
import {readFileSync} from 'node:fs';
const entries=[];
for (const theme of await listThemes({roots:['themes']})) {
 const loaded=await loadTheme(theme.path), m=loaded.manifest;
 const mime=m.hero.endsWith('.webp')?'webp':m.hero.endsWith('.png')?'png':'jpeg';
 entries.push({...m,accent:m.colors.accent,surface:m.colors.surface,css:buildSkinCss({theme:m,heroDataUrl:'data:image/'+mime+';base64,'+readFileSync(loaded.heroPath).toString('base64')})});
}
console.log(buildSkinMenuScript({entries,activeId:'codex-minimal',styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu'}));
'''],cwd=repo,text=True)
markup="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body,#root{width:100%;height:100%;margin:0;overflow:hidden}
body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#20242b;background:#fff}
.workbuddy-menubar-container{height:36px;display:flex;align-items:center;gap:22px;padding:0 16px;background:#f6f8fa;color:#5d6571;border-bottom:1px solid #e7eaee}
.teams-container{display:flex;height:calc(100% - 36px);min-height:0}
[data-view-id=sidebar]{flex:0 0 240px;width:240px;min-width:0;overflow:auto;background:#f5f6f8;border-right:1px solid #e5e7eb;padding:12px}
[data-view-id=main-content]{position:relative;flex:1;min-width:0;min-height:0;height:100%;overflow:hidden;background:#fff}
.logo-workbuddy-title{display:block;font-weight:600;font-size:18px;margin:2px 0 20px}
.conversation-list-tab-button{display:block;width:100%;text-align:left;border:0;border-radius:9px;padding:9px 10px;background:transparent;color:inherit;font:inherit}
.conversation-list-tab-button.active{background:#e8ebef}
.sidebar-section-title{margin:24px 0 6px;color:#858c96;font-size:12px}
.wb-home-route,.wb-home-route__body,.wb-home-page,.wb-home-page__main-content{position:relative;width:100%;height:100%;min-height:0}
.wb-home-route{overflow:hidden}.wb-home-page__main-content{overflow:hidden}
.wb-home-header{display:block}.wb-home-header__title-wrap{margin:0}.wb-home-header__title{margin:0;font-size:26px;line-height:1.3;font-style:italic;font-weight:500}
.wb-home-input-slot{width:min(740px,calc(100% - 40px));margin:0 auto}
.fixture-workspace-row{display:flex;align-items:center;gap:20px;height:40px;padding:0 14px;background:#f5f6f7;color:#636c77;border-radius:16px 16px 0 0;margin-inline:14px}
.cr-input-container{position:relative;width:100%;min-height:104px;padding:14px 16px;background:#f3f4f6;border-radius:18px;display:flex;flex-direction:column;justify-content:space-between}
#prompt{width:100%;min-height:42px;resize:none;border:0;outline:0;background:transparent;font:14px system-ui;color:#20242b}
.cr-input-toolbar__right{display:flex;align-items:center;justify-content:flex-end;gap:10px;background:transparent}
button,select{font:inherit;color:inherit;cursor:pointer}.fixture-control{border:0;background:transparent;padding:6px 8px;border-radius:8px}
.fixture-control:hover{background:#e8ebef}.fixture-send{width:32px;height:32px;border:0;border-radius:50%;background:#3b6fca;color:white}
.conversation-shell{height:100%;display:flex;flex-direction:column}.chat-message-list{flex:1;padding:24px}.chat-composer{position:static!important;width:740px;max-width:calc(100% - 40px);margin:0 auto 14px}
.chat-composer .cr-input-container{min-height:104px}
@media(max-width:700px){[data-view-id=sidebar]{flex:0 0 56px;width:56px;padding:6px}.nav-label{display:none}.logo-workbuddy-title{font-size:10px;overflow:hidden}.fixture-workspace-row{gap:2px;padding:2px;margin-inline:8px}}
</style><body data-platform="windows" data-application-name="workbuddy"><div id="root">
<div class="workbuddy-menubar-container"><span>文件</span><span>编辑</span><span>视图</span><span>帮助</span></div>
<div class="teams-container">
  <aside data-view-id="sidebar"><span class="logo-workbuddy-title">WorkBuddy</span>
    <button class="conversation-list-tab-button active" id="new-chat">✎ <span class="nav-label">新建任务</span></button>
    <button class="conversation-list-tab-button" id="assistant">♙ <span class="nav-label">助理</span></button>
    <button class="conversation-list-tab-button" id="skills">⌘ <span class="nav-label">专家技能连接器</span></button>
    <button class="conversation-list-tab-button" id="files">▣ <span class="nav-label">资料空间</span></button>
    <button class="conversation-list-tab-button">◷ <span class="nav-label">定时任务</span></button>
    <div class="sidebar-section-title">项目</div><button class="conversation-list-tab-button">▱ <span class="nav-label">示例工作区</span></button>
  </aside>
  <main data-view-id="main-content"><div class="wb-home-route"><div class="wb-home-route__body"><div class="wb-home-page"><div class="wb-home-page__main-content">
    <header class="wb-home-header"><div class="wb-home-header__title-wrap"><h1 class="wb-home-header__title"><span>我们要构建什么？</span></h1></div></header>
    <section class="wb-home-input-slot">
      <div class="fixture-workspace-row"><button class="fixture-control" id="workspace">▱ 此计算机</button><button class="fixture-control" id="permissions">◉ 工作区权限</button></div>
      <div class="cr-input-container"><textarea id="prompt" placeholder="随心输入"></textarea>
        <div class="cr-input-toolbar__right"><button class="fixture-control" id="upload">＋ 上传</button>
          <button class="fixture-control" id="model-picker">模型选择 ▾</button><button class="fixture-send" id="send" aria-label="发送">↑</button></div>
      </div>
    </section>
  </div></div></div></div></main>
</div></div><script>window.fixtureCalls={send:0,upload:0,model:0,workspace:0,permissions:0};
for(const [id,key] of [['send','send'],['upload','upload'],['model-picker','model'],['workspace','workspace'],['permissions','permissions']])document.getElementById(id).addEventListener('click',()=>window.fixtureCalls[key]++);
</script></body></html>"""
out=repo.parent
def check(label,condition,detail=""):
    assert condition,f"{label}: {detail}"
    print("PASS",label,detail,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    context=browser.new_context(viewport={"width":1280,"height":804},device_scale_factor=1)
    context.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
    page=context.new_page();errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto("http://fixture.test/app");page.evaluate(source)
    page.evaluate("window.__anonbuddySkin.icon.setHidden(true)")
    def metrics():
        return page.evaluate("""() => {const q=s=>document.querySelector(s), rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};return {sidebar:rect(q('[data-view-id=sidebar]')),main:rect(q('[data-view-id=main-content]')),header:rect(q('.wb-home-header')),title:rect(q('.wb-home-header__title')),slot:rect(q('.wb-home-input-slot')),titleFont:getComputedStyle(q('.wb-home-header__title')).fontStyle,bg:getComputedStyle(q('.wb-home-route')).backgroundColor,theme:document.documentElement.dataset.anonbuddySkin??null};}""")
    m=metrics()
    check("actual new theme selected",m["theme"]=="codex-minimal",str(m))
    check("desktop sidebar 260px",abs(m["sidebar"]["width"]-260)<1)
    check("white welcome background",m["bg"]=="rgb(255, 255, 255)")
    check("composer width 740px",abs(m["slot"]["width"]-740)<1)
    check("composer center",abs(m["slot"]["x"]+m["slot"]["width"]/2-m["main"]["x"]-m["main"]["width"]/2)<1)
    check("composer bottom 14px",abs(804-m["slot"]["bottom"]-14)<2,str(m["slot"]))
    check("header centered with normal font",abs(m["header"]["x"]+m["header"]["width"]/2-m["main"]["x"]-m["main"]["width"]/2)<1 and m["titleFont"]=="normal")
    check("native nav controls remain",page.locator("#assistant").count()==1 and page.locator("#skills").count()==1)
    page.evaluate("window.fixtureRefs = Object.fromEntries(['prompt','upload','send','model-picker','workspace','permissions'].map(id=>[id,document.getElementById(id)]))")
    page.locator("#prompt").fill("本地测试，不发送消息")
    for key in ["upload","model-picker","workspace","permissions","send"]:page.locator("#"+key).click()
    check("native controls respond",page.evaluate("window.fixtureCalls")==dict(send=1,upload=1,model=1,workspace=1,permissions=1))
    check("native DOM intact",page.evaluate("Object.entries(window.fixtureRefs).every(([id,node])=>node===document.getElementById(id))"))
    check("typing preserved",page.locator("#prompt").input_value()=="本地测试，不发送消息")
    page.locator("#prompt").fill("")
    page.locator("#prompt").blur()
    page.screenshot(path=str(out/"codex-minimal-fixture-1280x804.png"))
    page.evaluate("window.__anonbuddySkin.setTheme('aisu')")
    page.wait_for_function("document.documentElement.dataset.anonbuddySkin==='aisu'")
    check("theme switch restores original sidebar",abs(metrics()["sidebar"]["width"]-240)<1)
    check("theme switch restores input flow",page.locator(".wb-home-input-slot").evaluate("e=>getComputedStyle(e).position")=="static")
    page.evaluate("window.__anonbuddySkin.setTheme('codex-minimal')")
    page.wait_for_function("document.documentElement.dataset.anonbuddySkin==='codex-minimal'")
    page.evaluate("""()=>{document.querySelector('[data-view-id=main-content]').innerHTML='<section class="conversation-shell"><div class="chat-message-list">示例会话内容</div><div class="chat-composer"><div class="cr-input-container"><textarea id="chat-prompt"></textarea><div class="cr-input-toolbar__right"><button id="chat-send">发送</button></div></div></div></section>'}""")
    check("chat composer remains normal",page.locator(".chat-composer").evaluate("e=>getComputedStyle(e).position")=="static")
    check("chat uses clear white Codex surface",page.locator(".conversation-shell").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)" and page.locator("#anonbuddy-skin-bg").evaluate("e=>getComputedStyle(e).display")=="none")
    page.locator("#chat-prompt").fill("local fixture")
    check("chat input works",page.locator("#chat-prompt").input_value()=="local fixture")
    page.evaluate("window.__anonbuddySkin.clearTheme()")
    page.wait_for_function("!document.documentElement.dataset.anonbuddySkin")
    check("clear time removes theme marker",not page.evaluate("document.documentElement.dataset.anonbuddySkin"))
    page.set_viewport_size({"width":390,"height":650});page.reload();page.evaluate(source)
    check("narrow composer fits",metrics()["slot"]["right"]<=metrics()["main"]["right"]+1 and metrics()["slot"]["width"]<334 and not page.evaluate("document.documentElement.scrollWidth>innerWidth"),str(metrics()))
    page.screenshot(path=str(out/"codex-minimal-fixture-390x650.png"))
    check("no page errors",not errors," | ".join(errors))
    browser.close()
