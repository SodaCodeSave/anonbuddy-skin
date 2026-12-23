"""Chromium old -> new injection and authenticated commit-update UI fixture."""
import os,json,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
old="ce8a099544adfdd4bd7313b27490e52fa66665f1"
new_commit="1"*40
remote_commit="2"*40
generator="""
import {buildSkinMenuScript} from './src/skin-menu.mjs';
console.log(buildSkinMenuScript({entries:[{id:'fixture',css:'',name:'Fixture'}],activeId:null,styleId:'anonbuddy-skin-style',menuId:'anonbuddy-skin-menu',version:process.argv[1],commit:process.argv[2],repo:'https://github.com/SodaCodeSave/anonbuddy-skin',updatePort:10334,updateToken:'f'.repeat(64)}))
"""
def gen(root,version,commit):
 return subprocess.check_output(["node","--input-type=module","-e",generator,version,commit],cwd=root,text=True)
def check(label,condition):
 assert condition,label
 print("PASS",label,flush=True)
with tempfile.TemporaryDirectory() as temp:
 import zipfile,io
 archive=subprocess.check_output(["git","archive","--format=zip",old],cwd=repo)
 zipfile.ZipFile(io.BytesIO(archive)).extractall(temp)
 old_script=gen(temp,"1.0.9","")
