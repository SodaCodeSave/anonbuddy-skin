"""Browser fixtures (not WorkBuddy screenshots) for new settings and wallpaper grid."""
import base64,io,json,os,subprocess
from pathlib import Path
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
def thumb(i):
    palettes=[((93,140,168),(245,184,165)),((82,121,128),(156,203,187)),((94,91,151),(231,173,157)),((126,141,167),(203,211,236))]
    a,b=palettes[i%len(palettes)]
    im=Image.new("RGB",(360,240));d=ImageDraw.Draw(im)
    for y in range(240):
        t=y/239;d.line((0,y,360,y),fill=tuple(round(a[k]*(1-t)+b[k]*t) for k in range(3)))
    x=65+(i*47)%230;d.ellipse((x-26,34,x+26,86),fill=(255,235,198))
    d.polygon([(0,180),(76,103),(132,167),(209,87),(285,174),(360,110),(360,240),(0,240)],fill=tuple(max(0,v-45) for v in a))
    d.polygon([(0,212),(90,162),(164,207),(240,154),(360,199),(360,240),(0,240)],fill=tuple(max(0,v-70) for v in a))
    out=io.BytesIO();im.save(out,format="PNG")
    return "data:image/png;base64,"+base64.b64encode(out.getvalue()).decode()
items=[{"id":"demo-"+str(i),"title":title,"kind":"preview","rawType":"image","fileUrl":thumb(i),"previewUrl":thumb(i),"rating":["g","pg13","g"][i%3],"sizeMB":2} for i,title in enumerate(["暮色山谷","初晨海岸","紫色晚霞","冬天的远山","晴日草野","雨后青峦","星河静夜","雾中的山","静海微光","苍穹","晚风","晨光","月下"])]
fixture_data=json.dumps(items,ensure_ascii=False)
generator="""import {buildSkinMenuScript} from './src/skin-menu.mjs';
const items=JSON.parse(process.argv[1]);
console.log(buildSkinMenuScript({entries:['原野','晨曦','海风','静夜','薄暮'].map((name,i)=>({id:'theme-'+i,name,css:'',accent:'#159895'})),activeId:null,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu',weItems:items,version:'1.0.10',repo:'https://github.com/SodaCodeSave/anonbuddy-skin'}));"""
source=subprocess.check_output(["node","--input-type=module","-e",generator,fixture_data],cwd=repo,text=True)
markup="""<!doctype html><html lang=zh-CN><meta charset=utf-8><style>
*{box-sizing:border-box}body{margin:0;font:13px system-ui;background:#f5f5f5;color:#222}
#root{height:100vh} .settings-modal{display:flex;position:fixed;inset:0;background:#f5f5f5}
.settings-navigation{width:213px;flex:none;padding:16px 12px;background:#f1f1f1;border-right:1px solid #e8e8e8;overflow:auto}
.settings-navigation__group{margin:14px 0}.settings-navigation__group-title{font-size:12px;color:#777;padding:6px 10px}
.settings-navigation__item{border:0;text-align:left;background:transparent;color:inherit;padding:10px;display:flex;align-items:center;gap:10px;width:100%;border-radius:8px;font:13px system-ui;cursor:pointer}
.settings-navigation__item--active{background:#e1e5e5;font-weight:600}
.settings-modal__content{min-width:0;flex:1;height:100%;overflow:hidden;background:#f5f5f5}
.settings-modal__header{padding:16px;font-weight:bold}.settings-modal__panel{padding:16px}
body.dark{color:#eeeeee;background:#242424} body.dark .settings-modal,body.dark .settings-modal__content{background:#242424}body.dark .settings-navigation{background:#292929;border-color:#393939}body.dark .settings-navigation__item--active{background:#414141}
@media(max-width:530px){.settings-navigation{width:116px;padding:8px 4px}.settings-navigation__item{font-size:11px;gap:4px;padding:7px}.settings-navigation__group-title{font-size:11px}}
</style><body data-platform=windows data-application-name=workbuddy><div id=root><div data-view-id=sidebar><div class=conversation-list-header>
<button class=conversation-list-tab-button id=combined>专家、技能、连接器</button><button class=conversation-list-tab-button id=similar>专家技能连接器帮助</button><button class=conversation-list-tab-button id=old-skills>技能</button><button class=conversation-list-tab-button id=combined-en>Experts, Skills &amp; Connectors</button>
<span class=logo-workbuddy-title>WorkBuddy AI</span></div></div>
<div class=settings-modal><div class=settings-navigation><div class=settings-navigation__group><div class=settings-navigation__group-title>设置</div>
<button class="settings-navigation__item settings-navigation__item--active" id=native>常规设置</button><button class=settings-navigation__item>账号与安全</button><button class=settings-navigation__item>模型配置</button><button class=settings-navigation__item>权限</button></div></div>
<div class=settings-modal__content><div class=settings-modal__header>原生常规</div><div class=settings-modal__panel style="display:grid">原生内容</div></div></div></div></body></html>"""
out_dir=Path(os.environ.get("PREVIEW_DIR",str(repo.parent)));out_dir.mkdir(parents=True,exist_ok=True)
def check(label,condition):
    assert condition,label
    print("PASS",label,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
    ctx=browser.new_context(viewport={"width":898,"height":678});ctx.route("http://fixture.test/**",lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
    main=ctx.new_page();errors=[];main.on("pageerror",lambda e:errors.append(str(e)))
    main.goto("http://fixture.test/renderer/index.html")
    main.evaluate("localStorage.setItem('anonbuddySkinNavHidden',JSON.stringify(['expert','skills']))")
    main.evaluate("item=>localStorage.setItem('anonbuddySkinWePinned',JSON.stringify([item]))",{"id":"pinned-fixture","title":"收藏测试","fileUrl":"file:///C:/fixture/wallpaper.png","previewUrl":thumb(3),"kind":"preview","rawType":"image","rating":"g","manual":True,"pinned":True})
    main.evaluate(source)
    check("旧单项隐藏迁移为专家技能连接器",main.evaluate("JSON.parse(localStorage.anonbuddySkinNavHidden).join(',')")=="expert-tools")
    check("组合与旧版技能入口都隐藏，近似非目标标签保留",main.locator("#combined").evaluate("e=>getComputedStyle(e).display")=="none" and main.locator("#old-skills").evaluate("e=>getComputedStyle(e).display")=="none" and main.locator("#combined-en").evaluate("e=>getComputedStyle(e).display")=="none" and main.locator("#similar").evaluate("e=>getComputedStyle(e).display")!="none")
    main.locator("#anonbuddy-skin-menu-custom-entry").click()
    check("自制组件不读取原生样式", main.evaluate("typeof window.__anonbuddySkin.settings.nativeAppearance === 'undefined'") and main.locator(".wb-p-setting-card").first.count()==1)
    check("插件激活仅一个明显高亮，宿主 active class 保留",main.locator("#native").evaluate("e=>getComputedStyle(e).backgroundColor")== "rgba(0, 0, 0, 0)" and main.locator("#native").evaluate("e=>e.classList.contains('settings-navigation__item--active')") and main.locator(".wb-p-nav-entry[aria-current=page]").count()==1 and main.locator(".settings-navigation").get_attribute("data-wb-plugin-nav-active")=="1")
    check("自定义页面独立导航和内容",main.locator("[data-wb-settings-header]").inner_text()=="自定义页面" and main.locator("[data-wb-settings-page=custom]").is_visible() and not main.locator("[data-wb-settings-page=skin]").is_visible())
    check("主页文字在自定义页面，更新/壁纸不显示",main.locator("[data-wb-copy=brand]").is_visible() and main.locator("[data-wb-copy=title]").is_visible() and not main.locator("[data-wb-check-update]").is_visible() and not main.locator("[data-wb-we-item]").first.is_visible())
    main.locator("[data-wb-settings-tab=interface]").click()
    check("仅一个合并开关且默认迁移为开启",main.locator("[data-wb-nav-hidden=expert-tools]").count()==1 and main.locator("[data-wb-nav-hidden=expert-tools]").is_checked() and main.locator("[data-wb-nav-hidden]").count()==6)
    main.locator("[data-wb-nav-hidden=expert-tools]").uncheck()
    check("关闭合并开关恢复全部旧项",main.locator("#combined").evaluate("e=>getComputedStyle(e).display")!="none" and main.locator("#old-skills").evaluate("e=>getComputedStyle(e).display")!="none" and main.evaluate("JSON.parse(localStorage.anonbuddySkinNavHidden).length")==0)
    main.locator("[data-wb-settings-tab=home]").click()
    main.evaluate("window.__anonbuddySkin.icon.setHidden(true)")
    main.wait_for_timeout(200)
    main.screenshot(path=str(out_dir/"anonbuddy-settings-light.png"))
    main.locator("#anonbuddy-skin-menu-settings-entry").click()
    check("皮肤页独立，不显示隐藏或主页文字",main.locator("[data-wb-settings-header]").inner_text()=="皮肤" and not main.locator("[data-wb-copy=brand]").is_visible() and not main.locator("[data-wb-we-item]").first.is_visible() and not main.locator("[data-wb-check-update]").is_visible())
    check("主题快捷页无需滚动定位皮肤与自动换肤",main.locator("[data-wb-theme-id=native]").is_visible() and main.locator("[data-wb-auto-theme=mode]").is_visible() and main.locator("[data-wb-restore-personalization]").is_visible())
    main.screenshot(path=str(out_dir/"anonbuddy-self-theme-light.png"))
    main.locator("[data-wb-settings-tab=theme]").focus();main.keyboard.press("ArrowRight")
    check("键盘方向键直达壁纸分类",main.locator("[data-wb-settings-tab=wallpaper]").get_attribute("aria-selected")=="true" and main.locator("[data-wb-tab-panel=wallpaper]").is_visible())
    grid=main.locator(".wb-p-wallpaper-grid")
    grid.scroll_into_view_if_needed()
    first=main.locator("[data-wb-we-pick]").first
    check("九张缩略图且每张宽度小于160",main.locator("[data-wb-we-pick]").count()==9 and first.bounding_box()["width"]<160)
    check("仅图面叠加标题，不存在图下应用按钮",first.locator("img").count()==1 and first.locator(".wb-p-wallpaper-overlay").count()==1 and main.locator("[data-wb-we-apply]").count()==0)
    grid.evaluate("e=>e.scrollIntoView({block:'center'})")
    main.wait_for_timeout(150)
    main.screenshot(path=str(out_dir/"anonbuddy-wallpaper-light.png"))
    first.click();main.wait_for_function("window.__anonbuddySkin.we.active()==='demo-0'")
    check("点图直接应用并显示选中状态",first.get_attribute("aria-pressed")=="true" and first.locator(".wb-p-wallpaper-status").is_visible())
    main.locator("[data-wb-we-pick]").nth(1).focus();main.keyboard.press("Enter");main.wait_for_function("window.__anonbuddySkin.we.active()==='demo-1'")
    check("键盘 Enter 应用",main.locator("[data-wb-we-pick]").nth(1).get_attribute("aria-pressed")=="true")
    grid.scroll_into_view_if_needed()
    main.get_by_role("button",name="下一页",exact=True).click()
    check("分页保持有效",main.locator("[data-wb-we-pick]").count()==5)
    main.locator("[data-wb-we-item=pinned-fixture] .wb-p-wallpaper-pin").click()
    check("收藏移除覆盖层保留且不误应用壁纸",main.evaluate("JSON.parse(localStorage.anonbuddySkinWePinned).length") == 0 and main.evaluate("window.__anonbuddySkin.we.active()")=="demo-1")
    main.locator("[data-wb-we-rating=pg13]").click()
    check("评级筛选保持有效",main.locator("[data-wb-we-pick]").count()==4)
    main.locator("[data-wb-we-rating=all]").click()
    main.locator("[data-wb-settings-tab=appearance]").click()
    check("外观性能集中包含音量、FPS、外观调节",main.locator("[data-wb-we-fps]").is_visible() and main.locator("[data-wb-we-volume]").is_visible() and main.locator("[data-wb-auto-tune]").is_visible())
    main.screenshot(path=str(out_dir/"anonbuddy-self-appearance-light.png"))
    main.locator("[data-wb-settings-tab=update]").click()
    check("更新工具集中包含提交、代理、镜像、控制台",all(main.locator(sel).is_visible() for sel in ["[data-wb-check-update]","[data-wb-update-proxy]","[data-wb-update-mirror]","[data-wb-main-devtools]"]))
    main.screenshot(path=str(out_dir/"anonbuddy-self-update-light.png"))
    main.locator("#anonbuddy-skin-menu-custom-entry").click();main.locator("[data-wb-settings-tab=interface]").click()
    main.screenshot(path=str(out_dir/"anonbuddy-self-interface-light.png"))
    check("界面快捷页包含导航、球、隐藏规则",all(main.locator(sel).is_visible() for sel in ["[data-wb-nav-hidden=expert-tools]","[data-wb-icon-toggle]","[data-wb-hidden-input]"]))
    main.locator("#anonbuddy-skin-menu-settings-entry").click()
    check("切换两页保留各页当前分类",main.locator("[data-wb-settings-tab=update]").get_attribute("aria-selected")=="true")
    main.locator("[data-wb-settings-tab=theme]").click()
    main.locator("[data-wb-theme-id=native]").click()
    check("原生皮肤选项仍可取消壁纸",main.evaluate("window.__anonbuddySkin.we.active()===null"))
    main.locator("#native").click()
    check("离开插件恢复宿主单一选中视觉状态",main.locator(".settings-navigation").get_attribute("data-wb-plugin-nav-active") is None and main.locator("#native").evaluate("e=>getComputedStyle(e).backgroundColor") in ["rgb(225, 229, 229)","rgb(65, 65, 65)"] and main.locator("#native").evaluate("e=>e.classList.contains('settings-navigation__item--active')") and main.locator(".wb-p-nav-entry[aria-current=page]").count()==0)
    check("返回原生页面恢复原始 display",main.locator(".settings-modal__content > .settings-modal__panel").evaluate("e=>e.style.display")=="grid" and not main.locator("#anonbuddy-skin-menu-settings-pane").is_visible())
    main.locator("#anonbuddy-skin-menu-custom-entry").click()
    main.evaluate("document.querySelector('.settings-navigation').outerHTML='<div class=settings-navigation><button class=settings-navigation__item id=native>常规设置</button></div>'")
    main.wait_for_function("!!document.querySelector('#anonbuddy-skin-menu-custom-entry')")
    check("重挂载导航新锚点恢复插件标记",main.locator(".settings-navigation").get_attribute("data-wb-plugin-nav-active")=="1")
    check("导航重挂载不重复且保留自定义页",main.locator("#anonbuddy-skin-menu-custom-entry").count()==1 and main.locator("#anonbuddy-skin-menu-settings-entry").count()==1 and main.locator("[data-wb-settings-header]").inner_text()=="自定义页面")
    main.emulate_media(color_scheme="dark")
    main.locator("#anonbuddy-skin-menu-settings-entry").click();main.locator("[data-wb-settings-tab=wallpaper]").click();grid.scroll_into_view_if_needed()
    check("深色面板采用独立系统深色 tokens",main.locator("#anonbuddy-skin-menu-settings-pane").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(32, 31, 38)")
    main.screenshot(path=str(out_dir/"anonbuddy-wallpaper-dark.png"))
    main.set_viewport_size({"width":390,"height":650});grid.scroll_into_view_if_needed()
    check("缩窄窗口壁纸全宽自适应无横向溢出",grid.evaluate("e=>e.scrollWidth<=e.clientWidth") and main.locator("#anonbuddy-skin-menu-settings-pane").evaluate("e=>e.scrollWidth<=e.clientWidth") and main.locator("[data-wb-we-pick]").first.bounding_box()["width"]<150)
    main.locator(".wb-p-panel-body").evaluate("e=>e.scrollTop=0")
    main.screenshot(path=str(out_dir/"anonbuddy-wallpaper-narrow.png"))
    for key in ["theme","appearance","update"]:
        main.locator("[data-wb-settings-tab="+key+"]").click()
        check("窄窗皮肤分类 "+key+" 无横向溢出",main.locator(".wb-p-panel-body").evaluate("e=>e.scrollWidth<=e.clientWidth+1"))
    main.locator("#anonbuddy-skin-menu-custom-entry").click()
    check("自定义页分类状态保留",main.locator("[data-wb-settings-tab=interface]").get_attribute("aria-selected")=="true")
    for key in ["home","interface"]:
        main.locator("[data-wb-settings-tab="+key+"]").click()
        check("窄窗自定义分类 "+key+" 无横向溢出",main.locator(".wb-p-panel-body").evaluate("e=>e.scrollWidth<=e.clientWidth+1"))
    main.screenshot(path=str(out_dir/"anonbuddy-self-interface-narrow.png"))
    main.evaluate(source);main.locator("#anonbuddy-skin-menu-custom-entry").click()
    check("重注入恢复记忆分类且不重复",main.locator("[data-wb-settings-tab=interface]").get_attribute("aria-selected")=="true" and main.locator("#anonbuddy-skin-menu-settings-pane").count()==1)

    main.evaluate("window.__anonbuddySkin.dispose()")
    check("卸载移除插件导航视觉标记",main.locator(".settings-navigation").get_attribute("data-wb-plugin-nav-active") is None)
    check("卸载恢复原生 panel 且移除两个入口",main.locator(".settings-modal__content > .settings-modal__panel").evaluate("e=>e.style.display")=="grid" and main.locator("#anonbuddy-skin-menu-custom-entry").count()==0 and main.locator("#anonbuddy-skin-menu-settings-entry").count()==0)
    check("无脚本异常",not errors)
    browser.close()
