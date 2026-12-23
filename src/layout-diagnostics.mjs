// Local, opt-in layout report. Never read text, input values, DOM HTML, arbitrary
// attributes, URL, storage, cookies, images, resources, network or console logs.
import {mkdirSync, writeFileSync} from "node:fs";
import {homedir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {CdpSession} from "./cdp-client.mjs";
import {discoverMainDevtools} from "./main-devtools.mjs";

export function collectHomeLayout(){
  const round=n=>Number.isFinite(n)?Math.round(n*100)/100:null;
  const rect=r=>Object.fromEntries(["x","y","width","height"].map(k=>[k,round(r[k])]));
  const selectors={
    sidebar:'[data-view-id="sidebar"]', sidebarTitle:'.logo-workbuddy-title', brandBlock:'.conversation-list-brand-block', brandVersion:'[data-anonbuddy-brand-version]',
    main:'[data-view-id="main-content"],.main-content--welcome',
    route:'.wb-home-route', body:'.wb-home-route__body', home:'.wb-home-page',
    content:'.wb-home-page__main-content', header:'.wb-home-header',
    titleWrap:'.wb-home-header__title-wrap', title:'.wb-home-header__title',
    inputSlot:'.wb-home-input-slot,.wb-home-composer__input-slot', composer:'.cr-input-container',
    composerShell:'.wb-home-composer', footer:'.wb-home-route__footer', inputFooter:'.cr-input-footer', editor:'.cr-input-container textarea,.cr-input-container [contenteditable=true]',
    chatShell:'.conversation-shell', chatTimeline:'.conversation-timeline', chatHeader:'.layout-window-frame__titlebar,.titlebar-row.workbuddy-topbar,.conversation-header,.conversation-title-bar,.conversation-toolbar',
    chatFooter:'.conversation-footer,.conversation-input-wrapper,.conversation-input-area,.conversation-input-shell,.conversation-composer,.conversation-bottom',
    chatGradient:'[class*="conversation-"][class*="gradient"],[class*="conversation-"][class*="fade"],[class*="cr-"][class*="bottom-gradient"]',
    chatAgent:'.conversation-timeline .cr-agent', chatAgentChrome:'.conversation-timeline [class*=cr-agent__header],.conversation-timeline [class*=cr-agent__name],.conversation-timeline [class*=cr-agent__status],.conversation-timeline [class*=cr-agent__footer],.conversation-timeline [class*=cr-agent__meta]', chatModel:'.conversation-timeline .cr-agent [class*=model i],.conversation-timeline [class*=cr-model i]',
    chatSafetyCard:'[data-anonbuddy-native-safety-card],[class*=permission-confirm],[class*=approval-card],[class*=risk-confirm],[role=alertdialog]', chatSafetyInk:'[data-anonbuddy-safety-ink]', chatStatus:'[data-anonbuddy-chat-status],.conversation-timeline [class*=cr-thinking],.conversation-timeline [class*=cr-reasoning],.conversation-timeline [class*=cr-waiting],.conversation-timeline [class*=cr-loading]', chatFade:'[data-anonbuddy-chat-fade],[data-anonbuddy-chat-fade-before],[data-anonbuddy-chat-fade-after],.cr-message-list-viewport,.cr-message-list', chatTag:'.cr-tag,.cr-message-tag,.cr-inline-code,.conversation-tag', placeholder:'.cr-input-container [data-placeholder],.cr-input-container [class*=placeholder i]', modelIcon:'.cr-model-selector__trigger-icon',
    toolbar:'.cr-input-toolbar', toolbarLeft:'.cr-input-toolbar__left', toolbarRight:'.cr-input-toolbar__right', permission:'[data-anonbuddy-permission-offset],button[class*=permission i],button[class*=approval i],[role=button][class*=permission i],[role=combobox][class*=permission i]', menu:'.workbuddy-menubar-container,.codebuddy-menubar,.workbuddy-titlebar-left-slot,.workbuddy-window-controls-container'
  };
  const visible=e=>!!(e&&!e.closest("[hidden],[aria-hidden=true]")&&e.getBoundingClientRect().width&&e.getBoundingClientRect().height&&getComputedStyle(e).display!=="none"&&getComputedStyle(e).visibility!=="hidden");
  const homes=[...document.querySelectorAll(selectors.route)].filter(visible);
  const mainChat=e=>visible(e)&&e.closest('[data-view-id="main-content"],.layout-window-frame__body');
  const shells=[...document.querySelectorAll(".conversation-shell")].filter(mainChat);
  const chats=shells.length?shells:[...document.querySelectorAll(".conversation-timeline")].filter(mainChat);
  const roots=chats.filter(e=>!chats.some(other=>other!==e&&other.contains(e)));
  const page=homes.length===1?"home":homes.length===0&&roots.length===1?"chat":null;
  if(!page)return {error:"LAYOUT_NOT_VISIBLE"};
  const home=page==="chat"?(roots[0].closest('[data-view-id="main-content"],.layout-window-frame__body')||roots[0]):homes[0];
  const side=document.querySelector(selectors.sidebar);
  const nodes=[],refs=new Map(),anchors={};
  let truncated=false;
  const add=e=>{
    if(!e||e.nodeType!==1)return null;
    if(refs.has(e))return refs.get(e);
    if(nodes.length>=300){truncated=true;return null;}
    const parent=add(e.parentElement);
    if(nodes.length>=300){truncated=true;return null;}
    if(refs.has(e))return refs.get(e);
    const id=nodes.length;refs.set(e,id);nodes.push({e,id,parent});return id;
  };
  const inViewport=e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
  for(const [key,selector] of Object.entries(selectors)){
    const candidates=[...document.querySelectorAll(selector)].filter(e=>
      (key==="sidebar"||key==="sidebarTitle"||key==="brandBlock"||key==="brandVersion"||key==="menu"||home.contains(e)||e.contains(home))&&visible(e));
    const ordered=page==="chat"?candidates.sort((a,b)=>Number(inViewport(b))-Number(inViewport(a))):candidates;
    anchors[key]=ordered.slice(0,10).map(add).filter(n=>n!==null);
  }
  // Breadth-first: all important ancestors first, then nearby children, bounded
  // depth/size. Sidebar gets a shallow view, avoiding repeated conversation rows.
  const walk=(root,depth,max)=>{
    if(!root)return;
    const queue=[[root,0]];let count=0;
    while(queue.length&&count<max){
      const [e,d]=queue.shift();
      if(!visible(e))continue;
      add(e);count++;
      if(d>=depth)continue;
      for(const child of e.children){
        if(/^(SCRIPT|STYLE|LINK|META|IFRAME|OBJECT|EMBED|SVG|IMG|VIDEO|AUDIO|CANVAS)$/i.test(child.tagName)) {
          if(/^(SVG|IMG|VIDEO|CANVAS)$/i.test(child.tagName)&&visible(child))add(child);
          continue;
        }
        if(queue.length<max)queue.push([child,d+1]);else truncated=true;
      }
    }
    if(queue.length)truncated=true;
  };
  for(const el of home.querySelectorAll(".cr-input-toolbar,.cr-input-footer"))walk(el,6,70);
  for(const el of document.querySelectorAll(".conversation-list-brand-block"))walk(el,4,20);
  for(const el of document.querySelectorAll(selectors.menu))walk(el,3,30);
  // On chat routes, anchors identify the reading surface and decorations.
  // Do not walk entire user message subtrees (e.g. code blocks or attachments).
  if(page==="chat"){
    for(const shell of roots)walk(shell,3,45);
    // Sample agent chrome and footer branches even when the virtual list has
    // heavily scrolled. Never traverse actual Markdown/message content here.
    for(const el of [...home.querySelectorAll(selectors.chatAgentChrome+","+selectors.chatModel+","+selectors.chatHeader)].filter(e=>inViewport(e)&&!e.closest(".cr-markdown,.cr-text-block")).slice(0,15))walk(el,3,12);
    for(const el of home.querySelectorAll(selectors.chatFooter))walk(el,3,35);
    walk(home,4,65);
  }else walk(home,8,170);
  walk(side,4,50);
  const properties=("display position box-sizing width height min-width min-height max-width max-height "+
    "top right bottom left margin-top margin-right margin-bottom margin-left padding-top padding-right padding-bottom padding-left "+
    "flex-direction flex-wrap flex-basis flex-grow flex-shrink align-items align-self justify-content justify-self gap row-gap column-gap "+
    "grid-template-columns grid-template-rows grid-auto-flow order overflow-x overflow-y transform transform-origin "+
    "z-index opacity visibility font-size font-weight font-style line-height letter-spacing text-align "+
    "color background-color border-top-width border-right-width border-bottom-width border-left-width border-radius "+
    "contain isolation pointer-events").split(" ");
  // Only computed layout values; never arbitrary strings, CSS variables or URLs.
  const validValue=v=>typeof v==="string"&&v.length<=140&&/^[a-z0-9\s.,%()+-]*$/i.test(v)&&!/(url|var|attr|image|path|env)\s*\(/i.test(v);
  const styles=s=>Object.fromEntries(properties.map(k=>[k,s.getPropertyValue(k)]).filter(([,v])=>v&&validValue(v)));
  // Static framework-like class tokens only, no raw ID/data-/ARIA attributes.
  const classes=e=>Array.from(e.classList).filter(v=>/^(?:wb-|cr-|workbuddy-|codebuddy-|titlebar|menubar|permission-|approval-|main-content|conversation-|settings-|logo-workbuddy|anonbuddy-|sidebar|layout|app-|split-|flex|grid|relative|absolute|fixed|sticky|overflow-|min-|max-|w-|h-|items-|justify-|gap-|p-|m-|box-|text-|bg-|rounded|active$|hidden$|selected$)[a-z0-9_-]{0,65}$/i.test(v)).slice(0,24);
  const allowedTags=/^(HTML|BODY|MAIN|ASIDE|HEADER|FOOTER|SECTION|ARTICLE|NAV|DIV|SPAN|P|H[1-6]|UL|OL|LI|BUTTON|A|INPUT|TEXTAREA|FORM|LABEL|IMG|SVG|CANVAS|VIDEO|I|B|STRONG)$/i;
  const reportNodes=nodes.map(({e,id,parent})=>{
    const s=getComputedStyle(e);
    const before=getComputedStyle(e,"::before"),after=getComputedStyle(e,"::after");
    function pseudo(p){return p.content==="none"||p.content==="normal"?null:{style:styles(p),mask:p.maskImage!=="none",backgroundImage:p.backgroundImage!=="none"};}
    const inline=styles(e.style||{getPropertyValue:()=>""});
    return {id,parent,tag:allowedTags.test(e.tagName)?e.tagName.toLowerCase():"other",classes:classes(e),
      rect:rect(e.getBoundingClientRect()),client:[e.clientWidth,e.clientHeight],scroll:[e.scrollWidth,e.scrollHeight],
      offsetParent:refs.get(e.offsetParent)??null,style:styles(s),inline,
      backgroundImage:s.backgroundImage!=="none",backdropFilter:s.backdropFilter!=="none",
      before:pseudo(before),after:pseudo(after)};
  });
  let permissionPlacement=null;
  try{
    const status=window.__anonbuddySkin?.settings?.composerPermissionStatus?.();
    if(["inactive","toolbar-unavailable","ambiguous","native-control-unavailable","no-safe-space","already-adjacent","native-transform","occluded","moved"].includes(status))permissionPlacement=status;
  }catch{}
  let compactEditor=null;try{const status=window.__anonbuddySkin?.settings?.compactEditorStatus?.();if(["inactive","unavailable","expanded-content","compact","native-height"].includes(status))compactEditor=status;}catch{}
  return {page,permissionPlacement,compactEditor,layout:document.documentElement.dataset.anonbuddyLayout==="codex-minimal"?"codex-minimal":null,wallpaperActive:document.documentElement.dataset.anonbuddyWallpaperActive==="1",viewport:{width:innerWidth,height:innerHeight,dpr:round(devicePixelRatio)},theme:document.documentElement.getAttribute("data-anonbuddy-skin")==="codex-minimal"?"codex-minimal":document.documentElement.hasAttribute("data-anonbuddy-skin")?"other":"native",anchors,nodes:reportNodes,truncated};
}

export const LAYOUT_EXPRESSION="("+collectHomeLayout.toString()+")()";
export async function exportMainLayout(port,{commit=null,folder=join(homedir(),"Downloads","AnonBuddySkin-Diagnostics"),discover=discoverMainDevtools,Session=CdpSession}={}){
  const target=await discover(port);
  const session=new Session("ws://127.0.0.1:"+port+"/devtools/page/"+target.id,{commandTimeoutMs:4500,connectTimeoutMs:3000,domains:["Runtime"]});
  let report;
  try{await session.open();report=await session.evaluate(LAYOUT_EXPRESSION);}
  finally{session.close();}
  if(["HOME_NOT_VISIBLE","LAYOUT_NOT_VISIBLE"].includes(report?.error))throw Error("请先打开新建任务主页或一个聊天页面，再打开设置导出");
  if(!report||!Array.isArray(report.nodes)||report.nodes.length>300||!report.viewport)throw Error("布局报告无效");
  const json=JSON.stringify({schema:1,commit:/^[0-9a-f]{40}$/.test(commit||"")?commit:null,...report},null,2);
  if(Buffer.byteLength(json)>3*1024*1024)throw Error("布局报告过大");
  mkdirSync(folder,{recursive:true});
  const filename="workbuddy-layout-"+new Date().toISOString().replace(/[:.]/g,"-")+"-"+randomBytes(4).toString("hex")+".json";
  const file=join(folder,filename);
  writeFileSync(file,json+"\n",{encoding:"utf8",flag:"wx",mode:0o600});
  return {file,filename,nodes:report.nodes.length,truncated:!!report.truncated,theme:report.theme};
}
