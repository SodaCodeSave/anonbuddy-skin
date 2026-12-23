"""Chromium fixtures for CN/Intl renderer UI; requires Python Playwright, Node, Chromium."""
import html
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

repo=Path(__file__).resolve().parents[1]
source=subprocess.check_output(["node","--input-type=module","-e","""
import {buildSkinMenuScript} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
const css=buildSkinCss({theme:{id:'fixture'},heroDataUrl:'data:image/png;base64,AAAA'});
console.log(buildSkinMenuScript({entries:[{id:'fixture',css,name:'Fixture'}],activeId:null,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu'}));
"""],cwd=repo,text=True)
ids=["assistant","expert","skills","connectors","library","discover","scheduled","discover-apps"]
cn=["助理Beta","专家","技能","连接器","资料库","发现","定时任务","发现应用"]
intl=["Assistant Beta","Experts","Skills","Connectors","Library","Discover","Scheduled Tasks","Discover Apps"]
def check(name, result):
    assert result,name
    print("PASS",name,flush=True)

def markup(lang, labels, original, brand):
    buttons="".join(f'<button class="conversation-list-tab-button" id="nav-{key}">{html.escape(label)}</button>' for key,label in zip(ids,labels))
    return f"""<!doctype html><html lang="{lang}"><style>body{{margin:0}} .settings-modal__content{{height:620px;overflow:hidden}} .conversation-list-tab-button{{display:block}}</style>
<body data-platform="windows" data-application-name="workbuddy"><div id="root">
<div data-view-id="sidebar"><div class="conversation-list-header"><span class="logo-workbuddy-title" title="Native">{brand}</span>
{buttons}<button class="conversation-list-tab-button" id="new">New task</button><button class="conversation-list-tab-button" id="similar">{labels[0]} workspace</button><button class="conversation-list-tab-button" id="route-icon" data-route="skills" aria-label=""></button>
</div><div class="conversation-list-content"><button id="chat-matching" title="{labels[0]}">{labels[0]}</button></div></div>
<div data-view-id="main-content"><div class="wb-home-route"><div class="wb-home-header__title-wrap"><h1 class="wb-home-header__title"><span>{original}</span></h1></div><button id="home-discover">{labels[-1]}</button></div><div id="chat-body"><button>{labels[-1]}</button><h2>WorkBuddy AI</h2></div></div>
<div class="settings-modal"><div class="settings-navigation"><div class="settings-navigation__group"><div class="settings-navigation__group-title">Native</div><button class="settings-navigation__item" id="native-settings">Native</button></div></div><div class="settings-modal__content"><div class="settings-modal__header">Native header</div><div class="settings-modal__panel">Native panel</div></div></div></div></body></html>"""

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    for lang,labels,original,brand in [("zh-CN",cn,"WorkBuddy，我帮你","WorkBuddy AI"),("en",intl,"WorkBuddy, Ideas into reality","WorkBuddy")]:
        context=browser.new_context()
        context.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup(lang,labels,original,brand)))
        main=context.new_page(); child=context.new_page(); errors=[]
        for page in (main,child):
            page.on("pageerror",lambda error:errors.append(str(error)))
        main.goto("http://fixture.test/renderer/index.html");main.evaluate(source)
        child.goto("http://fixture.test/renderer/index.html?windowKind=settings");child.evaluate(source)
        prefix=lang+" "
        check(prefix+"默认原生各入口保留",all(main.locator("#nav-"+key).is_visible() for key in ids))
        check(prefix+"默认名称欢迎文字与逐字动画",main.locator(".logo-workbuddy-title").inner_text()=="ChihayaAnon AI" and main.locator(".wb-home-header__title > span > i").count()==6)
        entry=child.locator("#anonbuddy-skin-menu-settings-entry")
        check(prefix+"独立设置分组名与皮肤入口",entry.inner_text()=="皮肤" and child.locator("#anonbuddy-skin-menu-settings-group .wb-p-nav-title").inner_text()=="外观设置")
        check(prefix+"悬浮与导航图标均为 SVG", main.locator("#anonbuddy-skin-menu>button svg>path").count()==1 and entry.locator("svg>path").count()==1 and main.locator("#anonbuddy-skin-menu>button").first.evaluate("e=>getComputedStyle(e).backgroundImage")=="none")
        child.locator("#anonbuddy-skin-menu-custom-entry").click()
        child.locator("[data-wb-copy=brand]").fill("主人 AI")
        child.locator("[data-wb-copy=title]").fill("<星匣> Hello")
        child.locator("[data-wb-copy-save]").click()
        main.wait_for_function("document.querySelector('.logo-workbuddy-title').textContent==='主人 AI'")
        check(prefix+"设置页文字同步且纯文本显示",main.locator(".wb-home-header__title").inner_text()=="<星匣> Hello" and main.locator(".wb-home-header__title > span > i").count()==10 and main.locator("#chat-body h2").inner_text()=="WorkBuddy AI")
        logo=child.locator("[data-wb-workbuddy-logo]")
        check(prefix+"默认关闭图文标",not logo.is_checked() and main.locator("[data-anonbuddy-workbuddy-logo]").count()==0)
        main.evaluate("window.brandNode=document.querySelector('.logo-workbuddy-title');window.brandParent=window.brandNode.parentElement")
        logo.check()
        main.wait_for_function("document.querySelectorAll('[data-anonbuddy-workbuddy-logo] svg').length===2")
        check(prefix+"图文标跨窗口同步，保留宿主节点",main.evaluate("window.brandNode===document.querySelector('.logo-workbuddy-title')&&window.brandParent===window.brandNode.parentElement") and child.locator("[data-anonbuddy-workbuddy-logo]").count()==0)
        check(prefix+"字标与图标均走离线 SVG",main.locator("[data-anonbuddy-workbuddy-logo] svg").count()==2 and main.locator("[data-anonbuddy-workbuddy-logo] svg clipPath").count()>0)
        main.evaluate("(text)=>document.querySelector('.logo-workbuddy-title').textContent=text",brand)
        main.wait_for_function("document.querySelectorAll('[data-anonbuddy-workbuddy-logo] svg').length===2")
        check(prefix+"React 重写后 Logo 自动恢复",main.locator("[data-anonbuddy-workbuddy-logo]").count()==1)
        main.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(true)")
        main.wait_for_function("(s)=>document.querySelector('.logo-workbuddy-title').textContent===s",arg=brand)
        check(prefix+"一键还原移除 Logo 且保留偏好",main.locator("[data-anonbuddy-workbuddy-logo]").count()==0 and main.evaluate("localStorage.getItem('anonbuddySkinShowWorkBuddyLogo')")== "1")
        main.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(false)")
        main.wait_for_function("document.querySelectorAll('[data-anonbuddy-workbuddy-logo] svg').length===2")
        logo.uncheck()
        main.wait_for_function("document.querySelector('.logo-workbuddy-title').textContent==='主人 AI'")
        check(prefix+"关闭 Logo 恢复原自定义名称",main.locator("[data-anonbuddy-workbuddy-logo]").count()==0)
        child.locator("[data-wb-settings-tab=interface]").click()
        for key in ids:
            control="expert-tools" if key in ["expert","skills","connectors"] else key
            child.locator("[data-wb-nav-hidden="+control+"]").check()
            main.wait_for_function(f"getComputedStyle(document.querySelector('#nav-{key}')).display==='none'")
            check(prefix+"隐藏 "+key,not main.locator("#nav-"+key).is_visible())
        check(prefix+"独立发现应用入口、路由图标及非目标区域",not main.locator("#home-discover").is_visible() and not main.locator("#route-icon").is_visible() and main.locator("#chat-body button").is_visible() and main.locator("#chat-matching").is_visible() and main.locator("#similar").is_visible() and main.locator("#new").is_visible())
        # 动态节点重渲染: 观察器精确更新
        main.evaluate("(label)=>{ const old=document.querySelector('#nav-assistant'); const next=old.cloneNode();next.textContent=label;old.replaceWith(next);}",labels[0])
        main.wait_for_function("getComputedStyle(document.querySelector('#nav-assistant')).display==='none'")
        check(prefix+"切页动态重挂载保持隐藏",not main.locator("#nav-assistant").is_visible())
        main.reload();main.evaluate(source)
        check(prefix+"重启后仍保留用户文字和八项开关",main.locator(".logo-workbuddy-title").inner_text()=="主人 AI" and all(not main.locator("#nav-"+key).is_visible() for key in ids))
        main.evaluate(source)
        check(prefix+"重复注入不叠加导航或设置分组",main.locator("#anonbuddy-skin-menu-settings-group").count()==1 and main.locator(".logo-workbuddy-title").inner_text()=="主人 AI")
        child.locator("[data-wb-nav-hidden=discover]").uncheck()
        main.wait_for_function("getComputedStyle(document.querySelector('#nav-discover')).display!=='none'")
        check(prefix+"发现与发现应用独立恢复",main.locator("#nav-discover").is_visible() and not main.locator("#home-discover").is_visible())
        child.locator("[data-wb-nav-reset]").click()
        main.wait_for_function("getComputedStyle(document.querySelector('#nav-assistant')).display!=='none'")
        check(prefix+"全部功能入口恢复",all(main.locator("#nav-"+key).is_visible() for key in ids))
        child.locator("[data-wb-settings-tab=home]").click()
        child.locator("[data-wb-copy-reset]").click()
        main.wait_for_function("document.querySelector('.logo-workbuddy-title').textContent==='ChihayaAnon AI'")
        check(prefix+"恢复默认文字",main.locator(".wb-home-header__title").inner_text()=="探索未至之境")
        main.evaluate("window.__anonbuddySkin.copy.restore()")
        check(prefix+"停用插件恢复原生语言与 DOM",main.locator(".logo-workbuddy-title").inner_text()==brand and main.locator(".wb-home-header__title").inner_text()==original and main.locator(".wb-home-header__title i").count()==0)
        check(prefix+"无运行错误",not errors)
        context.close()
    browser.close()
