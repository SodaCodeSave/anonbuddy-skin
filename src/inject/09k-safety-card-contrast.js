  // Native inline approval cards use a light surface even in wallpaper chats.
  // Do not change their layout, warnings, buttons, handlers, or approval state.
  const SAFETY_CARD="data-anonbuddy-native-safety-card",SAFETY_INK="data-anonbuddy-safety-ink";
  let safetyMarked=new Set(),safetyTimer=0;
  const safetyIgnored=".cr-markdown,.cr-text-block,pre,code,.cr-input-editor-host,[contenteditable=true],.wb-popover,[role=menu],[role=tooltip],#anonbuddy-skin-menu";
  const clearSafetyContrast=()=>{
    for(const e of safetyMarked){e.removeAttribute(SAFETY_CARD);e.removeAttribute(SAFETY_INK);}
    safetyMarked.clear();
  };
  const safetyRgba=value=>{
    const m=String(value||"").match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
    return m?[Number(m[1]),Number(m[2]),Number(m[3]),m[4]===undefined?1:Number(m[4])]:null;
  };
  const safetyLum=rgb=>rgb.slice(0,3).map(v=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
  const safetyRectVisible=e=>{
    if(!e?.isConnected||e.closest("[hidden],[aria-hidden=true]"))return false;
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&s.display!=="none"&&s.visibility!=="hidden";
  };
  const safetyDirectText=e=>[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue||"").join("").replace(/\s+/g," ").trim();
  const safetyWarning=text=>/高风险命令|检测到批量删除操作|high.risk command/i.test(text);
  const safetyAllow=text=>/^(?:允许本次|本次会话内始终允许|允许此操作|允许执行|批准本次|Allow(?: once| this| for this session)|Approve)/i.test(text);
  const safetyCancel=text=>/^(?:取消(?:删除|执行|操作|本次)?|拒绝(?:删除|执行|操作|本次)?|不允许|Cancel|Deny|Reject)/i.test(text);
  const safetyClass=e=>/(?:^|\s)(?:cr|wb|workbuddy)-(?:[a-z0-9_-]*(?:permission|approval|risk|confirm))[a-z0-9_-]*(?:\s|$)/i.test(e.className||"");
  const safetyNodes=(root,limit)=>{
    const nodes=[],q=[root];
    for(let i=0;i<q.length&&nodes.length<limit;i++){
      const e=q[i];if(e.closest(safetyIgnored))continue;
      nodes.push(e);
      for(const ch of e.children)if(q.length<limit*2&&!ch.matches("svg,img,video,canvas,iframe,script,style"))q.push(ch);
    }
    return nodes;
  };
  const lightSafetyCard=e=>{
    if(!safetyRectVisible(e)||e.closest(safetyIgnored)||e.matches("button,label,span,a,input,summary"))return false;
    const r=e.getBoundingClientRect(),bg=safetyRgba(getComputedStyle(e).backgroundColor);
    if(r.width<220||r.height<65||r.height>Math.min(560,innerHeight*.9)||!bg||bg[3]<.82||safetyLum(bg)<.72)return false;
    const nodes=safetyNodes(e,160);let allow=false,cancel=false,warn=false;
    for(const n of nodes){const t=safetyDirectText(n);if(!t||t.length>160)continue;allow||=safetyAllow(t);cancel||=safetyCancel(t);warn||=safetyWarning(t);}
    return allow&&cancel&&(warn||safetyClass(e)||e.matches('[role="alertdialog"],[role="dialog"]'));
  };
  const scanSafetyContrast=()=>{
    safetyTimer=0;clearSafetyContrast();
    const h=document.documentElement;
    if(stopped||isChildWindow||isRestorePaused()||!data.fixedThemePolicy||h.dataset.anonbuddyWallpaperActive!=="1"||h.dataset.anonbuddyWallpaperChat!=="1")return;
    const scope=[...document.querySelectorAll('#root .conversation-shell,[role="alertdialog"],[role="dialog"],[class*="permission-confirm"],[class*="approval-card"],[class*="risk-confirm"]')].filter(safetyRectVisible);
    const cards=new Set();
    for(const root of scope.slice(0,12)){
      for(const e of safetyNodes(root,900)){
        const text=safetyDirectText(e);
        if(text.length>160||!safetyWarning(text)&&!safetyAllow(text)&&!safetyCancel(text)&&!safetyClass(e))continue;
        for(let n=e,depth=0;n&&n!==document.body&&depth<10;n=n.parentElement,depth++){
          if(lightSafetyCard(n)){cards.add(n);break;}
        }
      }
    }
    for(const card of cards){
      if([...cards].some(other=>other!==card&&card.contains(other)))continue;
      const nodes=safetyNodes(card,250);
      // Record only the actual unreadable neutral foregrounds and known
      // high-risk warning labels. Semantic red/blue/green colors stay native.
      for(const e of nodes){
        let t=safetyDirectText(e);
        if(!t||!safetyRectVisible(e))continue;
        const st=getComputedStyle(e);
        const chosen=safetyRgba(st.webkitTextFillColor)||safetyRgba(st.color);
        if(!chosen)continue;
        const neutral=Math.max(...chosen.slice(0,3))-Math.min(...chosen.slice(0,3))<=36;
        if(!neutral)continue;
        const rgb=chosen.slice(0,3).map(v=>v*chosen[3]+255*(1-chosen[3]));
        if(1.05/(safetyLum(rgb)+.05)>=4.5)continue;
        const warning=/^(?:高风险命令[，,：:]?\s*可能影响系统稳定性|高风险命令|high.risk command)/i.test(t);
        const disabled=!!e.closest("[disabled],[aria-disabled=true]")||!!e.closest("label")?.control?.disabled;
        e.setAttribute(SAFETY_INK,warning?"warning":disabled?"muted":"text");safetyMarked.add(e);
      }
      card.setAttribute(SAFETY_CARD,"1");safetyMarked.add(card);
    }
  };
  const scheduleSafetyContrast=()=>{if(stopped||safetyTimer)return;safetyTimer=setTimeout(scanSafetyContrast,120);};
  const safetyObserver=new MutationObserver(records=>{
    if(records.some(r=>{const e=r.target.nodeType===1?r.target:r.target.parentElement;return !e?.closest(safetyIgnored);}))scheduleSafetyContrast();
  });
  safetyObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["class","style","hidden","aria-hidden","disabled","aria-disabled"]});
  safetyObserver.observe(document.documentElement,{attributes:true,attributeFilter:["data-anonbuddy-wallpaper-active","data-anonbuddy-wallpaper-chat","data-anonbuddy-skin","data-anonbuddy-layout"]});
  window.addEventListener("resize",scheduleSafetyContrast);
  const disposeSafetyContrast=()=>{clearTimeout(safetyTimer);safetyObserver.disconnect();window.removeEventListener("resize",scheduleSafetyContrast);clearSafetyContrast();};
  scheduleSafetyContrast();
