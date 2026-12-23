  // Local-only raster replacement for a dedicated composer Buddy visual.
  // The two composer scopes are present in the upstream stylesheet; Buddy class
  // names are conservative compatibility candidates, not verified host contracts.
  const BUDDY_KEY="anonbuddySkinBuddyImage";
  const BUDDY_MARK="data-anonbuddy-buddy-image";
  const BUDDY_SCOPE=".wb-home-input-slot,.cr-input-container";
  const BUDDY_TARGET=".wb-buddy-avatar,.wb-buddy-character,.wb-buddy-mascot,.wb-home-input-buddy,.wb-home-input-slot__buddy,.wb-home-input-slot__mascot,.wb-home-buddy,.wb-home-buddy__avatar,.cr-input-buddy,.cr-input-container__buddy,.cr-input-container__mascot,.cr-input-buddy-avatar,.buddy-avatar,.buddy-mascot,.buddy-character,[data-role='composer-buddy'],[data-role='buddy-mascot'],[data-role='buddy-avatar'],[data-testid='composer-buddy'],[data-testid='buddy-avatar']";
  const BUDDY_LIMIT=512*1024;
  const validBuddyData=value=>typeof value==="string"&&value.length<=BUDDY_LIMIT&&/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  const readBuddyImage=()=>{try{const value=localStorage.getItem(BUDDY_KEY);return validBuddyData(value)?value:null;}catch{return null;}};
  let buddyImage=readBuddyImage(), buddyMarked=new Set(), buddyPending=false, buddyEpoch=0;
  const buddyStyle=document.createElement("style");
  buddyStyle.id=data.menuId+"-buddy-style";
  document.head.append(buddyStyle);
  const isBuddyVisual=el=>el.matches("img,svg,canvas,video,picture");
  const canUseBuddyWrapper=(el,scope)=>{
    if(!el||!el.matches("div,span,button")||el.matches(BUDDY_SCOPE))return false;
    if(!scope.contains(el)){
      // Native Buddy may protrude above the home composer rather than be a child.
      // Only accept a dedicated immediate sibling in the known home route, near the input edge.
      if(el.parentElement!==scope.parentElement||!scope.closest(".wb-home-route,.wb-home-page")||el.closest(BUDDY_SCOPE))return false;
      const a=el.getBoundingClientRect(),b=scope.getBoundingClientRect();
      if(a.right<b.left||a.left>b.right||a.bottom<b.top-100||a.top>b.top+80)return false;
    }
    if(el.closest(".settings-modal,.settings-modal-overlay,[data-view-id=sidebar],.conversation-list-content,[data-wb-plugin-pane]"))return false;
    if(el.querySelector("textarea,input,[contenteditable],button,a,[role=button],iframe,form"))return false;
    // No text, labels, task controls, or unrelated avatar siblings may be hidden.
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walker.nextNode())if(walker.currentNode.textContent.trim()&&!walker.currentNode.parentElement.closest("svg"))return false;
    const visuals=[...el.children].filter(child=>isBuddyVisual(child)||child.querySelector("img,svg,canvas,video,picture"));
    if(visuals.length!==1||el.children.length!==1)return false;
    const rect=el.getBoundingClientRect();
    return rect.width>=8&&rect.height>=8&&rect.width<=320&&rect.height<=320;
  };
  const findBuddyWrappers=()=>{
    if(/[?&](?:windowKind|windowAppId)=/i.test(location.search))return [];
    const candidates=new Set();
    for(const scope of document.querySelectorAll(BUDDY_SCOPE)){
      const matches=[...scope.querySelectorAll(BUDDY_TARGET)];
      if(scope.closest(".wb-home-route,.wb-home-page"))for(const sibling of scope.parentElement.children){
        if(sibling!==scope && sibling.matches(BUDDY_TARGET))matches.push(sibling);
      }
      for(const match of matches){
        const el=isBuddyVisual(match)?match.parentElement:match;
        if(canUseBuddyWrapper(el,scope))candidates.add(el);
      }
    }
    // If different nested candidates identify the same image, keep only the innermost.
    return [...candidates].filter(el=>![...candidates].some(other=>other!==el&&el.contains(other)));
  };
  const buddyDiagnostic=()=>({matched:findBuddyWrappers().length,scopes:document.querySelectorAll(BUDDY_SCOPE).length,visualClasses:[...new Set([...document.querySelectorAll(BUDDY_SCOPE)].flatMap(scope=>[...scope.querySelectorAll("img,svg,canvas,video,picture")].flatMap(el=>[el,el.parentElement].flatMap(node=>[...node.classList].filter(token=>/buddy|mascot|avatar|character|sprite/i.test(token)&&/^[\w-]{1,80}$/.test(token))))))].slice(0,30)});
  const applyBuddyImage=()=>{
    const next=new Set(buddyImage?findBuddyWrappers():[]);
    for(const el of buddyMarked)if(!next.has(el))el.removeAttribute(BUDDY_MARK);
    for(const el of next)if(!el.hasAttribute(BUDDY_MARK))el.setAttribute(BUDDY_MARK,"1");
    const css=buddyImage?'['+BUDDY_MARK+']{background-image:url("'+buddyImage+'")!important;background-size:contain!important;background-position:center!important;background-repeat:no-repeat!important}['+BUDDY_MARK+']>*{opacity:0!important}':"";
    if(buddyStyle.textContent!==css)buddyStyle.textContent=css;
    buddyMarked=next;
    settingsPane?.__syncBuddy?.();
  };
  const saveBuddyImage=value=>{
    if(value!==null&&!validBuddyData(value))return false;
    try{if(value===null)localStorage.removeItem(BUDDY_KEY);else localStorage.setItem(BUDDY_KEY,value);}catch{return false;}
    buddyImage=value;buddyEpoch++;applyBuddyImage();return true;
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
  const buddyObserver=new MutationObserver(records=>{
    if(buddyPending||!buddyImage||!records.some(r=>{
      if(r.target.nodeType===1&&(r.target.closest(BUDDY_SCOPE)||r.target.hasAttribute(BUDDY_MARK)||r.target.matches(BUDDY_TARGET)))return true;
      return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(BUDDY_SCOPE)||n.matches(BUDDY_TARGET)||n.querySelector(BUDDY_SCOPE)));
    }))return;
    buddyPending=true;queueMicrotask(()=>{buddyPending=false;if(!stopped)applyBuddyImage();});
  });
  buddyObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","data-role","data-testid"]});
  const buddyStorage=e=>{if(e.key===BUDDY_KEY||e.key===null){buddyEpoch++;buddyImage=readBuddyImage();applyBuddyImage();}};
  const buddyResize=()=>{if(buddyImage)applyBuddyImage();};
  window.addEventListener("storage",buddyStorage);window.addEventListener("resize",buddyResize);
  const disposeBuddyImage=()=>{
    buddyEpoch++;buddyObserver.disconnect();window.removeEventListener("storage",buddyStorage);window.removeEventListener("resize",buddyResize);
    for(const el of buddyMarked)el.removeAttribute(BUDDY_MARK);
    buddyMarked.clear();buddyStyle.remove();
  };
