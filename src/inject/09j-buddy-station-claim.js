  // Optional daily free reward. Only invoke the genuinely visible UI button;
  // no private endpoint, account data, confirmation dialogs, or retries.
  const buddyStationClaim=(()=>{
    const ENABLE_KEY="anonbuddyBuddyStationAutoClaim", ATTEMPT_KEY="anonbuddyBuddyStationAttempt";
    const TITLE="Buddy加油站",CTA="立即领取";
    const INVALID=Object.freeze({invalid:true});
    let observer=null,timer=0,running=false,lastState="",disposed=false;
    const dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
    const mainWindow=()=>!isChildWindow&&window.top===window&&document.body.dataset.applicationName==="workbuddy";
    const norm=s=>String(s||"").replace(/\s+/g,"").trim();
    const visible=e=>{
      if(!e?.isConnected||!e.getClientRects().length||e.closest("[hidden],[aria-hidden=true]"))return false;
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      if(!r.width||!r.height||r.bottom<=0||r.right<=0||r.top>=innerHeight||r.left>=innerWidth||s.display==="none"||s.visibility==="hidden")return false;
      for(let n=e;n&&n!==document.documentElement;n=n.parentElement)if(Number(getComputedStyle(n).opacity)===0)return false;
      return true;
    };
    const active=b=>visible(b)&&!b.disabled&&b.getAttribute("aria-disabled")!=="true"&&!b.closest("[inert]");
    const exact=b=>norm(b.innerText)===CTA;
    const locate=()=>{
      const side=document.querySelector('#root [data-view-id="sidebar"]')||document.querySelector('#root .conversation-sidebar');
      if(!visible(side))return null;
      const sr=side.getBoundingClientRect(),matches=[];
      // The promotion may be portal-mounted but its button must be inside
      // the actual sidebar's lower half, not a chat or a settings dialog.
      for(const b of document.querySelectorAll("button,[role=button]")){
        if(!exact(b)||!active(b)||b.closest('[role="dialog"],.settings-modal,[role="menu"],[class*="-dropdown-menu"],[class*="-context-menu"],.conversation-timeline'))continue;
        const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        if(x<sr.left||x>sr.right||y<sr.top+sr.height*.5||y>sr.bottom)continue;
        const hit=document.elementFromPoint(x,y);
        if(!hit||!b.contains(hit))continue;
        for(let n=b.parentElement,depth=0;n&&n!==document.body&&depth<9;n=n.parentElement,depth++){
          if(!/^(DIV|SECTION|ARTICLE|LI)$/.test(n.tagName)||!visible(n))continue;
          const text=norm(n.innerText),rect=n.getBoundingClientRect();
          if(text.length>260||rect.width>sr.width+20||rect.height>Math.min(300,sr.height*.55))continue;
          if(!text.includes(TITLE)||!/每日可领100积分[，,]?有效期为领取之日起1个月/.test(text)||/已领取|领取成功|明日再来|活动已结束|付费|购买|充值|订阅|支付/.test(text))continue;
          const ctas=[...n.querySelectorAll("button,[role=button]")].filter(q=>exact(q)&&active(q));
          if(ctas.length===1&&ctas[0]===b){matches.push(b);break;}
        }
      }
      return matches.length===1?matches[0]:null;
    };
    const enabled=()=>{try{return localStorage.getItem(ENABLE_KEY)==="1";}catch{return false;}};
    const readAttempt=()=>{
      try{const raw=localStorage.getItem(ATTEMPT_KEY);if(raw===null)return null;const x=JSON.parse(raw);return x&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)&&x.status==="attempted"&&Number.isFinite(x.at)?x:INVALID;}catch{return INVALID;}
    };
    const syncUi=()=>{try{settingsPane?.__syncBuddyStationClaim?.();}catch{}};
    const status=()=>{
      if(!enabled())return "默认关闭。开启后仅点击每日免费积分按钮。";
      if(isRestorePaused())return "个性化已暂停，不会自动领取。";
      const rec=readAttempt();
      if(rec===INVALID)return "防重复记录不可读，已安全停止。";
      if(rec?.day===dayKey())return "今日已尝试点击一次；积分是否到账以原生页面为准。";
      if(lastState==="locks-unavailable")return "当前环境无法安全防止跨窗口重复，未点击。";
      if(lastState==="storage-failed")return "无法记录今日领取尝试，未点击。";
      return "已开启；等待主窗口唯一可见的免费领取卡片。";
    };
    const eligible=()=>!disposed&&!stopped&&data.fixedThemePolicy&&enabled()&&mainWindow()&&!isRestorePaused()&&document.visibilityState==="visible";
    const scan=async()=>{
      timer=0;
      if(running||!eligible())return;
      const previous=readAttempt();if(previous===INVALID||previous?.day===dayKey()){syncUi();return;}
      const first=locate();if(!first){syncUi();return;}
      if(!navigator.locks||typeof navigator.locks.request!=="function"){lastState="locks-unavailable";syncUi();return;}
      running=true;const day=dayKey();
      try{
        await navigator.locks.request("anonbuddy-buddy-station-"+day,{mode:"exclusive",ifAvailable:true},lock=>{
          if(!lock||!eligible()||dayKey()!==day)return;
          const prior=readAttempt();if(prior===INVALID||prior?.day===day)return;
          const latest=locate();if(!latest||latest!==first)return;
          // Record before click; a crashed or reloaded renderer never repeats.
          try{localStorage.setItem(ATTEMPT_KEY,JSON.stringify({day,status:"attempted",at:Date.now()}));}catch{lastState="storage-failed";return;}
          lastState="attempted";try{latest.click();}catch{}
        });
      }catch{lastState="locks-unavailable";}
      finally{running=false;syncUi();}
    };
    const queue=()=>{if(disposed||!enabled()||timer)return;timer=setTimeout(scan,250);};
    const start=()=>{
      if(!mainWindow()||observer||!enabled())return;
      observer=new MutationObserver(records=>{
        if(records.some(r=>r.type==="childList"||r.target.closest?.('[data-view-id="sidebar"],.conversation-sidebar')))queue();
      });
      observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["disabled","aria-disabled","hidden","class","style"]});
      queue();
    };
    const stop=()=>{observer?.disconnect();observer=null;clearTimeout(timer);timer=0;};
    const setEnabled=value=>{
      try{if(value)localStorage.setItem(ENABLE_KEY,"1");else localStorage.removeItem(ENABLE_KEY);}catch{return false;}
      lastState="";if(value)start();else stop();syncUi();return true;
    };
    const storage=e=>{
      if(e.key===ENABLE_KEY||e.key===null){if(enabled())start();else stop();lastState="";}
      if([ENABLE_KEY,ATTEMPT_KEY,RESTORE_PAUSED_KEY,null].includes(e.key)){queue();syncUi();}
    };
    const onVisible=()=>queue();
    window.addEventListener("storage",storage);window.addEventListener("focus",onVisible);document.addEventListener("visibilitychange",onVisible);
    const interval=setInterval(queue,60000); // handles a window left open past local midnight
    if(enabled())start();
    return {enabled,setEnabled,status,scan:queue,dispose:()=>{disposed=true;stop();clearInterval(interval);window.removeEventListener("storage",storage);window.removeEventListener("focus",onVisible);document.removeEventListener("visibilitychange",onVisible);}};
  })();
