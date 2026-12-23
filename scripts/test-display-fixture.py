"""Independent Chromium fixture. Requires Python playwright + Chromium; no WorkBuddy or CDP."""
import json
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
source = subprocess.check_output(["node", "--input-type=module", "-e", """
import {buildSkinMenuScript, CSS_SENTINELS} from './src/skin-menu.mjs';
import {buildSkinCss} from './src/skin-css.mjs';
const hero = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
const css = buildSkinCss({ theme:{id:'fixture'}, heroDataUrl:hero });
const template = buildSkinCss({theme:{id:CSS_SENTINELS.id, colors:CSS_SENTINELS},heroDataUrl:CSS_SENTINELS.hero});
console.log(buildSkinMenuScript({ weItems:[{id:'fixture-wallpaper', title:'Fixture wallpaper',kind:'static',fileUrl:hero,heroUrl:hero}], entries:[{id:'fixture',css,name:'Fixture'}],activeId:null,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu',cssTemplate:template }));
"""], cwd=repo, text=True)
markup = """<!doctype html><style>html,body{margin:0} #root{height:240px;margin-top:var(--native-margin,0px)} .promo-banner{height:37px} .original{display:flex}.settings-modal__content{height:600px;overflow:hidden}.settings-modal__content > div{box-sizing:border-box}</style>
<body data-platform="windows" data-application-name="workbuddy"><div id="root">
<div id="page"><div class="promo-banner original" style="color:red">Promo</div><button aria-label="设置">Open settings</button><div class="guard"><input></div></div>
<div class="settings-modal"><div class="settings-navigation"><div class="settings-navigation__group"><div class="settings-navigation__group-title">功能</div><button class="settings-navigation__item">原生</button></div></div><div class="settings-modal__content"><div class="settings-modal__header"></div><div class="settings-modal__panel"></div></div></div>
</div></body>"""
def check(name, result):
    assert result, name
    print("PASS", name)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
    context = browser.new_context()
    context.route("http://fixture.test/**", lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=markup))
    main = context.new_page(); errors=[]
    main.on("pageerror", lambda err: errors.append(str(err)))
    main.goto("http://fixture.test/renderer/index.html")
    main.evaluate("document.body.style.setProperty('--native-margin','30px')")
    baseline=main.locator("#root").bounding_box()
    main.evaluate(source)
    main.evaluate("window.__anonbuddySkin.setTheme('fixture')")
    check("主窗口保留原生 30px 偏移及尺寸", main.locator("#root").bounding_box()==baseline)
    main.evaluate("window.__anonbuddySkin.we.apply('fixture-wallpaper')")
    main.wait_for_function("document.documentElement.dataset.anonbuddySkin==='we-fixture-wallpaper'")
    check("实际 WE 壁纸选择路径不改变原生位置尺寸", main.locator("#root").bounding_box()==baseline)
    check("WE 背景层仍固定定位", main.locator("#anonbuddy-skin-bg").evaluate("e=>getComputedStyle(e).position")=="fixed")
    main.evaluate("document.body.style.setProperty('--native-margin','0px')")
    check("无原生标题栏留白时不强加 30px", main.locator("#root").bounding_box()["y"]==0)
    check("主窗口悬浮球默认可见", main.locator("#anonbuddy-skin-menu").is_visible())
    child=context.new_page()
    child.on("pageerror", lambda err: errors.append(str(err)))
    child.goto("http://fixture.test/renderer/index.html?windowKind=settings")
    child.evaluate(source)
    child.evaluate("window.__anonbuddySkin.setTheme('fixture')")
    check("子窗口不铺背景且不加偏移", child.locator("#anonbuddy-skin-bg").count()==0 and child.locator("#root").bounding_box()["y"]==0)
    check("子窗口悬浮球不显示", not child.locator("#anonbuddy-skin-menu").is_visible())
    child.locator("#anonbuddy-skin-menu-custom-entry").click()
    check("隐藏球后设置入口可用", child.locator("#anonbuddy-skin-menu-settings-pane").is_visible())
    child.locator("[data-wb-settings-tab=interface]").click()
    child.locator('[data-wb-icon-toggle]').click()
    main.wait_for_function("!window.__anonbuddySkin.icon.visible()")
    check("设置窗口关闭悬浮球同步到主窗口", not main.locator("#anonbuddy-skin-menu").is_visible())
    child.locator('[data-wb-icon-toggle]').click()
    main.wait_for_function("window.__anonbuddySkin.icon.visible()")
    check("恢复仅主窗口显示", main.locator("#anonbuddy-skin-menu").is_visible() and not child.locator("#anonbuddy-skin-menu").is_visible())
    child.locator("[data-wb-settings-tab=interface]").click()
    field=child.locator('[data-wb-hidden-input]')
    field.fill(".promo-banner"); child.locator("[data-wb-hidden-add]").click()
    main.wait_for_function("getComputedStyle(document.querySelector('.promo-banner')).display==='none'")
    check("设置页保存选择器并同步隐藏", not main.locator(".promo-banner").is_visible())
    check("子窗口保留恢复入口", child.locator(".promo-banner").is_visible())
    main.evaluate("document.querySelector('#page').insertAdjacentHTML('beforeend','<div class=promo-banner>new</div>')")
    main.wait_for_function("getComputedStyle(document.querySelectorAll('.promo-banner')[1]).display==='none'")
    check("动态挂载元素同样隐藏", not main.locator(".promo-banner").last.is_visible())
    main.reload(); main.evaluate(source)
    check("重启重新注入恢复规则", not main.locator(".promo-banner").is_visible())
    field.fill("#root"); child.locator("[data-wb-hidden-add]").click()
    check("禁止危险选择器", "#root" not in child.evaluate("window.__anonbuddySkin.hiddenElements.list()"))
    check("受保护输入容器拒绝隐藏", not main.evaluate("window.__anonbuddySkin.hiddenElements.add('.guard').ok"))
    child.locator("[data-wb-hidden-restore]").first.click()
    main.wait_for_function("getComputedStyle(document.querySelector('.promo-banner')).display==='flex'")
    check("单项恢复原始 display 与内联样式", main.locator(".promo-banner").is_visible() and main.locator(".promo-banner").evaluate("(e)=>e.style.color")== "red")
    field.fill(".promo-banner"); child.locator("[data-wb-hidden-add]").click()
    main.wait_for_function("getComputedStyle(document.querySelector('.promo-banner')).display==='none'")
    child.locator("[data-wb-hidden-clear]").click()
    main.wait_for_function("getComputedStyle(document.querySelector('.promo-banner')).display==='flex'")
    check("恢复全部跨窗口同步", main.locator(".promo-banner").is_visible())
    field.fill(".promo-banner"); child.locator("[data-wb-hidden-add]").click()
    main.wait_for_function("getComputedStyle(document.querySelector('.promo-banner')).display==='none'")
    main.evaluate("window.__anonbuddySkin.dispose()")
    check("卸载后元素恢复且持久化规则仍然保留", main.locator(".promo-banner").is_visible() and main.evaluate("JSON.parse(localStorage.anonbuddySkinHiddenElements).length") == 1)
    check("Chromium 脚本无运行错误", not errors)
    browser.close()
