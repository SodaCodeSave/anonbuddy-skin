  // Native chat scroll controls can be wrapped in a classless gradient overlay.
  // Identify only wide, shallow bottom-edge decorations, never message content,
  // composer controls, images, tooltips, or popovers. Do not hide the element:
  // removing its paint preserves the genuine scroll-to-bottom control.
  const CHAT_FADE_MARKS=["data-anonbuddy-chat-fade","data-anonbuddy-chat-fade-before","data-anonbuddy-chat-fade-after"];
  let chatFadeMarked=new Set(),chatStatusMarked=new Set(),chatFadeTimer=0;
  const clearChatFade=()=>{
    for(const e of chatFadeMarked)for(const attr of CHAT_FADE_MARKS)e.removeAttribute(attr);
    chatFadeMarked.clear();
    for(const e of chatStatusMarked)e.removeAttribute("data-anonbuddy-chat-status");
    chatStatusMarked.clear();
  };
  const chatFadeVisible=e=>{
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&!e.closest("[hidden],[aria-hidden=true]");
  };
  // WorkBuddy builds sometimes render the run status as a classless span
  // inside an assistant frame. Recognize only the small, fixed native labels;
  // never inspect rendered message/Markdown/code or model input.
  const nativeStatusLabel=/^(?:深度思考(?:中)?|正在深度思考|思考中|正在思考|等待模型响应|正在等待模型响应|等待模型回复|等待工具响应|正在等待工具响应|正在生成|生成中|正在调用工具|正在推理|推理中|Thinking|Deep thinking|Waiting for model response|Waiting for tool response|Generating)(?:[\s…\.·:：-]*(?:\d+(?:\.\d+)?\s*(?:s|秒|ms))?)?$/iu;
  const markNativeChatStatus=timeline=>{
    const skip=".cr-markdown,pre,code,.cr-widget-card,.cr-code-like-box,.cr-input-box,[contenteditable=true],[role=dialog],[role=menu],[role=tooltip],.wb-popover,[class*=-dropdown-menu],[class*=-context-menu]";
    // Virtual documents can contain large code/message subtrees, so walk
    // only assistant frames, stop at excluded branches, and cap traversal.
    const frameCandidates=[...timeline.querySelectorAll(".cr-agent")];
    const visibleAgents=(frameCandidates.length?frameCandidates:[...timeline.querySelectorAll(".cr-frame__content")]).filter(e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&chatFadeVisible(e);}).slice(0,35);
    for(const agent of visibleAgents){
      const queue=[agent];let seen=0;
      for(let i=0;i<queue.length&&seen<420;i++){
        const e=queue[i];if(e.closest(skip))continue;
        seen++;
        if(/^(DIV|SPAN|P|BUTTON|SUMMARY|LABEL)$/i.test(e.tagName)){
          const direct=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue||"").join("").trim();
          if(direct.length<=64&&nativeStatusLabel.test(direct)){
            const r=e.getBoundingClientRect();if(r.width&&r.height){
              e.setAttribute("data-anonbuddy-chat-status","1");chatStatusMarked.add(e);
              const parent=e.parentElement;
              if(parent&&parent!==agent&&!parent.closest(skip)&&parent.childElementCount===1&&parent.textContent.trim()===direct&&parent.getBoundingClientRect().height<64&&Number(getComputedStyle(parent).opacity)<.85){
                parent.setAttribute("data-anonbuddy-chat-status","1");chatStatusMarked.add(parent);
              }
            }
          }
        }
        for(const child of e.children)if(queue.length<450&&!child.matches("svg,img,video,canvas,iframe,pre,code"))queue.push(child);
      }
    }
  };
  const scanChatFade=()=>{
    chatFadeTimer=0;clearChatFade();
    const html=document.documentElement;
    if(stopped||isChildWindow||isRestorePaused()||!data.fixedThemePolicy||html.dataset.anonbuddyWallpaperActive!=="1"||html.dataset.anonbuddyWallpaperChat!=="1")return;
    const timelines=[...document.querySelectorAll('#root .conversation-timeline')].filter(chatFadeVisible);
    if(timelines.length!==1)return;
    const timeline=timelines[0],shell=timeline.closest(".conversation-shell")||timeline;
    markNativeChatStatus(timeline);
    const t=timeline.getBoundingClientRect();
    if(t.height<80||t.width<240)return;
    const gradient=s=>/linear-gradient\(/i.test(s.backgroundImage||"");
    const positioned=s=>["absolute","fixed","sticky"].includes(s.position);
    const px=v=>/^-?\d+(?:\.\d+)?px$/.test(v)?parseFloat(v):null;
    const atBottom=(x,y,w,h)=>w>=t.width*.45&&h>0&&h<=180&&x<t.right&&x+w>t.left&&y>=t.bottom-190&&y<=t.bottom+12&&y+h>=t.bottom-44&&y+h<=t.bottom+32;
    const ignored=e=>e.closest(".cr-document,.cr-frame,.cr-agent,.cr-markdown,.cr-input-box,.cr-input-container,.wb-popover,[role=dialog],[role=menu],[role=tooltip],[class*=-dropdown-menu],[class*=-context-menu],button,a,svg");
    // Traverse chrome branches only. Virtual message/document trees may have
    // thousands of nodes; never enumerate or style them to find a decoration.
    const candidates=[shell],seen=new Set();
    for(let i=0;i<candidates.length&&i<260;i++){
      const e=candidates[i];if(seen.has(e)||ignored(e))continue;seen.add(e);
      for(const child of e.children)if(/^(DIV|SPAN|SECTION|FOOTER)$/i.test(child.tagName)&&candidates.length<260)candidates.push(child);
      const r=e.getBoundingClientRect();
      if(!r.width||!r.height||r.bottom<t.top||r.top>t.bottom+45)continue;
      const s=getComputedStyle(e);
      if(gradient(s)&&positioned(s)&&atBottom(r.x,r.y,r.width,r.height)&&!e.querySelector(".cr-input-container,.cr-document,.cr-agent")){
        e.setAttribute(CHAT_FADE_MARKS[0],"1");chatFadeMarked.add(e);
      }
      for(const [n,pseudo] of [[1,"::before"],[2,"::after"]]){
        const ps=getComputedStyle(e,pseudo);
        if(ps.content==="none"||ps.content==="normal"||!gradient(ps)||!positioned(ps))continue;
        const h=px(ps.height),top=px(ps.top),bottom=px(ps.bottom);
        if(h===null||top===null&&bottom===null)continue;
        const basis=ps.position==="fixed"?{x:0,y:0,width:innerWidth,height:innerHeight}:r;
        const w=px(ps.width)??basis.width,x=basis.x+(px(ps.left)??0),y=top!==null?basis.y+top:basis.y+basis.height-bottom-h;
        if(atBottom(x,y,w,h)){e.setAttribute(CHAT_FADE_MARKS[n],"1");chatFadeMarked.add(e);}
      }
    }
  };
  const scheduleChatFade=()=>{
    if(stopped||chatFadeTimer)return;
    chatFadeTimer=setTimeout(scanChatFade,180);
  };
  const chatFadeObserver=new MutationObserver(records=>{
    if(records.some(r=>{
      const e=r.target.nodeType===1?r.target:r.target.parentElement;
      if(e?.closest?.(".cr-markdown,pre,code,.cr-input-box"))return false;
      return r.type==="childList"||r.target===document.documentElement||e?.closest?.(".conversation-shell,.conversation-timeline");
    }))scheduleChatFade();
  });
  chatFadeObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["class","style","hidden","aria-hidden"]});
  chatFadeObserver.observe(document.documentElement,{attributes:true,attributeFilter:["data-anonbuddy-wallpaper-active","data-anonbuddy-wallpaper-chat","data-anonbuddy-skin","data-anonbuddy-layout"]});
  document.addEventListener("scroll",scheduleChatFade,true);
  window.addEventListener("resize",scheduleChatFade);
  const disposeChatFade=()=>{
    clearTimeout(chatFadeTimer);chatFadeObserver.disconnect();document.removeEventListener("scroll",scheduleChatFade,true);window.removeEventListener("resize",scheduleChatFade);clearChatFade();
  };
  scheduleChatFade();
