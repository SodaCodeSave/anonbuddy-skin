"""Production loader: per-reply metadata only and opt-in daily native button."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
src=subprocess.check_output(["node","--input-type=module","-e",'''
import {defaults,prepareApply} from './src/cli.mjs';
import {buildInjectionPayload} from './src/injector.mjs';
const deps=defaults({readActiveId:()=>null});
const prepared=await prepareApply({roots:[deps.bundledThemesRoot,deps.userThemesRoot],deps,requested:'last'});
console.log((await buildInjectionPayload({...prepared,weItems:[],deps})).expression);
'''],cwd=repo,text=True)
def agent(i,model,icon):
 return f'<div class="cr-frame"><div class="cr-frame__content"><div class="cr-agent" id="{i}"><div class="cr-agent__header"><span class="cr-agent__avatar"><svg width="18" height="18"><circle cx="8" cy="8" r="6"/></svg></span><span class="cr-agent__name">WorkBuddy</span></div><div class="cr-agent__body-row"><div class="cr-agent__body"><div class="cr-agent__content"><div class="cr-agent__footer"><span class="cr-agent__model-name">Fake user model</span></div></div><div class="cr-agent__actions"><span class="cr-agent__model">{icon}<span class="cr-agent__model-name">{model}</span></span></div></div></div></div></div></div>'
card='<div id=reward-card style="position:absolute;bottom:20px;left:10px;width:260px;height:110px;background:white"><strong>Buddy加油站</strong><p>每日可领 <b>100</b> 积分，有效期为领取之日起1个月</p><button class=claim style="position:absolute;right:8px;bottom:8px">立即领取</button></div>'
markup='''<!doctype html><meta charset=utf-8><style>body{margin:0}#root{height:100vh}.conversation-timeline{position:absolute;left:300px;top:0;right:0;bottom:0}.aside{width:280px;height:100vh;position:relative;background:white}.cr-agent__header{display:flex;gap:8px}</style><body data-application-name=workbuddy data-platform=windows><div id=root><aside class=aside data-view-id=sidebar>'''+card+'''</aside><main class=conversation-timeline>'''+agent('a','Hy4 flash','<svg viewBox="0 0 20 20"><path fill="#075" d="M0 0h20v20H0Z"/></svg>')+agent('b','DeepSeek V3','<svg viewBox="0 0 20 20"><circle fill="#abc" cx="10" cy="10" r="7"/></svg>')+agent('c','','<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/></svg>')+'''</main><button id=wrong style="position:absolute;left:450px;bottom:0">立即领取</button><div class=cr-model-selector__trigger-label>Current model must not be used</div></div><script>document.addEventListener('click',e=>{if(e.target.matches('.claim,#wrong')){localStorage.setItem('fixture-clicks',String(Number(localStorage.getItem('fixture-clicks')||0)+1))}})</script>'''
def check(label,ok):
 assert ok,label
 print("PASS",label,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/tmp/chromium"),args=["--no-sandbox"])
 ctx=b.new_context(viewport={"width":1200,"height":800})
 ctx.route("http://127.0.0.1:45678/**",lambda r:r.fulfill(status=200,content_type="text/html; charset=utf-8",body=markup))
 main=ctx.new_page();main.goto("http://127.0.0.1:45678/renderer/index.html");main.evaluate(src)
 def count(page=main):return page.evaluate("Number(localStorage.getItem('fixture-clicks')||0)")
 check("default daily claim disabled and no click",not main.evaluate("window.__anonbuddySkin.buddyStationClaim.enabled()") and count()==0)
 check("per reply names and icons are independent",main.locator("#a [data-anonbuddy-reply-model=label]").inner_text()=="Hy4 flash" and main.locator("#a [data-anonbuddy-reply-model=icon] path").get_attribute("fill")=="#075" and main.locator("#b [data-anonbuddy-reply-model=label]").inner_text()=="DeepSeek V3")
 check("missing actual metadata stays native",main.locator("#c [data-anonbuddy-reply-model]").count()==0)
 main.locator("#c .cr-agent__header").evaluate("""e=>e.insertAdjacentHTML('beforeend','<span class=cr-model-info><svg viewBox="0 0 20 20"><circle cx="8" cy="8" r="7" fill="#999"/></svg><span class=cr-model-name>GPT-6 Luna</span></span>')""")
 main.wait_for_function("document.querySelector('#c [data-anonbuddy-reply-model=label]')?.textContent==='GPT-6 Luna'")
 check("explicit per-reply header model works during generation",main.locator("#c [data-anonbuddy-reply-model=icon]").count()==1)
 main.locator("#c .cr-model-info").evaluate("e=>e.remove()")
 main.wait_for_function("!document.querySelector('#c [data-anonbuddy-reply-model]')")
 check("unfinished reply without native model metadata remains WorkBuddy",main.locator("#c .cr-agent__name").is_visible())
 main.locator(".cr-model-selector__trigger-label").evaluate("e=>e.textContent='Another selected model'")
 check("current input selection does not rewrite previous reply",main.locator("#a [data-anonbuddy-reply-model=label]").inner_text()=="Hy4 flash")
 main.locator("#a .cr-agent__actions").evaluate("e=>{const n=e.cloneNode(true);n.querySelector('.cr-agent__model-name').textContent='GPT-6 Luna';e.replaceWith(n)}")
 main.wait_for_function("document.querySelector('#a [data-anonbuddy-reply-model=label]')?.textContent==='GPT-6 Luna'")
 main.locator("#a .cr-agent__actions").evaluate("e=>e.remove()")
 main.wait_for_function("!document.querySelector('#a [data-anonbuddy-reply-model]')")
 check("reply remount and metadata withdrawal restore native",main.locator("#a .cr-agent__name").is_visible())
 main.evaluate("window.__anonbuddySkin.replyModelAuthor.setEnabled(false)")
 check("author toggle restores native",main.locator("[data-anonbuddy-reply-model]").count()==0)
 main.evaluate("window.__anonbuddySkin.replyModelAuthor.setEnabled(true)")
 check("author toggle reapplies only known models",main.locator("#b [data-anonbuddy-reply-model=label]").inner_text()=="DeepSeek V3")
 # Two visible and qualifying cards in the same sidebar: fail closed.
 main.locator("#reward-card").evaluate("e=>{const n=e.cloneNode(true);n.id='duplicate';n.style.bottom='145px';e.after(n)}")
 main.evaluate("window.__anonbuddySkin.buddyStationClaim.setEnabled(true)")
 main.wait_for_timeout(700)
 check("ambiguous qualifying cards never click",count()==0)
 main.locator("#duplicate").evaluate("e=>e.remove()")
 main.locator("#reward-card .claim").evaluate("e=>e.disabled=true")
 main.wait_for_timeout(500)
 check("disabled reward button never clicks",count()==0)
 main.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(true)")
 main.locator("#reward-card .claim").evaluate("e=>e.disabled=false")
 main.wait_for_timeout(500)
 check("paused personalization never claims",count()==0)
 # Open child window before resuming; it has a fake native card but is blocked.
 child=ctx.new_page();child.goto("http://127.0.0.1:45678/renderer/index.html?windowKind=settings");child.evaluate(src)
 child.evaluate("window.__anonbuddySkin.restorePersonalization.setPaused(false)")
 # Main may be hidden when child is focused; explicitly return to main.
 main.bring_to_front();main.evaluate("window.__anonbuddySkin.buddyStationClaim.scan()")
 main.wait_for_function("Number(localStorage.getItem('fixture-clicks')||0)===1")
 check("valid native free reward clicked once",count()==1 and "今日已尝试" in main.evaluate("window.__anonbuddySkin.buddyStationClaim.status()"))
 main.reload();main.evaluate(src);main.wait_for_timeout(800)
 check("reload same date never repeats",count()==1)
 child.bring_to_front();child.evaluate("window.__anonbuddySkin.buddyStationClaim.scan()");child.wait_for_timeout(500)
 check("settings child does not claim",count(child)==1)
 # Test fixture only: simulate a fresh day and two same-origin main windows.
 main.evaluate("localStorage.setItem('anonbuddyBuddyStationAttempt',JSON.stringify({day:'2000-01-01',status:'attempted',at:1}))")
 second=ctx.new_page();second.goto("http://127.0.0.1:45678/renderer/other.html");second.evaluate(src)
 main.evaluate("window.__anonbuddySkin.buddyStationClaim.scan()");second.evaluate("window.__anonbuddySkin.buddyStationClaim.scan()")
 second.wait_for_function("Number(localStorage.getItem('fixture-clicks')||0)===2")
 main.wait_for_timeout(800)
 check("two main windows can never click twice for the same date",count(main)==2)
 b.close()
