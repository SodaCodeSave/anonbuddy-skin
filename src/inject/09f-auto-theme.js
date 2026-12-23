  // Automatic switching is owned by the main renderer. Other windows receive
  // the selected theme through the existing LAST/WE storage synchronization.
  let autoThemeTimer=0,autoThemePending=null,autoThemeLastAttempt=null;
  const autoThemeTarget=id=>id===NATIVE_MARK||canApplyTheme(id)||weItems.some(item=>weThemeId(item)===id);
  const updateAutoThemeUi=()=>settingsPane?.__syncAutoTheme?.();
  const refreshAutoTheme=async()=>{
    if(stopped||autoRestorePaused()||autoTheme.mode==="off"||isChildWindow){updateAutoThemeUi();return;}
    const slot=automaticSlot(autoTheme),id=autoTheme[slot];
    const current=document.documentElement.dataset.anonbuddySkin??NATIVE_MARK;
    if(!autoThemeTarget(id)){
      autoThemeNote="规则所选皮肤/壁纸已不存在，保留当前外观。";updateAutoThemeUi();return;
    }
    autoThemeNote=slot==="light"?"当前：日间 / 浅色规则":"当前：夜间 / 深色规则";
    if(current===id||autoThemePending===id||pendingWeId&&id===weThemeId({id:pendingWeId})){updateAutoThemeUi();return;}
    const now=Date.now();
    if(autoThemeLastAttempt?.id===id&&now-autoThemeLastAttempt.at<10000)return;
    autoThemeLastAttempt={id,at:now};autoThemePending=id;
    try{
      if(id===NATIVE_MARK)clearTheme();
      else {
        const we=weItems.find(item=>weThemeId(item)===id);
        if(we)await applyWeTheme(we);else setTheme(id);
      }
    }catch{autoThemeNote="自动切换失败，保留当前外观。";}
    finally{if(autoThemePending===id)autoThemePending=null;updateAutoThemeUi();}
  };
  const saveAutomaticTheme=value=>{
    if(autoRestorePaused())return false;
    if(value?.mode==="time"&&(clockMinute(value.dayStart)===null||clockMinute(value.nightStart)===null||value.dayStart===value.nightStart))return false;
    const next=cleanAutoTheme(value);
    if(next.mode!=="off"&&(!autoThemeTarget(next.light)||!autoThemeTarget(next.dark)))return false;
    try{localStorage.setItem(AUTO_THEME_KEY,JSON.stringify(next));}catch{return false;}
    if(JSON.stringify(autoTheme)!==JSON.stringify(next))themeRequestEpoch++;
    autoTheme=next;autoThemePending=null;autoThemeLastAttempt=null;autoThemeNote="";
    refreshAutoTheme();updateAutoThemeUi();return true;
  };
  const onAutoThemeStorage=event=>{
    if(event.key===data.customListKey){
      if(data.fixedThemePolicy)return;
      for(const [id,el] of customRows){el.remove();rows.delete(id);}
      customRows.clear();customThemes.splice(0,customThemes.length,...readCustomThemes());
      for(const theme of customThemes)renderCustomRow(theme);
      settingsPane?.__renderList?.();refreshAutoTheme();return;
    }
    if(event.key===AUTO_THEME_KEY||event.key===null){
      const next=readAutoTheme();if(JSON.stringify(next)!==JSON.stringify(autoTheme))themeRequestEpoch++;
      autoTheme=next;autoThemePending=null;autoThemeLastAttempt=null;autoThemeNote="";
      refreshAutoTheme();
    }else if(event.key==="anonbuddySkinRestorePaused"){themeRequestEpoch++;autoThemePending=null;autoThemeLastAttempt=null;refreshAutoTheme();}
  };
  const startAutoTheme=()=>{
    window.addEventListener("storage",onAutoThemeStorage);
    systemDark.addEventListener("change",refreshAutoTheme);
    document.addEventListener("visibilitychange",refreshAutoTheme);
    window.addEventListener("focus",refreshAutoTheme);
    autoThemeTimer=setInterval(refreshAutoTheme,15000);
    refreshAutoTheme();
  };
  const disposeAutoTheme=()=>{
    clearInterval(autoThemeTimer);themeRequestEpoch++;
    window.removeEventListener("storage",onAutoThemeStorage);
    systemDark.removeEventListener("change",refreshAutoTheme);
    document.removeEventListener("visibilitychange",refreshAutoTheme);
    window.removeEventListener("focus",refreshAutoTheme);
  };
