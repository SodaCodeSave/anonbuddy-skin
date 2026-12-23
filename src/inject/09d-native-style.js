  // Runtime adapter for host settings *appearance*, not host React components.
  // Never clone host elements, inspect React internals, form values or text. Only read
  // structural class tokens + bounded visual computed properties from the native panel.
  const NATIVE_ROLE_ATTR="data-wb-native-role";
  const NATIVE_MATCH_ATTR="data-wb-native-match";
  const nativeRole = (el,role) => {if(el)el.setAttribute(NATIVE_ROLE_ATTR,role);return el;};
  const nativeTokens = el => [...(el?.classList||[])].filter(token=>
    /^[A-Za-z_][A-Za-z0-9_-]{1,79}$/.test(token) &&
    /(?:settings?|preferences?|(?:wb|cb|workbuddy)[-_](?:switch|button|btn|input|slider|select|card|group|row|form))/i.test(nativeNorm(token)) &&
    !/(?:^|[-_])(?:active|checked|selected|disabled|loading|open|closed|hidden|danger|error|focus|hover|pressed|on|off)(?:[-_]|$)/i.test(token) &&
    !/(?:close|delete|remove|confirm|cancel|logout|signout|password|secret|token|oauth|navigation)/i.test(token));
  const nativeNorm=value=>value.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase();
  const tokenPattern=(el,rx)=>nativeTokens(el).some(token=>rx.test(nativeNorm(token)));
  const isHostElement=el=>!el.closest?.("[data-wb-plugin-pane],#"+data.menuId+"-settings-group");
  const COMMON_VISUAL=["color","font-family","font-size","font-weight","line-height","letter-spacing"];
  const PADDING=["padding-top","padding-right","padding-bottom","padding-left"];
  const BORDER=["border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-left-radius","border-bottom-right-radius"];
  const CONTROL_VISUAL=["background-color","box-shadow",...BORDER,...PADDING,...COMMON_VISUAL,"min-height","height"];
  const NATIVE_SPECS={
    header:{match:el=>el.classList.contains("settings-modal__header"),props:[...COMMON_VISUAL,...PADDING]},
    panel:{match:el=>el.classList.contains("settings-modal__panel"),props:[...PADDING]},
    sectionTitle:{match:el=>tokenPattern(el,/(?:section|group|category|block)[-_]*(?:title|heading|caption|label)/),props:COMMON_VISUAL},
    card:{match:el=>tokenPattern(el,/(?:card|group[-_]*(?:content|body)|section[-_]*(?:content|body)|setting[-_]*(?:group|block|card))(?:[-_]|$)/)&&!tokenPattern(el,/(?:title|label|heading|caption|row|item|desc|control|button)/),props:["background-color","box-shadow",...BORDER]},
    row:{match:el=>tokenPattern(el,/(?:settings?|preferences?|settingrow|settingitem)[-_]*(?:row|item|option)|(?:settingsrow|settingitem)(?:[-_]|$)/)&&!tokenPattern(el,/(?:title|label|name|desc|caption|control|action|button|switch)/),props:[...PADDING,...COMMON_VISUAL,"gap","min-height","border-top-width","border-top-color","border-top-style","border-bottom-width","border-bottom-color","border-bottom-style"]},
    title:{match:el=>tokenPattern(el,/(?:row|item|setting)[-_]*(?:title|label|name)(?:[-_]|$)/)&&!tokenPattern(el,/(?:section|group|category|block|desc|caption)/),props:COMMON_VISUAL},
    caption:{match:el=>tokenPattern(el,/(?:description|desc|subtitle|hint|caption)(?:[-_]|$)/)&&!tokenPattern(el,/(?:section|group|category)/),props:COMMON_VISUAL},
    input:{match:el=>el.tagName==="INPUT"&&["text","url","number"].includes(el.type)&&!el.disabled,props:CONTROL_VISUAL},
    button:{match:el=>el.tagName==="BUTTON"&&el.getAttribute("role")!=="switch"&&tokenPattern(el,/(?:button|btn|action)/)&&!tokenPattern(el,/(?:primary|filled)/),props:CONTROL_VISUAL},
    primary:{match:el=>el.tagName==="BUTTON"&&el.getAttribute("role")!=="switch"&&tokenPattern(el,/(?:button|btn|action)/)&&tokenPattern(el,/(?:primary|filled)/),props:CONTROL_VISUAL},
    switch:{match:el=>!el.disabled&&(el.getAttribute("role")==="switch"||el.tagName==="INPUT"&&el.type==="checkbox"&&tokenPattern(el,/(?:switch|toggle)/)),props:["width","height",...BORDER]},
    switchThumb:{match:el=>tokenPattern(el,/(?:switch|toggle).*(?:thumb|knob|handle)/)&&!!el.closest('[role="switch"]'),props:["width","height","background-color","box-shadow",...BORDER]},
    range:{match:el=>el.tagName==="INPUT"&&el.type==="range"&&!el.disabled,props:["height","accent-color"]},
    navGroup:{match:el=>el.classList.contains("settings-navigation__group"),props:[]},
    navEntry:{match:el=>el.classList.contains("settings-navigation__item"),props:[]},
  };
  const safeNativeVisual=(name,value,role)=>{
    if(!value||value.length>160||/url\(|image\(|expression\(|[;{}<>]|var\(/i.test(value))return false;
    if(/^(?:width|height|min-height|padding-|border-.*-(?:width|radius)|font-size|gap|line-height|letter-spacing)/.test(name)){
      if(name==="line-height"&&value==="normal"||name==="letter-spacing"&&value==="normal")return true;
      if(!/^-?\d+(?:\.\d+)?px$/.test(value))return false;
      const px=parseFloat(value);
      if(name==="font-size")return px>=10&&px<=28;
      if(name==="line-height")return px>=12&&px<=48;
      if(name==="letter-spacing")return px>=-1&&px<=3;
      if(name==="width"||name==="height"||name==="min-height"){
        if(role==="switch"||role==="switchThumb")return px>=8&&px<=70;
        return px>=12&&px<=100;
      }
      return px>=0&&px<=48;
    }
    return true;
  };
  let nativeAppearanceDirty=true,nativeAppearancePane=null,nativeAppearanceSurface=null,nativeAppearanceSignature=null,nativeAppearanceReport={matched:{},fallback:Object.keys(NATIVE_SPECS),applied:{},classApplied:{},computedApplied:{}};
  const nativeApplied=new Map();
  const clearNativeAppearance=()=>{
    for(const [el,record] of nativeApplied){
      for(const cls of record.classes)el.classList.remove(cls);
      for(const [prop,old] of record.props){
        if(el.style.getPropertyValue(prop)!==old.applied)continue;
        if(old.value)el.style.setProperty(prop,old.value,old.priority);else el.style.removeProperty(prop);
      }
      el.removeAttribute(NATIVE_MATCH_ATTR);
    }
    nativeApplied.clear();
    nativeAppearancePane=null;nativeAppearanceSurface=null;nativeAppearanceSignature=null;nativeAppearanceDirty=true;
  };
  const nativeVisual=(el,spec,role)=>{
    const style=getComputedStyle(el),out={};
    for(const name of spec.props){const value=style.getPropertyValue(name).trim();if(safeNativeVisual(name,value,role))out[name]=value;}
    return out;
  };
  const buildNativeAppearanceProfile=modal=>{
    const content=modal?.querySelector(".settings-modal__content");
    if(!content)return {};
    const panels=[...content.querySelectorAll(":scope > .settings-modal__header,:scope > .settings-modal__panel")].filter(isHostElement);
    const nav=modal.querySelector(".settings-navigation");
    const candidates=[];
    for(const panel of panels){
      candidates.push(panel);
      for(const el of panel.querySelectorAll("*")){if(candidates.length>=1600)break;if(isHostElement(el))candidates.push(el);}
    }
    for(const el of nav?.querySelectorAll(".settings-navigation__group,.settings-navigation__item")||[])if(isHostElement(el))candidates.push(el);
    const profile={};
    for(const [role,spec] of Object.entries(NATIVE_SPECS)){
      const candidatesForRole=candidates.filter(spec.match);
      const sample=(role==="card"?candidatesForRole.find(el=>tokenPattern(el,/(?:card|content|body)/)):null)||candidatesForRole.find(el=>nativeTokens(el).length)||candidatesForRole[0];
      if(!sample)continue;
      // A native heading or navigation group is already a documented class. For
      // everything else require a semantic class (avoid guessing from arbitrary inputs).
      if(!nativeTokens(sample).length&&!["navGroup","navEntry","input","switch","range"].includes(role))continue;
      const style=nativeVisual(sample,spec,role);
      const classes=role==="navGroup"||role==="navEntry"?[...sample.classList].filter(c=>c==="settings-navigation__group"||c==="settings-navigation__item"):nativeTokens(sample);
      profile[role]={tag:sample.tagName.toLowerCase(),classes,style};
      // Sample the two switch paint states only to derive appearance; never record which host control has what value.
      if(role==="switch"){
        for(const el of candidatesForRole){
          const state=el.getAttribute("aria-checked");
          const color=getComputedStyle(el).backgroundColor;
          if((state==="true"||state==="false")&&safeNativeVisual("background-color",color,role)&&color!=="rgba(0, 0, 0, 0)")profile[role][state==="true"?"onColor":"offColor"]=color;
        }
      }
    }
    return profile;
  };
  const activateNativeTarget=(el,role,profile)=>{
    const sample=profile[role];if(!sample)return false;
    const record={classes:[],props:new Map()};
    // Only reuse actual role-specific semantic classes when element tag agrees.
    // Values, ID, name, data attributes, React nodes/events and native business handlers are never copied.
    const inertTags=new Set(["div","section","p","span","label","h1","h2","h3","h4"]);
    const structural=["header","panel","sectionTitle","card","row","title","caption"].includes(role);
    if((role!=="switch"||profile.switchThumb)&&(el.tagName.toLowerCase()===sample.tag||(structural&&inertTags.has(el.tagName.toLowerCase())&&inertTags.has(sample.tag)))){
      for(const cls of sample.classes)if(!el.classList.contains(cls)){el.classList.add(cls);record.classes.push(cls);}
    }
    for(const [prop,value] of Object.entries(sample.style)){
      // A native panel's padding should only apply to our own body; do not force
      // layout/visibility/width or event-affecting styles onto the plugin.
      if(role==="switch"||role==="switchThumb")continue; // switch geometry via shared variables below
      const old={value:el.style.getPropertyValue(prop),priority:el.style.getPropertyPriority(prop),applied:value};
      el.style.setProperty(prop,value,"important");old.applied=el.style.getPropertyValue(prop);record.props.set(prop,old);
    }
    if(!record.classes.length&&!record.props.size&&role!=="switch")return false;
    el.setAttribute(NATIVE_MATCH_ATTR,role);
    nativeApplied.set(el,record);return record;
  };
  const refreshNativeAppearance=(modal,pane,surface,force=false)=>{
    if(!modal||!pane)return;
    if(!force&&!nativeAppearanceDirty&&nativeAppearancePane===pane&&nativeAppearanceSurface===surface)return;
    const profile=buildNativeAppearanceProfile(modal);
    const signature=JSON.stringify(profile);
    if(nativeAppearancePane!==pane||nativeAppearanceSignature!==signature)clearNativeAppearance();
    for(const [el] of nativeApplied)if(!el.isConnected||!pane.contains(el))nativeApplied.delete(el);
    const report={matched:{},fallback:[],applied:{},classApplied:{},computedApplied:{}};
    for(const [role,sample] of Object.entries(profile))report.matched[role]={tag:sample.tag,classes:sample.classes,properties:Object.keys(sample.style)};
    for(const role of Object.keys(NATIVE_SPECS))if(!profile[role])report.fallback.push(role);
    const set=(key,value)=>{if(value)pane.style.setProperty(key,value);else pane.style.removeProperty(key);};
    set("--wb-native-switch-width",profile.switch?.style.width);
    set("--wb-native-switch-height",profile.switch?.style.height);
    set("--wb-native-switch-thumb",profile.switchThumb?.style.width);
    set("--wb-native-switch-thumb-bg",profile.switchThumb?.style["background-color"]);
    set("--wb-native-switch-on",profile.switch?.onColor);
    set("--wb-native-switch-off",profile.switch?.offColor);
    for (const el of pane.querySelectorAll("["+NATIVE_ROLE_ATTR+"]")){
      const role=el.getAttribute(NATIVE_ROLE_ATTR);
      const record=nativeApplied.get(el)||activateNativeTarget(el,role,profile);
      if(record){report.applied[role]=(report.applied[role]||0)+1;
        if(record.classes.length)report.classApplied[role]=(report.classApplied[role]||0)+1;
        if(record.props.size||["switch","switchThumb"].includes(role))report.computedApplied[role]=(report.computedApplied[role]||0)+1;
      }
    }
    if(profile.navGroup){report.applied.navGroup=1;report.classApplied.navGroup=1;}
    if(profile.navEntry){report.applied.navEntry=2;report.classApplied.navEntry=2;}
    nativeAppearanceReport=report;nativeAppearancePane=pane;nativeAppearanceSurface=surface;nativeAppearanceSignature=signature;nativeAppearanceDirty=false;
    pane.__syncNativeDiagnostic?.(report);
  };
  const markNativeAppearanceDirty=records=>{
    if(!records)return;
    for(const record of records){
      const target=record.target.nodeType===1?record.target:record.target.parentElement;
      if(!target)continue;
      if(!isHostElement(target)){
        if([...record.addedNodes].some(node=>node.nodeType===1&&(node.hasAttribute(NATIVE_ROLE_ATTR)||node.querySelector("["+NATIVE_ROLE_ATTR+"]")))){nativeAppearanceDirty=true;return;}
        continue;
      }
      if(target.closest?.(".settings-modal__panel,.settings-modal__header,.settings-navigation")||target.matches?.(".settings-modal__content,.settings-modal,.settings-modal-overlay,.settings-modal--window")){
        nativeAppearanceDirty=true;return;
      }
    }
  };
