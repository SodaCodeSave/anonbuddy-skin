  // Local-only raster replacement for a dedicated composer Buddy visual.
  // The two composer scopes are present in the upstream stylesheet; Buddy class
  // names are conservative compatibility candidates, not verified host contracts.
  const BUDDY_KEY="anonbuddySkinBuddyImage";
  const BUDDY_LOC_KEY="anonbuddySkinBuddyLocation";
  const BUDDY_REPORT_KEY="anonbuddySkinBuddyReport";
  // Retire any request persisted by the old interactive picker.
  try{localStorage.removeItem("anonbuddySkinBuddyPicker");}catch{}
  document.getElementById(data.menuId+"-buddy-picker")?.remove();
  const BUDDY_MARK="data-anonbuddy-buddy-image";
  const BUDDY_DIRECT="data-anonbuddy-buddy-direct";
  const BUDDY_OVERLAY="data-anonbuddy-buddy-overlay";
  const buddyOverlays=new Map();
  const BUDDY_SCOPE=".wb-home-input-slot,.cr-input-container";
  const BUDDY_TARGET=".wb-buddy-avatar,.wb-buddy-character,.wb-buddy-mascot,.wb-home-input-buddy,.wb-home-input-slot__buddy,.wb-home-input-slot__mascot,.wb-home-buddy,.wb-home-buddy__avatar,.cr-input-buddy,.cr-input-container__buddy,.cr-input-container__mascot,.cr-input-buddy-avatar,.buddy-avatar,.buddy-mascot,.buddy-character,[data-role='composer-buddy'],[data-role='buddy-mascot'],[data-role='buddy-avatar'],[data-testid='composer-buddy'],[data-testid='buddy-avatar']";
  const BUDDY_LIMIT=512*1024;
  const validBuddyData=value=>typeof value==="string"&&value.length<=BUDDY_LIMIT&&/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  const readBuddyImage=()=>{try{const value=localStorage.getItem(BUDDY_KEY);return validBuddyData(value)?value:null;}catch{return null;}};
  let buddyImage=readBuddyImage(), buddyMarked=new Set(), buddyPending=false, buddyEpoch=0,buddyImportTicket=0;
  const buddyStyle=document.createElement("style");
  buddyStyle.id=data.menuId+"-buddy-style";
  document.head.append(buddyStyle);
  const isBuddyVisual=el=>el.matches("img,svg,canvas,video,picture");
  const canUseBuddyWrapper=(el,scope,manual=false)=>{
    if(!el||!el.matches("div,span,button")||el.matches(BUDDY_SCOPE))return false;
    if(!scope.contains(el)&&!manual){
      // Native Buddy may protrude above the home composer rather than be a child.
      // Only accept a dedicated immediate sibling in the known home route, near the input edge.
      if(el.parentElement!==scope.parentElement||!scope.closest(".wb-home-route,.wb-home-page")||el.closest(BUDDY_SCOPE))return false;
      const a=el.getBoundingClientRect(),b=scope.getBoundingClientRect();
      if(a.right<b.left||a.left>b.right||a.bottom<b.top-100||a.top>b.top+80)return false;
    }
    if(el.closest(".settings-modal,.settings-modal-overlay,[data-view-id=sidebar],.conversation-list-content,[data-wb-plugin-pane],[data-anonbuddy-picker]"))return false;
    if(manual&&el.closest("button,a,[role=button],[contenteditable],label"))return false;
    if(el.querySelector("textarea,input,[contenteditable],button,a,[role=button],iframe,form"))return false;
    // No text, labels, task controls, or unrelated avatar siblings may be hidden.
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walker.nextNode())if(walker.currentNode.textContent.trim()&&!walker.currentNode.parentElement.closest("svg"))return false;
    const visuals=[...el.children].filter(child=>isBuddyVisual(child)||child.querySelector("img,svg,canvas,video,picture"));
    if(!visuals.length||visuals.length!==el.children.length||(!manual&&visuals.length!==1))return false;
    const rect=el.getBoundingClientRect();
    return rect.width>=8&&rect.height>=8&&rect.width<=320&&rect.height<=320;
  };
  // Migration from the old picker stores only a bounded class signature and tag, never a
  // user's ID, URL, visible text, arbitrary selector or index into a changing list.
  const safeBuddyClass=token=>typeof token==="string"&&/^[A-Za-z_][A-Za-z0-9_-]{1,79}$/.test(token)&&!/^(?:active|selected|hover|open|visible|hidden|disabled|loaded|loading|animating|dark|light)$/i.test(token);
  const buddyClasses=node=>[...node.classList].filter(safeBuddyClass).slice(0,4);
  const validBuddyLocation=value=>value&&["DIV","SPAN","IMG","CANVAS","VIDEO"].includes(value.tag)&&Array.isArray(value.classes)&&value.classes.length<=4&&value.classes.every(safeBuddyClass)&&["IMG","SVG","CANVAS","VIDEO","PICTURE","BACKGROUND"].includes(value.visualTag)&&Array.isArray(value.visualClasses)&&value.visualClasses.length<=4&&value.visualClasses.every(safeBuddyClass)&&(value.classes.length||value.visualClasses.length);
  const readBuddyLocation=()=>{try{const value=JSON.parse(localStorage.getItem(BUDDY_LOC_KEY)||"null");return validBuddyLocation(value)?value:null;}catch{return null;}};
  let buddyLocation=readBuddyLocation();
  const buddyMain=()=>!/[?&](?:windowKind|windowAppId)=/i.test(location.search)&&document.body.getAttribute("data-application-name")==="workbuddy";
  const homeComposerScopes=()=>buddyMain()?[...document.querySelectorAll(BUDDY_SCOPE)].filter(scope=>scope.matches(".wb-home-input-slot")||scope.closest(".wb-home-route,.wb-home-page")||scope.closest("[data-view-id=main-content]")?.querySelector(".wb-home-header__title")):[];
  const buddyRect=el=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};
  const directBuddyFixedSize=el=>{
    // CSS content may change intrinsic image dimensions after decoding. Only
    // offer direct elements with two explicitly resolved CSS dimensions.
    try{
      const map=el.computedStyleMap();
      return !/^(?:auto|min-content|max-content|fit-content|stretch)$/i.test(String(map.get("width")))&&!/^(?:auto|min-content|max-content|fit-content|stretch)$/i.test(String(map.get("height")));
    }catch{return !!el.style.width&&!!el.style.height&&!/auto/i.test(el.style.width+" "+el.style.height);}
  };
  const cornerBuddyCandidates=()=>{
    const out=new Map();
    for(const scope of homeComposerScopes()){
      const input=scope.querySelector("textarea,[contenteditable=true]");
      const box=(input||scope).getBoundingClientRect();
      if(box.width<120||box.height<24)continue;
      // User's Buddy sits above the right edge; limit to a bounded corner of the
      // actual editor, even if the native visual is a sibling two levels up.
      const root=scope.closest(".wb-home-route,.wb-home-page")||scope.parentElement?.parentElement?.closest("[data-view-id=main-content]")&&scope.parentElement.parentElement||scope.parentElement;
      if(!root)continue;
      const register=(el,visual,background=false)=>{
        if([...el.classList,...visual.classList].some(c=>/avatar|profile|user-photo|account|toolbar|control|send|attach|icon-button|toolbar-action|notification-badge|dropdown-menu|model-picker/i.test(c)&&!/buddy|mascot/i.test(c)))return false;
        const r=el.getBoundingClientRect(), center=r.left+r.width/2;
        if(r.width<18||r.height<18||r.width>220||r.height>180||center<box.left+box.width*.65||r.left>box.right+72||r.bottom<box.top-130||r.top>box.top+35||r.bottom>box.top+100||r.bottom<=0||r.right<=0||r.top>=innerHeight||r.left>=innerWidth)return false;
        const descriptor={tag:el.tagName.toUpperCase(),classes:buddyClasses(el),visualTag:background?"BACKGROUND":visual.tagName.toUpperCase(),visualClasses:background?[]:buddyClasses(visual)};
        if(!validBuddyLocation(descriptor))return false;
        // Unknown mascots must protrude above the editor near its right edge,
        // not merely be an arbitrary small icon anywhere in the input.
        const confident=center>=box.left+box.width*.75&&r.width>=32&&r.height>=20&&r.width/r.height>=.5&&r.width/r.height<=4.5&&r.top<=box.top+8&&r.bottom>=box.top-100&&r.bottom<=box.top+50;
        if(!out.has(el))out.set(el,{descriptor,confident});
        return true;
      };
      for(const visual of root.querySelectorAll("img,svg,canvas,video,picture")){
        if(visual.closest("button,a,[role=button],[contenteditable],.settings-modal,[data-view-id=sidebar],[data-anonbuddy-picker]"))continue;
        let el=visual.parentElement,found=false;
        for(let depth=0;el&&el!==root&&depth<3;depth++,el=el.parentElement){
          if(canUseBuddyWrapper(el,scope,true)&&register(el,visual)){found=true;break;}
        }
        // For a directly positioned native raster/canvas without a dedicated
        // wrapper, CSS content replacement is tried only with a layout check.
        if(!found&&visual.matches("img,canvas,video")&&buddyClasses(visual).length&&directBuddyFixedSize(visual))register(visual,visual);
      }
      // Pure CSS sprites are also possible. Only empty, inert, dedicated classed
      // elements in the bounded corner can be selected; never inspect/store URLs.
      for(const el of root.querySelectorAll("div[class]:empty,span[class]:empty")){
        if(el.closest("button,a,[role=button],[contenteditable],.settings-modal,[data-view-id=sidebar],[data-anonbuddy-picker]")||!buddyClasses(el).length)continue;
        const paint=getComputedStyle(el).backgroundImage;
        if(paint!=="none"&&paint.includes("url("))register(el,el,true);
      }
    }
    return [...out].map(([el,record])=>({el,...record,rect:buddyRect(el)})).filter(candidate=>!Array.from(out.keys()).some(other=>other!==candidate.el&&candidate.el.contains(other)));
  };
  const descriptorMatches=(candidate,loc)=>candidate.tag===loc.tag&&candidate.visualTag===loc.visualTag&&loc.classes.every(c=>candidate.classes.includes(c))&&loc.visualClasses.every(c=>candidate.visualClasses.includes(c));
  const migratedBuddyMatch=candidates=>{
    if(!buddyLocation)return [];
    const matches=candidates.filter(c=>descriptorMatches(c.descriptor,buddyLocation));
    return matches.length===1?[matches[0].el]:[];
  };
  const knownBuddyWrappers=()=>{
    if(!buddyMain())return [];

    const candidates=new Set();
    for(const scope of homeComposerScopes()){
      const matches=[...scope.querySelectorAll(BUDDY_TARGET)];
      if(scope.closest(".wb-home-route,.wb-home-page"))for(const sibling of scope.parentElement.children){
        if(sibling!==scope && sibling.matches(BUDDY_TARGET))matches.push(sibling);
      }
      for(const match of matches){
        const el=isBuddyVisual(match)?match.parentElement:match;
        if(canUseBuddyWrapper(el,scope)&&!el.closest("button,a,[role=button],[contenteditable],label"))candidates.add(el);
      }
    }
    // If different nested candidates identify the same image, keep only the innermost.
    return [...candidates].filter(el=>![...candidates].some(other=>other!==el&&el.contains(other)));
  };
  // The former picker's bounded corner classifier is the fallback, but now
  // an unknown visual must also be the sole plausible corner mascot. Never
  // guess between equally plausible visuals; explicit semantic names and a
  // previously confirmed, still-valid descriptor are stronger evidence.
  const automaticBuddyChoice=()=>{
    if(!buddyMain())return {targets:[],candidates:[],reason:"no-home"};
    const candidates=cornerBuddyCandidates();
    const migrated=migratedBuddyMatch(candidates);
    if(migrated.length===1)return {targets:migrated,candidates,reason:"migrated"};
    const known=knownBuddyWrappers();
    if(known.length===1)return {targets:known,candidates,reason:"known"};
    if(known.length>1)return {targets:[],candidates,reason:"ambiguous"};
    const plausible=candidates.filter(c=>c.confident);
    // All plausible candidates must be unique and have a real dedicated visual.
    if(plausible.length===1)return {targets:[plausible[0].el],candidates,reason:"corner"};
    return {targets:[],candidates,reason:plausible.length>1?"ambiguous":homeComposerScopes().length?"unmatched":"no-home"};
  };
  const findBuddyWrappers=()=>automaticBuddyChoice().targets;
  const buddyDiagnostic=()=>{
    const choice=automaticBuddyChoice();
    return {matched:choice.targets.length,applied:buddyMarked.size,scopes:homeComposerScopes().length,migrated:!!buddyLocation,reason:choice.reason,
      candidates:choice.candidates.slice(0,24).map(({descriptor,rect,confident})=>({tag:descriptor.tag,classes:descriptor.classes,visualTag:descriptor.visualTag,visualClasses:descriptor.visualClasses,rect,confident}))};
  };
  // A local, non-content fingerprint distinguishes reports for successive images.
  const buddyFingerprint=value=>{if(!value)return "";let hash=2166136261;for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);return value.length+":"+(hash>>>0).toString(16);};
  let buddyImageToken=buddyFingerprint(buddyImage),lastBuddyReport="";
  const readBuddyReport=()=>{try{const report=JSON.parse(localStorage.getItem(BUDDY_REPORT_KEY)||"null");return report?.image===buddyImageToken?report:null;}catch{return null;}};
  const publishBuddyReport=state=>{
    if(!buddyMain())return;
    const report=JSON.stringify({image:buddyImageToken,state});
    try{if(lastBuddyReport!==report||localStorage.getItem(BUDDY_REPORT_KEY)!==report){localStorage.setItem(BUDDY_REPORT_KEY,report);lastBuddyReport=report;}}catch{}
  };
  // Canvas/video paint ignores CSS content in Chromium. A plugin-owned,
  // pointer-transparent sibling can cover only the exact visual rectangle
  // without editing the native canvas, decoding logic, or parent layout.
  const mountBuddyOverlay=el=>{
    let overlay=buddyOverlays.get(el);
    if(!overlay?.isConnected){overlay=document.createElement("span");overlay.setAttribute(BUDDY_OVERLAY,"1");overlay.setAttribute("aria-hidden","true");el.after(overlay);buddyOverlays.set(el,overlay);}
    const before=buddyRect(el),style=getComputedStyle(el),fixed=style.position==="fixed";
    overlay.style.cssText="position:"+(fixed?"fixed":"absolute")+";display:block;box-sizing:border-box;pointer-events:none;margin:0;padding:0;border:0;left:"+(fixed?before.x:el.offsetLeft)+"px;top:"+(fixed?before.y:el.offsetTop)+"px;width:"+el.offsetWidth+"px;height:"+el.offsetHeight+"px;z-index:"+style.zIndex+";background:url("+buddyImage+") center/contain no-repeat;";
    // If the local sibling's geometry does not coincide, do not hide native.
    if(JSON.stringify(before)!==JSON.stringify(buddyRect(overlay))){overlay.remove();buddyOverlays.delete(el);return false;}
    return true;
  };
  const removeBuddyOverlay=el=>{buddyOverlays.get(el)?.remove();buddyOverlays.delete(el);};
  const applyBuddyImage=()=>{
    const paused=isRestorePaused();
    const choice=!paused&&buddyImage?automaticBuddyChoice():{targets:[],reason:paused?"paused":"default"};
    const next=new Set(choice.targets);
    const unmark=el=>{el.removeAttribute(BUDDY_MARK);el.removeAttribute(BUDDY_DIRECT);removeBuddyOverlay(el);};
    for(const el of buddyMarked)if(!next.has(el))unmark(el);
    const css=!isRestorePaused()&&buddyImage?'['+BUDDY_MARK+']:not(['+BUDDY_DIRECT+']){background-image:url("'+buddyImage+'")!important;background-size:contain!important;background-position:center!important;background-repeat:no-repeat!important}['+BUDDY_MARK+']:not(['+BUDDY_DIRECT+'])>*{opacity:0!important}['+BUDDY_DIRECT+']{content:url("'+buddyImage+'")!important;object-fit:contain!important;object-position:center!important}canvas['+BUDDY_DIRECT+'],video['+BUDDY_DIRECT+']{content:normal!important;opacity:0!important}':"";
    if(buddyStyle.textContent!==css)buddyStyle.textContent=css;
    for(const el of next){
      if(el.matches("canvas,video")){
        if(mountBuddyOverlay(el)){el.setAttribute(BUDDY_MARK,"1");el.setAttribute(BUDDY_DIRECT,"1");}
        else{unmark(el);next.delete(el);}
      }else if(el.matches("img")){
        // Preserve native layout and never hide a visual if CSS replacement
        // changes its measured size/position (e.g. an intrinsic-size image).
        el.removeAttribute(BUDDY_DIRECT);const before=buddyRect(el);
        el.setAttribute(BUDDY_MARK,"1");el.setAttribute(BUDDY_DIRECT,"1");
        const after=buddyRect(el);
        if(JSON.stringify(before)!==JSON.stringify(after)){unmark(el);next.delete(el);}
      }else if(!el.hasAttribute(BUDDY_MARK))el.setAttribute(BUDDY_MARK,"1");
    }
    buddyMarked=next;
    publishBuddyReport(buddyMarked.size?"applied":choice.targets.length?"layout":choice.reason);
    settingsPane?.__syncBuddy?.();
  };
  const saveBuddyImage=value=>{
    if(value!==null&&(!validBuddyData(value)||isRestorePaused()))return false;
    try{if(value===null)localStorage.removeItem(BUDDY_KEY);else localStorage.setItem(BUDDY_KEY,value);}catch{return false;}
    buddyImage=value;buddyImageToken=buddyFingerprint(value);buddyEpoch++;applyBuddyImage();return true;
  };
  const clearBuddyImage=()=>{
    if(!saveBuddyImage(null))return false;
    // The former manually saved selector is only an upgrade compatibility hint.
    // Resetting Buddy removes it so the next import uses automatic recognition.
    try{localStorage.removeItem(BUDDY_LOC_KEY);buddyLocation=null;}catch{}
    return true;
  };
  const buddyDimensions=(bytes,kind)=>{
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(kind==="png"&&bytes.length>=24&&String.fromCharCode(...bytes.slice(12,16))==="IHDR")return [view.getUint32(16),view.getUint32(20)];
    if(kind==="jpeg"){
      let offset=2;
      while(offset+4<=bytes.length){
        if(bytes[offset++]!==255)break;
        while(bytes[offset]===255)offset++;
        const marker=bytes[offset++];
        if(marker===0xd9||marker===0xda||offset+2>bytes.length)break;
        if(marker===0xd8||marker===1||marker>=0xd0&&marker<=0xd7)continue;
        const length=view.getUint16(offset);
        if(length<2||offset+length>bytes.length)break;
        if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=7)return [view.getUint16(offset+5),view.getUint16(offset+3)];
        offset+=length;
      }
    }
    if(kind==="webp"&&bytes.length>=30){
      const type=String.fromCharCode(...bytes.slice(12,16));
      if(type==="VP8X")return [1+(bytes[24]|bytes[25]<<8|bytes[26]<<16),1+(bytes[27]|bytes[28]<<8|bytes[29]<<16)];
      if(type==="VP8L"&&bytes[20]===47){const bits=view.getUint32(21,true);return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];}
      if(type==="VP8 "&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42)return [view.getUint16(26,true)&0x3fff,view.getUint16(28,true)&0x3fff];
    }
    return null;
  };
  const decodeBuddyFile=async file=>{
    if(!file||file.size<12||file.size>8*1024*1024)throw new Error("请选择 8 MB 以内的 PNG、JPEG 或 WebP 图片。");
    const bytes=new Uint8Array(await file.arrayBuffer());
    const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
    const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    const webp=String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP";
    if(!png&&!jpeg&&!webp)throw new Error("仅支持真实 PNG、JPEG、WebP，不支持 SVG 或 HTML。");
    const mime=png?"image/png":jpeg?"image/jpeg":"image/webp";
    const dims=buddyDimensions(bytes,png?"png":jpeg?"jpeg":"webp");
    if(!dims||dims.some(n=>!n||n>4096)||dims[0]*dims[1]>16*1024*1024)throw new Error("图片尺寸无效，最大宽高 4096 像素、总计 1600 万像素。");
    let bitmap;
    try{bitmap=await createImageBitmap(new Blob([bytes],{type:mime}));}catch{throw new Error("图片解码失败。");}
    try{
      if(!bitmap.width||!bitmap.height||bitmap.width>4096||bitmap.height>4096||bitmap.width*bitmap.height>16*1024*1024)throw new Error("图片宽高不能超过 4096 像素，像素总数不能超过 1600 万。");
      const canvas=document.createElement("canvas");
      for(const size of [512,384,256,192,128]){
        const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        const ctx=canvas.getContext("2d");if(!ctx)throw new Error("图片处理失败。");
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        const value=canvas.toDataURL("image/webp",.92);
        if(validBuddyData(value))return {value,width:canvas.width,height:canvas.height};
      }
      throw new Error("图片压缩后仍过大。");
    }finally{bitmap.close();}
  };
  let buddyRetryTimer=0,buddyUpdateTimer=0;
  const scheduleBuddyUpdate=()=>{
    if(buddyPending||stopped||!buddyImage||!buddyMain())return;
    buddyPending=true;buddyUpdateTimer=setTimeout(()=>{buddyPending=false;if(!stopped)applyBuddyImage();},80);
  };
  const buddyObserver=new MutationObserver(records=>{
    if(!buddyImage||!buddyMain())return;
    if(records.some(r=>{
      if(r.target.nodeType===1&&(r.target.closest(BUDDY_SCOPE)||r.target.hasAttribute(BUDDY_MARK)||r.target.matches(BUDDY_TARGET)||r.target.closest(".wb-home-route,.wb-home-page,[data-view-id=main-content]")))return true;
      return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(BUDDY_SCOPE)||n.matches(BUDDY_TARGET)||n.querySelector(BUDDY_SCOPE)));
    }))scheduleBuddyUpdate();
  });
  buddyObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","data-role","data-testid"]});
  const buddyStorage=e=>{
    if(e.key===BUDDY_KEY||e.key===null){buddyEpoch++;buddyImage=readBuddyImage();buddyImageToken=buddyFingerprint(buddyImage);applyBuddyImage();}
    if(e.key===BUDDY_LOC_KEY||e.key===null){buddyLocation=readBuddyLocation();applyBuddyImage();}
    if(e.key===BUDDY_REPORT_KEY)settingsPane?.__syncBuddy?.();
  };
  const buddyResize=()=>{if(buddyImage)applyBuddyImage();};
  window.addEventListener("storage",buddyStorage);window.addEventListener("resize",buddyResize);
  window.addEventListener("focus",buddyResize);
  // Covers CSS sprites whose paint or dimensions arrive after the route mounts.
  buddyRetryTimer=setInterval(()=>{if(buddyImage&&buddyMain()&&!isRestorePaused()&&!buddyMarked.size)applyBuddyImage();},1500);
  const disposeBuddyImage=()=>{
    clearInterval(buddyRetryTimer);clearTimeout(buddyUpdateTimer);buddyEpoch++;buddyObserver.disconnect();window.removeEventListener("storage",buddyStorage);window.removeEventListener("resize",buddyResize);window.removeEventListener("focus",buddyResize);
    for(const el of buddyMarked){el.removeAttribute(BUDDY_MARK);el.removeAttribute(BUDDY_DIRECT);}
    buddyMarked.clear();for(const el of buddyOverlays.keys())removeBuddyOverlay(el);buddyStyle.remove();
  };
