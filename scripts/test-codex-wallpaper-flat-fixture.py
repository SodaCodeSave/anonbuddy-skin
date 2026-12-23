"""Production two-theme loader + real local WebM playback + Codex route styling."""
import ast,os,subprocess,tempfile
from io import BytesIO
from PIL import Image,ImageStat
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
 # Actual WorkBuddy 5.13.2 report has an opaque native gradient on the common parent.
 html.write_text(home.replace("</style>",".cr-input-box__main{background-image:linear-gradient(#efefef,#f5f5f5);border-radius:24px}.cr-input-footer{background:#efefef}.cr-input-footer-item{background:#efefef}</style>",1))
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
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({side:true,top:true,chromeAlpha:50,sideAlpha:50,topAlpha:50,inputMaterial:'mask',inputAlpha:65,ink:'auto'})")

  check("independent side reveals wallpaper",main.locator(".layout-window-frame__nav").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.5)" and main.locator(".conversation-list").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)")
  check("independent top reveals wallpaper",main.locator(".codebuddy-menubar").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.5)")
  main.evaluate("""()=>{const list=document.querySelector('.conversation-list');list.insertAdjacentHTML('beforeend','<section class=collapsible-section><div class="_headerTopPadding_fixture">项目</div><button class="cb-agent-card _selected_fixture">当前任务</button><button class="cb-agent-card">普通任务</button></section><div class=conversation-section-label>分组</div>')}""")
  group=main.locator(".conversation-section-label")
  selected=main.locator(".cb-agent-card._selected_fixture")
  side=main.locator(".layout-window-frame__nav")
  top=main.locator(".codebuddy-menubar")
  check("project/group and selected rows follow mask without opaque fill",group.evaluate("e=>getComputedStyle(e).backgroundColor").startswith("rgba(") and selected.evaluate("e=>getComputedStyle(e).backgroundColor").startswith("rgba(") and selected.evaluate("e=>getComputedStyle(e).backgroundColor")!=group.evaluate("e=>getComputedStyle(e).backgroundColor"))
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({sideMaterial:'glass',sideBlur:9,sideAlpha:40,topMaterial:'clear'})")
  check("sidebar glass and top clear have independent fill and blur",side.evaluate("e=>getComputedStyle(e).backdropFilter")=="blur(9px)" and side.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.4)" and top.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and top.evaluate("e=>getComputedStyle(e).backdropFilter")=="none")
  check("glass side has no white border",side.evaluate("e=>getComputedStyle(e).borderRightColor")=="rgba(0, 0, 0, 0)" and main.locator(".conversation-list").evaluate("e=>getComputedStyle(e).borderRightColor")=="rgba(0, 0, 0, 0)" and selected.evaluate("e=>getComputedStyle(e).boxShadow")=="none")
  check("sidebar selected and project rows use one composited blur",selected.evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and main.locator("._headerTopPadding_fixture").evaluate("e=>getComputedStyle(e).backgroundColor")==selected.evaluate("e=>getComputedStyle(e).backgroundColor"))
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({sideMaterial:'clear',topMaterial:'glass',topBlur:17,topAlpha:32})")
  check("sidebar clear and top glass independently switch",side.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and side.evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and group.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and top.evaluate("e=>getComputedStyle(e).backdropFilter")=="blur(17px)" and top.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.32)")
  check("clear keeps selected item visibly outlined",selected.evaluate("e=>getComputedStyle(e).boxShadow")!="none")
  # WorkBuddy 5.13.2 also uses a classless direct-body header wrapper.
  main.evaluate("""()=>{const m=document.querySelector('.codebuddy-menubar'),wrap=document.createElement('div');wrap.id='test-titlebar';wrap.style.cssText='position:fixed;top:0;left:0;right:0;height:30px;z-index:10000;background:#fff';m.before(wrap);wrap.append(m)}""")
  outer=main.locator("#test-titlebar")
  check("native titlebar wrapper is the single glass surface",outer.evaluate("e=>getComputedStyle(e).backdropFilter")=="blur(17px)" and outer.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.32)" and top.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)")
  main.evaluate("""()=>{const outer=document.querySelector('#test-titlebar');outer.replaceWith(outer.firstElementChild)}""")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({sideMaterial:'mask',topMaterial:'glass',sideColor:'#18202a',topColor:'#ffccd5',sideAlpha:88,topAlpha:66})")
  check("independent custom colors and corresponding side/top ink",side.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(24, 32, 42, 0.88)" and side.evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)" and top.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 204, 213, 0.66)" and top.evaluate("e=>getComputedStyle(e).color")=="rgb(64, 71, 77)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({sideMaterial:'mask',topMaterial:'mask',sideColor:'#ffffff',topColor:'#ffffff',sideAlpha:50,topAlpha:50})")
  box=main.locator(".cr-input-container")
  dims=box.bounding_box()
  parent=main.locator(".cr-input-box__main")
  footer=main.locator(".cr-input-footer")
  wrapper=main.locator(".cr-input-container-wrapper")
  def clear_inner():
   return all(e.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and e.evaluate("e=>getComputedStyle(e).backdropFilter")=="none" for e in [box,footer,wrapper]) and parent.evaluate("e=>getComputedStyle(e).backgroundImage")=="none"
  def permission_works():
   main.wait_for_function("window.__anonbuddySkin.settings.composerPermissionStatus()==='moved'")
   a=main.locator("#upload").bounding_box();p=main.locator("#permission").bounding_box()
   before=main.evaluate("window.approvalClicks")
   main.locator("#permission").click()
   return abs(p["x"]-a["x"]-a["width"]-12)<2 and main.evaluate("window.approvalClicks")==before+1

  check("mask no border",parent.evaluate("e=>getComputedStyle(e).boxShadow")=="none" and box.evaluate("e=>getComputedStyle(e).borderColor")=="rgba(0, 0, 0, 0)")
  check("white mask picks dark text automatically",main.locator("#prompt").evaluate("e=>getComputedStyle(e).color")=="rgb(32, 36, 43)")
  check("mask surface is translucent without blur",parent.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.65)" and parent.evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and clear_inner())
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'glass',inputColor:'#12161d',blur:12,ink:'auto'})")
  check("glass backdrop uses overscanned clipped layer",parent.evaluate("e=>getComputedStyle(e,'::before').backgroundColor")=="rgba(18, 22, 29, 0.65)" and parent.evaluate("e=>getComputedStyle(e,'::before').backdropFilter")=="blur(12px)" and parent.evaluate("e=>getComputedStyle(e,'::before').clipPath")=="inset(36px round 22px)" and parent.evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and clear_inner())
  check("glass no white border",parent.evaluate("e=>getComputedStyle(e).boxShadow")=="none" and box.evaluate("e=>getComputedStyle(e).borderColor")=="rgba(0, 0, 0, 0)")
  # Actual host uses separate icon/label nodes; simulate stubborn black styles.
  main.evaluate("""()=>{const model=document.querySelector('#model');model.classList.add('cr-model-selector__trigger');model.innerHTML='<span class=cr-model-selector__trigger-icon style="color:black"><svg width=18 height=18 style="color:black"><path id=black-model-path fill="#000" d="M0 0h8v8H0Z"/><path id=colored-model-path fill="#e63946" d="M9 0h8v8H9Z"/><path id=stroke-model-path stroke="#000" fill="none" d="M0 12h17"/></svg><img id=raster-model-logo width=1 height=1></span><span class=cr-model-selector__trigger-label style="color:black">Hy4 flash</span>';document.querySelector('#prompt').insertAdjacentHTML('afterend','<div id=test-rich-editor contenteditable=true style="color:black"><p class=is-editor-empty data-placeholder="测试"><span class=editor-placeholder style="color:black;-webkit-text-fill-color:black">提示</span></p></div>');const st=document.createElement('style');st.id='test-placeholder-style';st.textContent='#prompt::placeholder{color:#000!important;-webkit-text-fill-color:#000!important} #test-rich-editor p::before,#test-rich-editor p::after{content:attr(data-placeholder);color:#000!important;-webkit-text-fill-color:#000!important}';document.head.append(st)}""")
  def ink_check(light):
   ink="rgb(248, 250, 252)" if light else "rgb(32, 36, 43)"
   muted="rgb(224, 229, 235)" if light else "rgb(76, 85, 96)"
   return main.locator("#prompt").evaluate("e=>getComputedStyle(e,'::placeholder').color")==muted and main.locator("#prompt").evaluate("e=>getComputedStyle(e,'::placeholder').webkitTextFillColor")==muted and main.locator(".editor-placeholder").evaluate("e=>getComputedStyle(e).color")==muted and main.locator("#test-rich-editor p").evaluate("e=>getComputedStyle(e,'::before').webkitTextFillColor")==muted and main.locator("#test-rich-editor p").evaluate("e=>getComputedStyle(e,'::after').webkitTextFillColor")==muted and main.locator(".cr-model-selector__trigger-label").evaluate("e=>getComputedStyle(e).color")==ink and main.locator("#black-model-path").evaluate("e=>getComputedStyle(e).fill")==ink and main.locator("#stroke-model-path").evaluate("e=>getComputedStyle(e).stroke")==ink and main.locator("#stroke-model-path").evaluate("e=>getComputedStyle(e).fill")=="none" and main.locator("#colored-model-path").evaluate("e=>getComputedStyle(e).fill")=="rgb(230, 57, 70)" and main.locator("#raster-model-logo").evaluate("e=>getComputedStyle(e).filter")=="none"
  check("glass dark tint chooses light text automatically without changing brand colors",ink_check(True))
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputColor:'#ffffff',ink:'auto'})")
  check("white glass remains white and chooses dark ink",ink_check(False) and parent.evaluate("e=>getComputedStyle(e,'::before').backgroundColor")=="rgba(255, 255, 255, 0.65)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputColor:'#12161d',ink:'auto'})")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'mask',ink:'dark'})")
  check("mask dark placeholder and model logo",ink_check(False))
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'mask',ink:'light'})")
  check("mask light placeholder and model logo",ink_check(True))
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'glass',ink:'light'})")
  main.evaluate("()=>{document.querySelector('#test-rich-editor').remove();document.querySelector('#test-placeholder-style').remove();document.querySelector('#model').innerHTML='模型'}")
  # Real raster check: high-frequency wallpaper must be blurred right up to
  # the inside edge, but not beyond it. Use the same injected media layer.
  main.evaluate("""()=>{const bg=document.querySelector('#anonbuddy-skin-bg'),pattern=document.createElement('div');pattern.id='test-glass-edge-pattern';pattern.style.cssText='position:absolute;inset:0;z-index:100;background:repeating-linear-gradient(90deg,#000 0 5px,#fff 5px 10px)';bg.append(pattern)}""")
  main.wait_for_timeout(100)
  im=Image.open(BytesIO(main.screenshot()))
  rect=parent.bounding_box();x=int(rect['x']+rect['width']*.35);w=int(rect['width']*.30);y=int(rect['y']);h=int(rect['height'])
  std=lambda yy: ImageStat.Stat(im.crop((x,yy,x+w,yy+1)).convert('L')).stddev[0]
  # Compare both interior edges and center with unfiltered wallpaper above.
  outside=std(y-4);inside=[std(y+2),std(y+8),std(y+h//2),std(y+h-3)]
  check("glass blur reaches both card edges, outside stays crisp",outside>80 and max(inside)<outside*.18)
  main.evaluate("""()=>{document.querySelector('#test-glass-edge-pattern').remove()}""")
  main.screenshot(path=str(repo.parent/"codex-overscan-glass-fixture.png"))
  check("glass preserves original permission click",permission_works())
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'clear'})")
  check("clear material has no fill or blur",parent.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and parent.evaluate("e=>getComputedStyle(e).backdropFilter")=="none" and clear_inner())
  check("clear preserves original permission click and footer contrast",permission_works() and main.locator("#workspace").evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)" and footer.evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)")
  main.evaluate("()=>{window.groupClicks=0;document.querySelector('#workspace').onclick=()=>window.groupClicks++;}")
  main.locator("#workspace").click()
  check("transparent footer group action remains clickable",main.evaluate("window.groupClicks")==1)
  main.screenshot(path=str(repo.parent/"codex-composer-material-fixture.png"))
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
  main.evaluate("""()=>{window.homeRoute=document.querySelector('.wb-home-route');const c=document.createElement('section');c.className='conversation-shell';c.style.cssText='height:100%;width:100%;display:flex;flex-direction:column;border-top-left-radius:20px;background:#000';c.innerHTML='<header class=conversation-header style="background:#fff"><h2 style="margin:20px;color:#000">示例对话</h2></header><div class=conversation-timeline style="flex:1;padding:20px;background:#fff"><div class=cr-self-bubble><p style="color:black">用户消息</p></div><p id=chat-prose style="color:#000">消息正文 <code class=cr-inline-code>code</code> <span class=cr-message-tag style="background:#e4e9f4;color:#000">tag</span> <a href=#fixture-link>参考链接</a></p><pre><code><span id=syntax style="color:#e87930">const</span> demo</code></pre><div class=cr-message-meta>11:30</div></div><div class=conversation-bottom style="background-image:linear-gradient(transparent,#fff);height:20px"></div><div class=cr-input-container style="margin:16px;margin-top:auto;width:calc(100% - 32px);padding:12px"><textarea id=chat-draft placeholder="继续对话"></textarea></div>';document.querySelector('.layout-window-frame__body').style.borderTopLeftRadius='20px';window.homeRoute.replaceWith(c)}""")
  check("conversation reveals wallpaper by default and sidebar neutral",main.locator(".conversation-shell").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and main.locator(".conversation-list").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(243, 246, 248)")
  check("chat keeps native composer and transparent inline tags",main.locator("#chat-draft").is_visible() and main.locator(".cr-inline-code").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)" and main.locator(".cr-message-tag").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(0, 0, 0, 0)")
  check("chat white prose title and tag, solid composer retains dark ink",all(main.locator(sel).evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)" for sel in ["#chat-prose",".conversation-header h2",".cr-message-tag"]) and main.locator(".cr-input-container").evaluate("e=>getComputedStyle(e).color")=="rgb(32, 36, 43)")
  check("chat has flat corners and no bottom gradient",main.locator(".conversation-shell").evaluate("e=>getComputedStyle(e).borderTopLeftRadius")=="0px" and main.locator(".layout-window-frame__body").evaluate("e=>getComputedStyle(e).borderTopLeftRadius")=="0px" and main.locator(".conversation-bottom").evaluate("e=>getComputedStyle(e).backgroundImage")=="none")
  main.evaluate("""()=>{const shell=document.querySelector('.conversation-shell'),timeline=shell.querySelector('.conversation-timeline');const h=document.createElement('div');h.className='layout-window-frame__titlebar';h.innerHTML='<div class="titlebar-row workbuddy-topbar titlebar-row--divided" style="border-bottom:1px solid white"><div class=titlebar-row__content><span id=real-title style="color:black">任务标题</span></div></div>';shell.before(h);h.style.cssText='height:36px;position:absolute;top:0;width:100%;z-index:10';const agent=document.createElement('div');agent.className='cr-frame__content';agent.style.color='rgba(0,0,0,.9)';agent.innerHTML='<div class=cr-agent style="color:black"><div class=cr-agent__header><span style="color:black" id=real-author>WorkBuddy</span></div><span class=cr-agent__status id=real-status style="color:black">已完成</span></div>';timeline.prepend(agent);timeline.style.position='relative';const overlay=document.createElement('div');overlay.id='fixture-classless-fade';overlay.style.cssText='position:absolute;bottom:0;left:3%;width:94%;height:65px;background:linear-gradient(transparent,#fff);display:grid;place-items:center';overlay.innerHTML='<button id=real-scroll>↓</button>';timeline.append(overlay);window.scrollControlClicks=0;overlay.firstElementChild.onclick=()=>window.scrollControlClicks++}""")
  main.wait_for_function("document.querySelector('#fixture-classless-fade').dataset.anonbuddyChatFade==='1'")
  check("actual 5.13 titlebar and author metadata honor white ink",all(main.locator(sel).evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)" for sel in ["#real-title","#real-author"]) and main.locator("#real-status").evaluate("e=>getComputedStyle(e).color")!="rgb(0, 0, 0)" and main.locator(".titlebar-row--divided").evaluate("e=>getComputedStyle(e).borderBottomColor")=="rgba(0, 0, 0, 0)")
  main.evaluate("""()=>{const a=document.querySelector('.cr-agent');a.insertAdjacentHTML('beforeend','<div class=cr-thinking-block><button id=thinking-status style="color:#000;-webkit-text-fill-color:#000">深度思考</button></div><div style="opacity:.5" id=running-container><span id=waiting-status style="color:#000;-webkit-text-fill-color:#000">等待模型响应</span></div><div class=cr-markdown><p id=ordinary-markdown>深度思考</p><pre><code><span id=code-status style="color:orange">等待模型响应</span></code></pre></div>')}""")
  main.wait_for_function("document.querySelector('#waiting-status').dataset.anonbuddyChatStatus==='1'")
  check("native thinking and classless waiting status both light",all(main.locator(sel).evaluate("e=>getComputedStyle(e).color==='rgb(248, 250, 252)'&&getComputedStyle(e).webkitTextFillColor==='rgb(248, 250, 252)'") for sel in ["#thinking-status","#waiting-status"]))
  # Risk approval is a native opaque light card inside a wallpaper chat.
  # Its original controls must never be clicked, hidden, or modified by skin.
  main.evaluate("""()=>{const shell=document.querySelector('.conversation-shell');const card=document.createElement('section');card.id='native-risk-card';card.style.cssText='position:absolute;bottom:30px;left:12%;width:76%;height:235px;background:#fff;border-radius:20px;color:#f8fafc;padding:14px;z-index:90';card.innerHTML='<div><span id=risk-prefix style="color:rgb(248,250,252)">检测到批量删除操作：累计删除数量 50 项，阈值 50</span> <strong id=risk-warning style="color:#be123c">高风险命令，可能影响系统稳定性</strong></div><div id=risk-command style="color:#888">pnpm build</div><button id=risk-allow style="color:#f8fafc">允许本次删除</button><button id=risk-session style="color:#f8fafc">本次会话内始终允许同类操作</button><button id=risk-cancel style="color:#f8fafc">取消删除</button><a id=risk-link style="color:#1266cb">开启完全访问</a>';shell.append(card);window.riskActions=0;for(const b of card.querySelectorAll('button'))b.onclick=()=>window.riskActions++}""")
  main.wait_for_function("document.querySelector('#native-risk-card').dataset.anonbuddyNativeSafetyCard==='1'")
  check("white native approval card gets readable neutral text",all(main.locator(sel).evaluate("e=>getComputedStyle(e).color")== "rgb(32, 36, 43)" for sel in ["#risk-prefix","#risk-command","#risk-allow","#risk-session","#risk-cancel"]))
  check("red high-risk warning and blue link unchanged",main.locator("#risk-warning").evaluate("e=>getComputedStyle(e).color")=="rgb(190, 18, 60)" and main.locator("#risk-link").evaluate("e=>getComputedStyle(e).color")=="rgb(18, 102, 203)")
  check("no automatic approval, native controls unchanged",main.evaluate("window.riskActions")==0 and main.locator("#risk-allow").is_enabled() and main.locator("#risk-session").is_enabled() and main.locator("#risk-cancel").is_enabled())
  main.locator("#risk-cancel").click()
  check("native cancellation stays clickable",main.evaluate("window.riskActions")==1)
  main.locator("#native-risk-card").evaluate("e=>e.style.background='#222'")
  main.wait_for_function("!document.querySelector('#native-risk-card').hasAttribute('data-anonbuddy-native-safety-card')")
  check("dark card never forced to dark ink",main.locator("#risk-allow").evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)")
  main.locator("#native-risk-card").evaluate("e=>e.remove()")

  check("status rule never marks ordinary markdown or syntax",main.locator("#ordinary-markdown").get_attribute("data-anonbuddy-chat-status") is None and main.locator("#code-status").get_attribute("data-anonbuddy-chat-status") is None and main.locator("#code-status").evaluate("e=>getComputedStyle(e).color")=="rgb(255, 165, 0)")
  main.locator("#waiting-status").evaluate("e=>e.firstChild.nodeValue='已完成'")
  main.wait_for_function("!document.querySelector('#waiting-status').hasAttribute('data-anonbuddy-chat-status')")
  check("reactive status text changes remove stale marker",main.locator("#waiting-status").get_attribute("data-anonbuddy-chat-status") is None)

  check("classless bottom fade paint removed",main.locator("#fixture-classless-fade").evaluate("e=>getComputedStyle(e).backgroundImage")=="none")
  main.locator("#real-scroll").click()
  check("scroll-to-bottom control unchanged",main.evaluate("window.scrollControlClicks")==1)

  check("syntax highlighting stays intact",main.locator("#syntax").evaluate("e=>getComputedStyle(e).color")=="rgb(232, 121, 48)")
  main.locator("#chat-draft").fill("local test");check("chat typing works",main.locator("#chat-draft").input_value()=="local test")
  check("chat exposes wallpaper with neutral mask",main.locator("#anonbuddy-skin-bg").evaluate("e=>getComputedStyle(e).display")!="none" and main.locator(".layout-window-frame__body").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(18, 22, 29, 0.5)")
  main.evaluate("""()=>{const box=document.querySelector('.conversation-shell .cr-input-container');const p=document.createElement('div');p.className='cr-input-box__main';p.style.backgroundImage='linear-gradient(#fff,#ddd)';box.before(p);p.append(box);p.insertAdjacentHTML('beforeend','<div class=cr-input-footer>底部</div>')}""")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'clear'})")
  check("conversation direct-child composer clears parent too",main.locator(".conversation-shell .cr-input-box__main").evaluate("e=>getComputedStyle(e).backgroundImage==='none'&&getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'") and main.locator(".conversation-shell .cr-input-container").evaluate("e=>getComputedStyle(e).backgroundColor")== "rgba(0, 0, 0, 0)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'solid'})")
  check("solid chat input removes surrounding native gradient, keeps editor white and footer light",main.locator(".conversation-shell .cr-input-box__main").evaluate("e=>getComputedStyle(e).backgroundImage")=="none" and main.locator(".conversation-shell .cr-input-container").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)" and main.locator(".conversation-shell .cr-input-footer").evaluate("e=>getComputedStyle(e).color")=="rgb(248, 250, 252)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({chatColor:'#ffffff',chatInk:'auto',chromeAlpha:75})")
  check("custom white chat tint picks dark prose without changing composer",main.locator(".layout-window-frame__body").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgba(255, 255, 255, 0.75)" and main.locator("#chat-prose").evaluate("e=>getComputedStyle(e).color")=="rgb(32, 36, 43)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({chatColor:'#12161d',chatInk:'light',chromeAlpha:64,chat:false})")
  check("chat toggle restores opaque reading surface",main.locator(".conversation-shell").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)" and main.locator("#chat-prose").evaluate("e=>getComputedStyle(e).color")=="rgb(0, 0, 0)")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({chat:true})")
  main.screenshot(path=str(repo.parent/"codex-flat-chat-fixture.png"))
  main.evaluate("()=>{document.querySelector('.layout-window-frame__titlebar').remove();document.querySelector('.conversation-shell').replaceWith(window.homeRoute)}")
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
  child.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputMaterial:'clear',side:true,top:true,inputColor:'#e4a1b5',sideColor:'#203047',topColor:'#ffccaa',ink:'light'})")
  main.wait_for_function("document.documentElement.dataset.anonbuddyInputMaterial==='clear'&&document.documentElement.dataset.anonbuddyWallpaperSide==='1'")
  check("child surface controls sync to main without losing video",main.evaluate("window.__anonbuddySkin.we.active()==='video'"))
  check("colors are synced even when clear material hides them",main.evaluate("window.__anonbuddySkin.surfaceProfile.get().inputColor")== "#e4a1b5" and main.evaluate("window.__anonbuddySkin.surfaceProfile.get().sideColor")=="#203047" and main.evaluate("window.__anonbuddySkin.surfaceProfile.get().topColor")=="#ffccaa")
  main.evaluate("window.__anonbuddySkin.surfaceProfile.set({inputColor:'url(x)'})")
  check("invalid colors sanitized",main.evaluate("window.__anonbuddySkin.surfaceProfile.get().inputColor")=="#ffffff")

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