new_script=gen(repo,"1.0.10",new_commit)
markup="""<!doctype html><meta charset=utf-8><style>.settings-modal__content{height:600px;overflow:hidden}</style><body data-platform=windows><div id=root><span class=logo-workbuddy-title>WorkBuddy AI</span><h1 class=wb-home-header__title><span>WorkBuddy，我帮你</span></h1><div class=settings-modal><div class=settings-navigation><div class=settings-navigation__group><button class=settings-navigation__item>功能</button></div></div><div class=settings-modal__content><div class=settings-modal__panel></div></div></div></div></body>"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
 ctx=browser.new_context()
 ctx.route("http://fixture.test/**",lambda route:route.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
 calls=[]
 devtools_calls=[]
 diag_calls=[]
 def respond(route):
  req=route.request
  head={"access-control-allow-origin":"*","access-control-allow-headers":"x-anonbuddy-update-token,x-anonbuddy-update-proxy,x-anonbuddy-update-mirror,content-type","access-control-allow-methods":"GET,POST,OPTIONS"}
  if req.method=="OPTIONS":route.fulfill(status=204,headers=head);return
  assert req.headers.get("x-anonbuddy-update-token")=="f"*64
  if req.url.endswith("/layout-diagnostics"):
   assert req.method=="POST" and req.post_data is None
   diag_calls.append(req.url)
   body={"ok":True,"file":"C:/Users/demo/Downloads/AnonBuddySkin-Diagnostics/report.json","nodes":42,"truncated":False} if len(diag_calls)==1 else {"ok":False,"error":"请先回到新建任务主页，再打开设置导出"}
   route.fulfill(status=200 if body["ok"] else 502,headers=head,content_type="application/json",body=json.dumps(body));return
  if req.url.endswith("/main-devtools"):
   assert req.method=="POST"
   devtools_calls.append(req.url)
   body={"ok":True,"stage":"inspect_requested","browser":"Edge","id":"a"*32,"debugAddress":"127.0.0.1:9334"} if len(devtools_calls)==1 else {"ok":False,"error":"DEVTOOLS_MAIN_NOT_FOUND"}
   route.fulfill(status=200 if body["ok"] else 502,headers=head,content_type="application/json",body=json.dumps(body));return
  assert req.headers.get("x-anonbuddy-update-proxy")=="http://127.0.0.1:7890/"
  assert req.headers.get("x-anonbuddy-update-mirror")=="https://mirror.example.com/{url}"
  calls.append((req.method,req.url))
  if "/check" in req.url:body={"ok":True,"stage":"available","to":remote_commit,"from":new_commit}
  elif "/update?commit="+remote_commit in req.url:body={"ok":True,"installed":True,"to":remote_commit,"path":"C:/new-"+remote_commit}
  elif "/activate?commit="+remote_commit in req.url:body={"ok":True,"stage":"activating","to":remote_commit,"log":"C:/log"}
  else:raise AssertionError(req.url)
  route.fulfill(status=200,headers=head,content_type="application/json",body=json.dumps(body))
 ctx.route("http://127.0.0.1:10334/**",respond)
 page=ctx.new_page();errors=[]
 page.on("pageerror",lambda err:errors.append(str(err)))
 page.goto("http://fixture.test/renderer/index.html?windowKind=settings");page.evaluate(old_script)
 check("旧 1.0.9 皮肤注入，版本标记尚未存在",page.evaluate("window.__anonbuddySkin && !window.__anonbuddySkin.commit"))
 page.locator("#anonbuddy-skin-menu-settings-entry").click()
 page.evaluate("localStorage.setItem('anonbuddySkinCopy',JSON.stringify({brand:'My AI',title:'My title'}))")
 page.evaluate(new_script)
 check("1.0.10 注入覆盖旧脚本且精确 commit",page.evaluate("window.__anonbuddySkin.version==='1.0.10' && window.__anonbuddySkin.commit")==new_commit)
 check("旧环境已有用户文字保留",page.locator(".logo-workbuddy-title").inner_text()=="My AI")
 check("新版更新凭据已配置",page.evaluate("window.__anonbuddySkin.updateReady"))
 page.locator("#anonbuddy-skin-menu-settings-entry").click()
 check("旧面板已打开时仍替换样式", page.locator("#anonbuddy-skin-menu-pane-style").get_attribute("data-wb-layout")=="self-contained-v2")
 page.locator("[data-wb-settings-tab=update]").click()
 btn=page.locator("[data-wb-check-update]");desc=page.locator("[data-wb-update-desc]")
 proxy=page.locator("[data-wb-update-proxy]")
 proxy.fill("http://user:secret@127.0.0.1:7890");page.locator("[data-wb-update-proxy-save]").click()
 check("代理界面拒绝账号密码且不写存储",("账号" in desc.inner_text()) and page.evaluate("localStorage.getItem('anonbuddySkinUpdateProxy')") is None)
 proxy.fill("http://127.0.0.1:7890");page.locator("[data-wb-update-proxy-save]").click()
 check("独立代理保存本地并规范化",page.evaluate("localStorage.getItem('anonbuddySkinUpdateProxy')")=="http://127.0.0.1:7890/")

 mirror=page.locator("[data-wb-update-mirror]")
 mirror.fill("https://u:p@mirror.example.com");page.locator("[data-wb-update-mirror-save]").click()
 check("镜像拒绝凭证",page.evaluate("localStorage.getItem('anonbuddySkinUpdateMirror')") is None)
 mirror.fill("https://mirror.example.com");page.locator("[data-wb-update-mirror-save]").click()
 check("镜像保存且规范化",page.evaluate("localStorage.getItem('anonbuddySkinUpdateMirror')")=="https://mirror.example.com/{url}")
 btn.click();page.wait_for_function("document.querySelector('[data-wb-check-update]').textContent==='安装此提交'")
 check("检查使用本地认证接口及远端短哈希",remote_commit[:12] in desc.inner_text() and len(calls)==1)
 btn.click();page.wait_for_function("document.querySelector('[data-wb-check-update]').textContent==='切换到新版本'")
 check("明确已安装但未切换并保留旧版本",new_commit==page.evaluate("window.__anonbuddySkin.commit") and "当前仍为旧版本" in desc.inner_text())
 btn.click();page.wait_for_function("document.querySelector('[data-wb-check-update]').textContent==='切换请求已提交'")
 check("切换仅确认请求、未伪造激活成功", "尚未确认切换成功" in desc.inner_text() and len(calls)==3)
 proxy.fill("");page.locator("[data-wb-update-proxy-save]").click()
 check("清除独立代理恢复系统环境模式", page.evaluate("localStorage.getItem('anonbuddySkinUpdateProxy')")=="" )
 page.locator("[data-wb-update-mirror-clear]").click()
 check("镜像关闭恢复官方源",page.evaluate("localStorage.getItem('anonbuddySkinUpdateMirror')")=="")
 page.locator("[data-wb-main-devtools]").click();page.wait_for_function("document.querySelector('[data-wb-main-devtools-status]').textContent.includes('已请求打开浏览器调试目标列表')")
 check("主页面开发工具按钮请求认证固定入口且提示未验证打开", "127.0.0.1:9334" in page.locator("[data-wb-main-devtools-status]").inner_text())
 page.locator("[data-wb-main-devtools]").click();page.wait_for_function("document.querySelector('[data-wb-main-devtools-status]').textContent.includes('DEVTOOLS_MAIN_NOT_FOUND')")
 check("无目标时开发工具提示具体失败",len(devtools_calls)==2)
 page.locator("[data-wb-layout-diagnosis]").click();page.wait_for_function("document.querySelector('[data-wb-layout-diagnosis-status]').textContent.includes('report.json')")
 check("诊断按钮仅固定认证 POST 并展示实际路径",len(diag_calls)==1 and "42" in page.locator("[data-wb-layout-diagnosis-status]").inner_text())
 page.locator("[data-wb-layout-diagnosis]").click();page.wait_for_function("document.querySelector('[data-wb-layout-diagnosis-status]').textContent.includes('导出失败')")
 check("诊断失败不伪造成功",len(diag_calls)==2)
 check("无注入运行错误",not errors)
 browser.close()
