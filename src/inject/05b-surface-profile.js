  // Independent, per-device surface choices: wallpapers, panel tint and
  // composer material. No theme files, media URLs, text or credentials stored.
  const SURFACE_KEY="anonbuddySkinSurfaceProfile";
  const DEFAULT_SURFACE_PROFILE={chat:true,side:false,top:false,chromeAlpha:64,chatColor:"#12161d",chatInk:"light",sideMaterial:"mask",topMaterial:"mask",sideAlpha:64,topAlpha:64,sideColor:"#ffffff",topColor:"#ffffff",sideBlur:14,topBlur:14,inputMaterial:"solid",inputAlpha:70,inputColor:"#ffffff",blur:14,ink:"auto"};
  const surfaceInt=(v,fallback,min,max)=>typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):fallback;
  const surfaceColor=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():"#ffffff";
  const surfaceRgb=v=>[1,3,5].map(i=>parseInt(surfaceColor(v).slice(i,i+2),16));
  const surfaceLuminance=rgb=>rgb.map(c=>{const x=c/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
  // Pick contrast using the chosen tint, its opacity, and the wallpaper preview's
  // coarse light/dark estimate. Keep explicit input text preference independent.
  const tintLightInk=(color,alpha,wallpaper,autoInk)=>{
    const base=wallpaper?(autoInk==="light"?32:235):255;
    const rgb=surfaceRgb(color).map(c=>c*alpha+base*(1-alpha));
    const lum=surfaceLuminance(rgb);
    return (1.05/(lum+.05))>((lum+.05)/.05);
  };
  const cleanSurfaceProfile=v=>({
    chat:typeof v?.chat==="boolean"?v.chat:true,
    side:v?.side===true,top:v?.top===true,
    chromeAlpha:surfaceInt(v?.chromeAlpha,64,35,95),
    chatColor:typeof v?.chatColor==="string"&&/^#[0-9a-f]{6}$/i.test(v.chatColor)?surfaceColor(v.chatColor):"#12161d",
    chatInk:["auto","light","dark"].includes(v?.chatInk)?v.chatInk:"light",
    sideMaterial:["mask","glass","clear"].includes(v?.sideMaterial)?v.sideMaterial:"mask",
    topMaterial:["mask","glass","clear"].includes(v?.topMaterial)?v.topMaterial:"mask",
    sideAlpha:surfaceInt(v?.sideAlpha,surfaceInt(v?.chromeAlpha,64,35,95),20,95),
    topAlpha:surfaceInt(v?.topAlpha,surfaceInt(v?.chromeAlpha,64,35,95),20,95),
    sideColor:surfaceColor(v?.sideColor),topColor:surfaceColor(v?.topColor),
    sideBlur:surfaceInt(v?.sideBlur,14,0,30),
    topBlur:surfaceInt(v?.topBlur,14,0,30),
    inputMaterial:["solid","mask","glass","clear"].includes(v?.inputMaterial)?v.inputMaterial:"solid",
    inputAlpha:surfaceInt(v?.inputAlpha,70,20,95),
    inputColor:surfaceColor(v?.inputColor),
    blur:surfaceInt(v?.blur,14,0,30),
    ink:(!v?.inputColor&&["mask","glass"].includes(v?.inputMaterial))?"auto":["auto","light","dark"].includes(v?.ink)?v.ink:"auto"
  });
  const readSurfaceProfile=()=>{try{return cleanSurfaceProfile(JSON.parse(localStorage.getItem(SURFACE_KEY)||"null"));}catch{return {...DEFAULT_SURFACE_PROFILE};}};
  let surfaceProfile=readSurfaceProfile(),surfaceAutoInk="light";
  const SURFACE_ATTRS=["data-anonbuddy-wallpaper-chat","data-anonbuddy-wallpaper-side","data-anonbuddy-wallpaper-top","data-anonbuddy-side-material","data-anonbuddy-top-material","data-anonbuddy-input-material"];
  const SURFACE_VARS=["--anonbuddy-chrome-alpha","--anonbuddy-chrome-rgb","--anonbuddy-chat-ink","--anonbuddy-chat-muted","--anonbuddy-chat-link","--anonbuddy-chat-soft","--anonbuddy-chat-surface","--anonbuddy-chat-edge","--anonbuddy-chat-hover","--anonbuddy-chat-shadow","--anonbuddy-panel-rgb","--anonbuddy-input-alpha","--anonbuddy-input-blur","--anonbuddy-input-rgb","--anonbuddy-input-ink","--anonbuddy-input-muted","--anonbuddy-input-border","--anonbuddy-input-shadow",...["side","top"].flatMap(k=>["fill","filter","ink","muted","shadow","group","selected","hover","edge"].map(v=>"--anonbuddy-"+k+"-"+v))];
  const clearSurfaceProfile=()=>{
    const root=document.documentElement;
    for(const key of SURFACE_ATTRS)root.removeAttribute(key);
    for(const key of SURFACE_VARS)root.style.removeProperty(key);
  };
  const applySurfaceProfile=()=>{
    if(!data.fixedThemePolicy||autoRestorePaused()){clearSurfaceProfile();return;}
    const root=document.documentElement,p=surfaceProfile;
    root.setAttribute("data-anonbuddy-wallpaper-chat",p.chat?"1":"0");
    root.setAttribute("data-anonbuddy-wallpaper-side",p.side?"1":"0");
    root.setAttribute("data-anonbuddy-wallpaper-top",p.top?"1":"0");
    root.setAttribute("data-anonbuddy-input-material",p.inputMaterial);
    root.setAttribute("data-anonbuddy-side-material",p.sideMaterial);
    root.setAttribute("data-anonbuddy-top-material",p.topMaterial);
    const wallpaper=root.dataset.anonbuddyWallpaperActive==="1";
    const inputAutoLight=p.inputMaterial==="clear"?(wallpaper&&surfaceAutoInk==="light"):tintLightInk(p.inputColor,p.inputAlpha/100,wallpaper,surfaceAutoInk);
    const lightInk=p.ink==="auto"?inputAutoLight:p.ink==="light";
    const darkChrome=wallpaper&&!isCodexLayout()&&surfaceAutoInk==="light";
    const chatLight=p.chatInk==="auto"?tintLightInk(p.chatColor,p.chromeAlpha/100,wallpaper,surfaceAutoInk):p.chatInk==="light";
    const chatInkRgb=chatLight?"248,250,252":"32,36,43";
    const vals={
      "--anonbuddy-chrome-alpha":String(p.chromeAlpha/100),
      "--anonbuddy-chrome-rgb":surfaceRgb(p.chatColor).join(","),
      "--anonbuddy-chat-ink":chatLight?"#f8fafc":"#20242b",
      "--anonbuddy-chat-muted":chatLight?"#d6dce5":"#4c5560",
      "--anonbuddy-chat-link":chatLight?"#b7d9ff":"#1b548c",
      "--anonbuddy-chat-soft":"rgba("+chatInkRgb+",.10)",
      "--anonbuddy-chat-surface":chatLight?"rgba(14,17,22,.36)":"rgba(255,255,255,.48)",
      "--anonbuddy-chat-edge":"rgba("+chatInkRgb+",.18)",
      "--anonbuddy-chat-hover":"rgba("+chatInkRgb+",.12)",
      "--anonbuddy-chat-shadow":chatLight?"0 1px 2px #0008":"none",
      "--anonbuddy-panel-rgb":darkChrome?"22,27,35":"243,246,248",
      "--anonbuddy-input-alpha":String(p.inputAlpha/100),
      "--anonbuddy-input-blur":p.blur+"px",
      "--anonbuddy-input-rgb":surfaceRgb(p.inputColor).join(","),
      "--anonbuddy-input-ink":lightInk?"#f8fafc":"#20242b",
      "--anonbuddy-input-muted":lightInk?"#e0e5eb":"#4c5560",
      "--anonbuddy-input-border":lightInk?"rgba(255,255,255,.6)":"rgba(27,35,44,.36)",
      "--anonbuddy-input-shadow":lightInk?"0 1px 3px rgba(0,0,0,.88)":"0 1px 3px rgba(255,255,255,.88)"
    };
    for(const k of ["side","top"]){
      const material=p[k+"Material"],alpha=p[k+"Alpha"]/100;
      const light=material==="clear"?(wallpaper&&surfaceAutoInk==="light"):tintLightInk(p[k+"Color"],alpha,wallpaper,surfaceAutoInk);
      const rgb=surfaceRgb(p[k+"Color"]).join(","),inkRgb=light?"248,250,252":"32,36,43";
      const tint=n=>"rgba("+inkRgb+","+n+")";
      vals["--anonbuddy-"+k+"-fill"]=material==="clear"?"transparent":"rgba("+rgb+","+alpha+")";
      vals["--anonbuddy-"+k+"-filter"]=material==="glass"?"blur("+p[k+"Blur"]+"px)":"none";
      vals["--anonbuddy-"+k+"-ink"]=light?"#f8fafc":"#40474d";
      vals["--anonbuddy-"+k+"-muted"]=light?"#e0e5eb":"#636c75";
      vals["--anonbuddy-"+k+"-shadow"]=material==="clear"?(light?"0 1px 3px #000d":"0 1px 3px #fffd"):"none";
      // Contrast is composited over the same panel. No second blur on rows.
      vals["--anonbuddy-"+k+"-group"]=material==="clear"?"transparent":tint(.055);
      vals["--anonbuddy-"+k+"-selected"]=tint(material==="clear"?.16:.13);
      vals["--anonbuddy-"+k+"-hover"]=tint(.085);
      vals["--anonbuddy-"+k+"-edge"]=tint(material==="clear"?.42:.17);
    }
    for(const [key,value] of Object.entries(vals))if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);
  };
  const setSurfaceAutoInk=value=>{surfaceAutoInk=value==="dark"?"dark":"light";applySurfaceProfile();};
  const setSurfaceProfile=patch=>{
    if(!data.fixedThemePolicy||autoRestorePaused())return false;
    const next=cleanSurfaceProfile({...surfaceProfile,...patch});
    try{localStorage.setItem(SURFACE_KEY,JSON.stringify(next));}catch{return false;}
    surfaceProfile=next;applySurfaceProfile();settingsPane?.__syncSurfaceProfile?.();return true;
  };
  const onSurfaceProfileStorage=event=>{
    if(event.key!==SURFACE_KEY&&event.key!==null)return;
    surfaceProfile=readSurfaceProfile();applySurfaceProfile();settingsPane?.__syncSurfaceProfile?.();
  };
  window.addEventListener("storage",onSurfaceProfileStorage);
  const disposeSurfaceProfile=()=>{window.removeEventListener("storage",onSurfaceProfileStorage);clearSurfaceProfile();};
  applySurfaceProfile();
