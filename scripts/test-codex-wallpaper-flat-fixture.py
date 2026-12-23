"""Production two-theme loader + real local WebM playback + Codex route styling."""
import ast,os,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
def markup_of(file):
 tree=ast.parse((repo/"scripts"/file).read_text())
 return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=="markup" for t in n.targets))
home=markup_of("test-home-513-fixture.py")
generator='''
import {defaults,prepareApply} from './src/cli.mjs';
import {buildInjectionPayload} from './src/injector.mjs';
const deps=defaults({readActiveId:()=>null});
const prepared=await prepareApply({roots:[deps.bundledThemesRoot,deps.userThemesRoot],deps,requested:'last'});
console.log((await buildInjectionPayload({...prepared,weItems:[{id:"video",title:"Local motion",kind:"video",fileUrl:process.argv[1]}],deps})).expression);
'''
def check(label,value):
 assert value,label
 print("PASS",label,flush=True)
with tempfile.TemporaryDirectory() as d:
 root=Path(d);video=root/"motion.webm"
 subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","lavfi","-i","testsrc2=size=480x270:rate=15","-t","2","-c:v","libvpx-vp9","-pix_fmt","yuv420p",str(video)],check=True)
 html=root/"renderer.html"
 html.write_text(home)
 src=subprocess.check_output(["node","--input-type=module","-e",generator,video.as_uri()],text=True,cwd=repo)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/tmp/chromium"),args=["--no-sandbox","--allow-file-access-from-files","--autoplay-policy=no-user-gesture-required"])
  ctx=b.new_context(viewport={"width":1206,"height":844})
  main=ctx.new_page();errors=[];main.on("pageerror",lambda error:errors.append(str(error)))
  main.goto(html.as_uri());main.evaluate(src)
  main.evaluate("window.__anonbuddySkin.setTheme('codex-minimal')")
  main.wait_for_function("document.documentElement.dataset.anonbuddySkin==='codex-minimal'")
  check("plain Codex is light and flat",main.locator(".cr-input-container").evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and main.locator(".wb-home-route").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)")
  main.evaluate("window.__anonbuddySkin.we.apply('video')")
  main.wait_for_function("window.__anonbuddySkin.we.videoEl()?.readyState>=2 && window.__anonbuddySkin.we.videoEl().currentTime>.15")
  check("real video plays with Codex base",main.evaluate("document.documentElement.dataset.anonbuddyLayout==='codex-minimal'&&document.documentElement.dataset.anonbuddySkin==='we-video'&&window.__anonbuddySkin.we.baseTheme()==='codex-minimal'"))
  check("wallpaper visible in home behind intact layout",main.locator("#anonbuddy-skin-bg").is_visible() and main.locator(".wb-home-route").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and abs(main.locator(".wb-home-composer").bounding_box()["width"]-740)<2)
  check("wallpaper welcome text keeps contrast",main.locator(".wb-home-header__title").evaluate("e=>getComputedStyle(e).color")=="rgb(255, 255, 255)")
  main.screenshot(path=str(repo.parent/"codex-dynamic-wallpaper-fixture.png"))
  check("no wallpaper or glass filters",main.locator("#anonbuddy-skin-bg").evaluate("e=>getComputedStyle(e).filter")=="none" and main.locator(".cr-input-container").evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and main.locator(".layout-window-frame__nav").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 246, 248)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({side:true,top:true,chromeAlpha:50,inputMaterial:'mask',inputAlpha:65,ink:'dark'})")

  check("independent side reveals wallpaper",main.locator(".layout-window-frame__nav").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(243, 246, 248, 0.5)" and main.locator(".conversation-list").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)")
  check("independent top reveals wallpaper",main.locator(".codebuddy-menubar").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(243, 246, 248, 0.5)")
  box=main.locator(".cr-input-container")
  dims=box.bounding_box()
  check("mask surface is translucent without blur",box.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.65)" and box.evaluate("e=>getComputedStyle(e).backdropFilter")=="none")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'glass',blur:12,ink:'light'})")
  check("glass uses controlled blur and dark mask",box.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(18, 22, 29, 0.65)" and box.evaluate("e=>getComputedStyle(e).backdropFilter")=="blur(12px)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'clear'})")
  check("clear material has no fill or blur",box.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and box.evaluate("e=>getComputedStyle(e).backdropFilter")=="none")
  check("transparent editor contrast and stable dimensions",main.locator("#prompt").evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)" and box.bounding_box()==dims)
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'solid',side:false,top:false})")
  check("solid input and chrome restored",box.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)" and main.locator(".layout-window-frame__nav").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 246, 248)")

  main.evaluate("window.__anonbuddySkin.we.setPaused(true)")
  main.wait_for_function("window.__anonbuddySkin.we.videoEl().paused")
  check("pause preserves Codex and video",main.evaluate("window.__anonbuddySkin.we.active()==='video'&&document.documentElement.dataset.anonbuddyLayout==='codex-minimal'"))
  main.evaluate("window.__anonbuddySkin.we.setPaused(false)")
  main.wait_for_function("!window.__anonbuddySkin.we.videoEl().paused")
  main.reload();main.evaluate(src)
  main.wait_for_function("window.__anonbuddySkin.we.videoEl()?.readyState>=2")
  check("restart restores both Codex base and local wallpaper",main.evaluate("document.documentElement.dataset.anonbuddyLayout==='codex-minimal'&&window.__anonbuddySkin.we.active()==='video'"))
  main.evaluate("""()=>{window.homeRoute=document.querySelector('.wb-home-route');const c=document.createElement('section');c.className='conversation-shell';c.style.cssText='height:100%;width:100%;display:flex;flex-direction:column';c.innerHTML='<h2 style="margin:20px">示例对话</h2><div class=conversation-timeline style="flex:1;padding:20px"><p>消息正文 <code class=cr-inline-code>code</code></p></div><div class=cr-input-container style="margin:16px;margin-top:auto;width:calc(100% - 32px);padding:12px"><textarea id=chat-draft placeholder="继续对话"></textarea></div>';window.homeRoute.replaceWith(c)}""")
  check("conversation reveals wallpaper by default and sidebar neutral",main.locator(".conversation-shell").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and main.locator(".conversation-list").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 246, 248)")
  check("chat keeps native composer and neutral code",main.locator("#chat-draft").is_visible() and main.locator(".cr-inline-code").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 244, 246)")
  main.locator("#chat-draft").fill("local test");check("chat typing works",main.locator("#chat-draft").input_value()=="local test")
  check("chat exposes wallpaper with neutral mask",main.locator("#anonbuddy-skin-bg").evaluate("e=>getComputedStyle(e).display")!="none" and main.locator(".layout-window-frame__body").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.5)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({chat:false})")
  check("chat toggle restores opaque reading surface",main.locator(".conversation-shell").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({chat:true})")
  main.screenshot(path=str(repo.parent/"codex-flat-chat-fixture.png"))
  main.evaluate("document.querySelector('.conversation-shell').replaceWith(window.homeRoute)")
  main.wait_for_function("getComputedStyle(document.querySelector('#anonbuddy-skin-bg')).display!=='none'")
  check("return home restores dynamic wallpaper",main.evaluate("window.__anonbuddySkin.we.active()==='video'"))
  main.evaluate("window.__anonbuddySkin.we.clear()")
  main.wait_for_function("document.documentElement.dataset.anonbuddySkin==='codex-minimal'&&!window.__anonbuddySkin.we.videoEl()")
  check("clear wallpaper retains Codex",main.evaluate("window.__anonbuddySkin.we.baseTheme()==='codex-minimal'"))
  main.evaluate("window.__anonbuddySkin.clearTheme()")
  check("native restoration clears theme and wallpaper",main.evaluate("!document.documentElement.dataset.anonbuddySkin&&!document.documentElement.dataset.anonbuddyLayout&&!window.__anonbuddySkin.we.active()"))
  # Settings child shares the same local renderer storage, but must not mount a
  # second decoding layer. Selecting Codex after a wallpaper also preserves it.
  child=ctx.new_page();child.on("pageerror",lambda error:errors.append(str(error)))
  child.goto(html.as_uri()+"?windowKind=settings");child.evaluate(src)
  main.evaluate("window.__anonbuddySkin.we.apply('video')")
  main.wait_for_function("window.__anonbuddySkin.we.active()==='video'")
  child.wait_for_function("window.__anonbuddySkin.we.active()==='video'")
  child.evaluate("window.__anonbuddySkin.setTheme('codex-minimal')")
  main.wait_for_function("document.documentElement.dataset.anonbuddyLayout==='codex-minimal'&&window.__anonbuddySkin.we.videoEl()?.readyState>=2")
  check("settings child selects Codex while existing video stays on main",child.evaluate("!window.__anonbuddySkin.we.videoEl()&&document.documentElement.dataset.anonbuddyLayout==='codex-minimal'"))
  child.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'clear',side:true,top:true,ink:'light'})")
  main.wait_for_function("document.documentElement.dataset.anonbuddyInputMaterial==='clear'&&document.documentElement.dataset.anonbuddyWallpaperSide==='1'")
  check("child surface controls sync to main without losing video",main.evaluate("window.__anonbuddySkin.we.active()==='video'"))

  child.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(true)")
  main.wait_for_function("!document.documentElement.dataset.anonbuddySkin&&!window.__anonbuddySkin.we.videoEl()")
  check("one-click restore pauses both layers without deleting base",main.evaluate("localStorage.getItem('anonbuddySkinBaseTheme')==='codex-minimal'&&localStorage.getItem('anonbuddySkinWeTheme')==='video'"))
  child.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(false)")
  main.wait_for_function("document.documentElement.dataset.anonbuddyLayout==='codex-minimal'&&window.__anonbuddySkin.we.videoEl()?.readyState>=2")
  child.evaluate("window.__anonbuddySkin.we.clear()")
  main.wait_for_function("document.documentElement.dataset.anonbuddySkin==='codex-minimal'&&!window.__anonbuddySkin.we.videoEl()")
  check("settings child closes wallpaper independently",main.evaluate("window.__anonbuddySkin.we.baseTheme()==='codex-minimal'"))

  check("no runtime errors",not errors)
  b.close()
