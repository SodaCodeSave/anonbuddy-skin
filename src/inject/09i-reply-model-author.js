// Per-reply model author presentation; deliberately narrow candidate selectors.
// Only the timeline/agent container chain is verified on the real WorkBuddy.
function installReplyModelAuthors({enabled=()=>true}={}){
  const timeline=".conversation-timeline";
  const agentSelector=timeline+" .cr-frame__content > .cr-agent";
  const content=".cr-agent__content";
  const headSel=".cr-agent__header,.cr-agent__head,.cr-agent__header-row,.cr-agent__title-row,.cr-agent__author-row";
  const authorSel=".cr-agent__name,.cr-agent__author-name,.cr-agent__author,.cr-agent__header-name,.cr-agent__title";
  const avatarSel=".cr-agent__avatar,.cr-agent__header-avatar,.cr-agent__author-avatar,.cr-agent__icon";
  const footerSel=".cr-agent__actions,.cr-agent__action-bar,.cr-agent__footer,.cr-agent__action-row,.cr-agent__toolbar,.cr-agent__meta,.cr-message-actions,.cr-message-footer,.cr-frame__actions,.cr-frame__footer,.cr-frame__action-bar,.cr-frame__action-row,.cr-frame__meta,.cr-agent__usage,.cr-agent__token-usage,.cr-token-usage,[class^='cr-agent__'][class*='footer'],[class^='cr-agent__'][class*='action'],[class*=' cr-agent__'][class*='footer'],[class*=' cr-agent__'][class*='action']";
  const modelSel=".cr-agent__model-name,.cr-agent__model-label,.cr-agent__model-info,.cr-agent__model,.cr-agent__action-model,.cr-reply-model,.cr-response-model,.cr-message-model,.cr-message-model-name,.cr-model-name,.cr-model-label,.cr-model-info,.cr-model-display,.cr-model-tag,.cr-model-badge";
  const modelIconSel=".cr-agent__model-icon,.cr-agent__model-logo,.cr-model-icon,.cr-model-logo,.cr-reply-model__icon,.cr-response-model__icon";
  const mark="data-anonbuddy-reply-native",own="data-anonbuddy-reply-model";
  const table=new Map();
  const style=document.createElement("style");style.id="anonbuddy-reply-model-author-style";
  style.textContent="["+mark+"]{display:none!important}["+own+"=label]{font:inherit;color:inherit;white-space:nowrap;min-width:0}["+own+"=icon]{width:1.25em;height:1.25em;object-fit:contain;flex:none;display:inline-block;vertical-align:middle;pointer-events:none}";
  document.head.append(style);
  const within=(agent,el)=>el?.closest(".cr-agent")===agent&&!el.closest(content);
  const cleanName=value=>{
    const name=String(value||"").trim();
    if(name.length<2||name.length>80||/[\x00-\x1f\x7f<>]/.test(name)||!/^[\p{L}\p{N} ._+()\-:/]+$/u.test(name)||/https?:|^(?:WorkBuddy(?: AI)?|Assistant|模型|Model|自动|Auto|复制|Copy|Retry|重新生成|Regenerate)$/i.test(name))return null;
    return name;
  };
  const plainLeaf=el=>!!el&&Array.from(el.childNodes).every(n=>n.nodeType===3)&&!!el.textContent.trim();
  const safeSvg=source=>{
    const ns="http://www.w3.org/2000/svg",tags=new Set(["svg","g","path","rect","circle","ellipse","line","polyline","polygon"]);
    const nums=new Set(["viewBox","x","y","x1","y1","x2","y2","cx","cy","r","rx","ry","width","height","stroke-width","stroke-dasharray","stroke-dashoffset","opacity","fill-opacity","stroke-opacity"]);
    const paint=new Set(["fill","stroke"]);
    const enumAttrs={"fill-rule":new Set(["evenodd","nonzero"]),"clip-rule":new Set(["evenodd","nonzero"]),"stroke-linecap":new Set(["round","butt","square"]),"stroke-linejoin":new Set(["round","bevel","miter"])};
    let count=0;
    const walk=node=>{
      const tag=node.localName;
      if(!tags.has(tag)||++count>128)return null;
      const out=document.createElementNS(ns,tag);
      for(const a of node.attributes){
        const k=a.name,v=a.value;
        if(v.length>4096)return null;
        if(nums.has(k)&&/^[\d.eE+\-,\s%]+$/.test(v))out.setAttribute(k,v);
        else if(paint.has(k)&&/^(?:#[0-9a-f]{3,8}|none|currentColor|transparent|black|white|rgb\([\d,.\s%]+\)|rgba\([\d,.\s%]+\))$/i.test(v))out.setAttribute(k,v);
        else if(k==="d"&&/^[MmZzLlHhVvCcSsQqTtAa0-9.eE+\-,\s]+$/.test(v))out.setAttribute(k,v);
        else if(k==="points"&&/^[\d.eE+\-,\s]+$/.test(v))out.setAttribute(k,v);
        else if(k==="transform"&&/^(?:(?:translate|scale|rotate|matrix|skewX|skewY)\([\d.eE+\-,\s]+\)\s*)+$/.test(v))out.setAttribute(k,v);
        else if(enumAttrs[k]?.has(v))out.setAttribute(k,v);
        // Fail closed on paints requiring references or active content.
        else if(k==="href"||k==="xlink:href"||k==="style"||/^on/i.test(k)||/url\(/i.test(v))return null;
      }
      for(const child of node.children){const safe=walk(child);if(!safe)return null;out.append(safe);}
      return out;
    };
    try{const svg=walk(source);if(!svg||!svg.querySelector("path,rect,circle,ellipse,line,polyline,polygon"))return null;svg.setAttribute("width","20");svg.setAttribute("height","20");return svg;}catch{return null;}
  };
  const copyLoadedImage=source=>{
    if(!source.complete||!source.naturalWidth||!source.naturalHeight||source.naturalWidth>512||source.naturalHeight>512)return null;
    try{const canvas=document.createElement("canvas");canvas.width=Math.min(source.naturalWidth,96);canvas.height=Math.min(source.naturalHeight,96);canvas.getContext("2d").drawImage(source,0,0,canvas.width,canvas.height);const img=document.createElement("img");img.src=canvas.toDataURL("image/png");img.alt="";return img;}catch{return null;}
  };
  const sourceModel=agent=>{
    const metas=[...agent.querySelectorAll(footerSel)].filter(el=>within(agent,el));
    // A model explicitly displayed in the same reply's header is also valid.
    // No fallback to the current input selector, including active responses.
    for(const header of [...agent.querySelectorAll(headSel)].filter(el=>within(agent,el)))if(header.querySelector(modelSel))metas.push(header);
    if(agent.parentElement?.matches(".cr-frame__content")&&agent.parentElement.querySelectorAll(":scope > .cr-agent").length===1)metas.push(...[...agent.parentElement.children].filter(el=>el!==agent&&el.matches(footerSel)));
    const frame=agent.closest(".cr-frame");
    if(frame&&frame.querySelectorAll(".cr-agent").length===1)metas.push(...[...frame.children].filter(el=>el!==agent.parentElement&&el.matches(footerSel)));
    const unique=new Map();
    for(const meta of metas){
      if(meta.closest(content))continue;
      const explicit=[...meta.querySelectorAll(modelSel)];
      const fallback=!explicit.length?[...meta.querySelectorAll("span,div")].slice(0,80).filter(el=>plainLeaf(el)&&/^(?:DeepSeek|GPT[- ]|Claude|Gemini|Kimi|Qwen|MiniMax|GLM|Hy[0-9]|Hunyuan|MiMo|Doubao|豆包|混元|通义|千问|Grok)[\p{L}\p{N} ._+()\-:/]{0,65}$/iu.test(el.textContent.trim())&&el.parentElement?.querySelectorAll(":scope > svg,:scope > img,:scope > span > svg,:scope > span > img").length===1):[];
      for(const model of explicit.length?explicit:fallback){
        if(model.closest(content)||model.closest(".cr-agent")!==meta.closest(".cr-agent")||model.closest("[role=menu],[contenteditable]"))continue;
        const leaves=plainLeaf(model)?[model]:[...model.querySelectorAll("span")].filter(plainLeaf);
        const names=[...new Set(leaves.map(el=>cleanName(el.textContent)).filter(Boolean))];
        if(names.length!==1)continue;
        // A model icon must be inside the actual model container or explicit
        // model-icon wrapper in its own footer, not a generic action SVG.
        const candidateIcons=[...model.querySelectorAll("svg,img")];
        if(!explicit.length&&model.parentElement)candidateIcons.push(...model.parentElement.querySelectorAll(":scope > svg,:scope > img,:scope > span > svg,:scope > span > img"));
        if(!candidateIcons.length)for(const wrap of meta.querySelectorAll(modelIconSel))candidateIcons.push(...wrap.querySelectorAll("svg,img"));
        const icons=[...new Set(candidateIcons)];
        const icon=icons.length===1?icons[0]:null;
        const previous=unique.get(names[0]);
        if(!previous)unique.set(names[0],{name:names[0],icon});
        else if(previous.icon!==icon&&icon&&previous.icon)previous.icon=null;
        else if(!previous.icon&&icon)previous.icon=icon;
      }
    }
    return unique.size===1?[...unique.values()][0]:null;
  };
  const targetAuthor=agent=>{
    let headers=[...agent.querySelectorAll(headSel)].filter(el=>within(agent,el));
    // Some builds render the header as an unclassified sibling before body-row.
    // Only shallow, compact direct-child chrome before the body is eligible.
    if(!headers.length){
      const body=agent.querySelector(":scope > .cr-agent__body-row,:scope > .cr-agent__body");
      if(body)headers=[...agent.children].slice(0,[...agent.children].indexOf(body)).filter(e=>within(agent,e)&&e.getBoundingClientRect().height<=92);
    }
    const labels=[...new Set(headers.flatMap(header=>[...header.querySelectorAll(authorSel+",span,div")].filter(el=>within(agent,el)&&plainLeaf(el)&&/^(?:WorkBuddy|WorkBuddy AI)$/.test(el.textContent.trim()))))];
    if(labels.length!==1)return null;
    const label=labels[0],header=label.closest(headSel)||headers.find(e=>e.contains(label));if(!header)return null;
    let avatars=[...header.querySelectorAll(avatarSel)].filter(el=>within(agent,el)&&!el.closest("button,a,[role=button],[contenteditable]")&&!el.textContent.trim()&&el.querySelectorAll("svg,img").length===1);
    if(!avatars.length){const prev=label.previousElementSibling;if(prev&&within(agent,prev)&&!prev.closest("button,a,[role=button],[contenteditable]")&&!prev.textContent.trim()&&prev.querySelectorAll("svg,img").length===1)avatars=[prev];}
    return {label,avatar:avatars.length===1?avatars[0]:null};
  };
  const clear=record=>{
    record.label?.removeAttribute(mark);record.avatar?.removeAttribute(mark);record.nameNode?.remove();record.iconNode?.remove();
  };
  const sync=()=>{
    const current=new Set(enabled()?[...document.querySelectorAll(agentSelector)]:[]);
    for(const [agent,record] of table)if(!current.has(agent)){clear(record);table.delete(agent);}
    for(const agent of current){
      const target=targetAuthor(agent),model=sourceModel(agent),previous=table.get(agent);
      if(!target||!model){if(previous){clear(previous);table.delete(agent);}continue;}
      const clone=target.avatar&&model.icon?(model.icon.localName==="svg"?safeSvg(model.icon):copyLoadedImage(model.icon)):null;
      const signature=clone?.outerHTML||"";
      if(previous&&previous.label===target.label&&previous.avatar===target.avatar&&previous.name===model.name&&previous.signature===signature&&previous.nameNode.isConnected&&(!previous.iconNode||previous.iconNode.isConnected))continue;
      if(previous)clear(previous);
      const nameNode=document.createElement("span");nameNode.setAttribute(own,"label");nameNode.textContent=model.name;
      target.label.before(nameNode);target.label.setAttribute(mark,"label");
      if(clone&&target.avatar){clone.setAttribute(own,"icon");clone.setAttribute("aria-hidden","true");target.avatar.before(clone);target.avatar.setAttribute(mark,"icon");}
      table.set(agent,{label:target.label,avatar:target.avatar,name:model.name,signature,nameNode,iconNode:clone});
    }
  };
  let pending=false,disposed=false;
  const schedule=()=>{if(pending||disposed)return;pending=true;queueMicrotask(()=>{pending=false;if(!disposed)sync();});};
  const observer=new MutationObserver(records=>{
    if(records.some(r=>{
      const e=r.target.nodeType===1?r.target:r.target.parentElement;
      if(e?.closest(content)||e?.closest("["+own+"]"))return false;
      if(e?.closest(timeline))return true;
      return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(timeline)||n.querySelector(timeline)));
    }))schedule();
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["class","src","d","fill","stroke"]});
  const timer=setInterval(schedule,1500);
  sync();
  return {sync,dispose(){disposed=true;clearInterval(timer);observer.disconnect();for(const record of table.values())clear(record);table.clear();style.remove();}};
}

  const REPLY_AUTHOR_KEY="anonbuddySkinReplyModelAuthor";
  const replyModelAuthorEnabled=()=>{try{return localStorage.getItem(REPLY_AUTHOR_KEY)!=="0";}catch{return true;}};
  const replyModelAuthors=installReplyModelAuthors({enabled:()=>data.fixedThemePolicy&&!isChildWindow&&!isRestorePaused()&&replyModelAuthorEnabled()});
  const setReplyModelAuthorEnabled=value=>{
    try{localStorage.setItem(REPLY_AUTHOR_KEY,value?"1":"0");}catch{return false;}
    replyModelAuthors.sync();settingsPane?.__syncReplyAuthor?.();return true;
  };
  const onReplyAuthorStorage=e=>{if(e.key===REPLY_AUTHOR_KEY||e.key===RESTORE_PAUSED_KEY||e.key===null){replyModelAuthors.sync();settingsPane?.__syncReplyAuthor?.();}};
  window.addEventListener("storage",onReplyAuthorStorage);
  const disposeReplyModelAuthors=()=>{window.removeEventListener("storage",onReplyAuthorStorage);replyModelAuthors.dispose();};
