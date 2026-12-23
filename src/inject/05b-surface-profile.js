  // Independent, per-device surface choices: wallpapers, panel tint and
  // composer material. No theme files, media URLs, text or credentials stored.
  const SURFACE_KEY="anonbuddySkinSurfaceProfile";
  const DEFAULT_SURFACE_PROFILE={chat:true,side:false,top:false,chromeAlpha:64,inputMaterial:"solid",inputAlpha:70,blur:14,ink:"auto"};
  const surfaceInt=(v,fallback,min,max)=>typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):fallback;
  const cleanSurfaceProfile=v=>({
    chat:typeof v?.chat==="boolean"?v.chat:true,
    side:v?.side===true,top:v?.top===true,
    chromeAlpha:surfaceInt(v?.chromeAlpha,64,35,95),
    inputMaterial:["solid","mask","glass","clear"].includes(v?.inputMaterial)?v.inputMaterial:"solid",
    inputAlpha:surfaceInt(v?.inputAlpha,70,20,95),
    blur:surfaceInt(v?.blur,14,0,30),
    ink:["auto","light","dark"].includes(v?.ink)?v.ink:"auto"
  });
  const readSurfaceProfile=()=>{try{return cleanSurfaceProfile(JSON.parse(localStorage.getItem(SURFACE_KEY)||"null"));}catch{return {...DEFAULT_SURFACE_PROFILE};}};
  let surfaceProfile=readSurfaceProfile(),surfaceAutoInk="light";
  const SURFACE_ATTRS=["data-anonbuddy-wallpaper-chat","data-anonbuddy-wallpaper-side","data-anonbuddy-wallpaper-top","data-anonbuddy-input-material"];
  const SURFACE_VARS=["--anonbuddy-chrome-alpha","--anonbuddy-chrome-rgb","--anonbuddy-panel-rgb","--anonbuddy-input-alpha","--anonbuddy-input-blur","--anonbuddy-input-rgb","--anonbuddy-input-ink","--anonbuddy-input-muted","--anonbuddy-input-border","--anonbuddy-input-shadow"];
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
    const wallpaper=root.dataset.anonbuddyWallpaperActive==="1";
    const lightInk=(p.ink==="auto"?(wallpaper?surfaceAutoInk:"dark"):p.ink)==="light";
    const darkChrome=wallpaper&&!isCodexLayout()&&surfaceAutoInk==="light";
    const vals={
      "--anonbuddy-chrome-alpha":String(p.chromeAlpha/100),
      "--anonbuddy-chrome-rgb":darkChrome?"18,22,29":"255,255,255",
      "--anonbuddy-panel-rgb":darkChrome?"22,27,35":"243,246,248",
      "--anonbuddy-input-alpha":String(p.inputAlpha/100),
      "--anonbuddy-input-blur":p.blur+"px",
      "--anonbuddy-input-rgb":lightInk?"18,22,29":"255,255,255",
      "--anonbuddy-input-ink":lightInk?"#f8fafc":"#20242b",
      "--anonbuddy-input-muted":lightInk?"#e0e5eb":"#4c5560",
      "--anonbuddy-input-border":lightInk?"rgba(255,255,255,.6)":"rgba(27,35,44,.36)",
      "--anonbuddy-input-shadow":lightInk?"0 1px 3px rgba(0,0,0,.88)":"0 1px 3px rgba(255,255,255,.88)"
    };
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
