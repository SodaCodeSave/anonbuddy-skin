  // ---- 记住上次用的主题：重启后由 apply --theme last 自动恢复（自定义主题也能恢复）----
  // The one-click restoration controller owns this shared marker.
  const autoRestorePaused=()=>{try{return localStorage.getItem("anonbuddySkinRestorePaused")==="1";}catch{return false;}};
  const AUTO_THEME_KEY="anonbuddySkinAutomaticTheme";
  const DEFAULT_AUTO_THEME={mode:"off",light:"__native__",dark:"__native__",dayStart:"07:00",nightStart:"19:00"};
  const clockMinute=value=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)?Number(value.slice(0,2))*60+Number(value.slice(3)):null;
  const fixedThemeId=id=>{
    if(!data.fixedThemePolicy||!id||id==="__native__"||id==="codex-minimal"||String(id).startsWith("we-"))return id;
    return "__native__";
  };
  const cleanAutoTheme=value=>{
    const mode=["off","system","time"].includes(value?.mode)?value.mode:"off";
    const id=value=>typeof value==="string"&&value.length<=120&&value.trim()?fixedThemeId(value):"__native__";
    const start=clockMinute(value?.dayStart)!==null?value.dayStart:DEFAULT_AUTO_THEME.dayStart;
    let end=clockMinute(value?.nightStart)!==null?value.nightStart:DEFAULT_AUTO_THEME.nightStart;
    if(start===end)end=start===DEFAULT_AUTO_THEME.nightStart?DEFAULT_AUTO_THEME.dayStart:DEFAULT_AUTO_THEME.nightStart;
    return {mode,light:id(value?.light),dark:id(value?.dark),dayStart:start,nightStart:end};
  };
  const readAutoTheme=()=>{try{return cleanAutoTheme(JSON.parse(localStorage.getItem(AUTO_THEME_KEY)||"null"));}catch{return {...DEFAULT_AUTO_THEME};}};
  let autoTheme=readAutoTheme();
  const systemDark=matchMedia("(prefers-color-scheme: dark)");
  const automaticSlot=(config,now=new Date())=>{
    if(config.mode==="system")return systemDark.matches?"dark":"light";
    if(config.mode!=="time")return null;
    const nowMinutes=now.getHours()*60+now.getMinutes(),start=clockMinute(config.dayStart),end=clockMinute(config.nightStart);
    return (start<end?nowMinutes>=start&&nowMinutes<end:nowMinutes>=start||nowMinutes<end)?"light":"dark";
  };
  const automaticId=()=>{const slot=automaticSlot(autoTheme);return slot?autoTheme[slot]:null;};
  let themeRequestEpoch=0;
  let autoThemeNote="";
  const manualThemeOverride=()=>{
    if(autoRestorePaused())return false;
    // Deliberate manual selection switches automatic rules off; no timer can
    // override that choice later unless the user explicitly re-enables rules.
    if(autoTheme.mode!=="off"){
      const next={...autoTheme,mode:"off"};
      try{localStorage.setItem(AUTO_THEME_KEY,JSON.stringify(next));}catch{return false;}
      autoTheme=next;themeRequestEpoch++;autoThemeNote="已关闭自动换肤（手动选择）";
      settingsPane?.__syncAutoTheme?.();
    }
    return true;
  };
  const LAST_KEY = "anonbuddySkinLastTheme";
  const NATIVE_MARK = "__native__";
  const BASE_THEME_KEY="anonbuddySkinBaseTheme";
  const readBaseTheme=()=>{
    try{
      const value=localStorage.getItem(BASE_THEME_KEY);
      if(value==="codex-minimal"||value===NATIVE_MARK)return value;
      return localStorage.getItem(LAST_KEY)==="codex-minimal"? "codex-minimal":NATIVE_MARK;
    }catch{return NATIVE_MARK;}
  };
  const setBaseTheme=value=>{
    if(!data.fixedThemePolicy)return;
    try{if(localStorage.getItem(BASE_THEME_KEY)!==value)localStorage.setItem(BASE_THEME_KEY,value);}catch{}
  };
  const setLayoutMarker=enabled=>{
    const root=document.documentElement;
    if(enabled)root.dataset.anonbuddyLayout="codex-minimal";else delete root.dataset.anonbuddyLayout;
  };
  const isCodexLayout=()=>document.documentElement.dataset.anonbuddySkin==="codex-minimal"||document.documentElement.dataset.anonbuddyLayout==="codex-minimal";

  const readLastTheme = () => {
    try { return fixedThemeId(localStorage.getItem(LAST_KEY)); } catch { return null; }
  };
  // 把"现在用的是哪套皮肤"回写到 Node 侧的状态文档
  // （%LOCALAPPDATA%\AnonBuddySkin\state.json，见 src/active-state.mjs）。
  // 通道是常驻守护用 Runtime.addBinding 挂在 window 上的函数；一次性注入
  // （cli apply）时它不存在，那就静默跳过 —— 状态文档是旁路信息，
  // 绝不能反过来把换肤流程搞挂。
  const reportActive = (value) => {
    try {
      const channel = data.reportBinding ? window[data.reportBinding] : null;
      if (typeof channel === "function") channel(JSON.stringify({ type: "active", id: value }));
    } catch {}
  };
  const writeLastTheme = (value) => {
    try { localStorage.setItem(LAST_KEY, value); } catch {}
    reportActive(value);
  };
  // 开机默认主题：用户在右键菜单里显式指定的那个，优先级高于自动记录的 LAST_KEY。
  const BOOT_KEY = "anonbuddySkinBootTheme";
  const readBootTheme = () => {
    try { const value=localStorage.getItem(BOOT_KEY);if(data.fixedThemePolicy&&value&&value!=="codex-minimal"){localStorage.removeItem(BOOT_KEY);return null;}return value; } catch (error) { return null; }
  };
  const writeBootTheme = (value) => {
    try { localStorage.setItem(BOOT_KEY, data.fixedThemePolicy&&value!=="codex-minimal"?"":value||""); } catch (error) {}
  };
  // 存的主题可能已经被删掉（比如自定义主题被右键删除），这时要能判断出"已失效"
  const canApplyTheme = (id) => (!data.fixedThemePolicy||id==="codex-minimal") && id !== NATIVE_MARK
    && (customThemes.some((candidate) => candidate.id === id) || data.themes.some((candidate) => candidate.id === id));

  // ---- 换肤事务：要么整体生效，要么完全不动 ----
  // 思路借自 DSH 皮肤中心的 effect-ledger（每个 activation 记下自己写过哪些节点/属性，
  // 替换时逆序撤销；装不上就保留旧皮肤）。原来三条切换路径（setTheme / applyCustomTheme /
  // clearTheme）都是"边走边改"，任何一步抛错都会留下半截状态：CSS 已经换成新的、
  // dataset 还指着旧的、菜单高亮停在上一套 —— 而 theme.css 来自用户主题包，
  // 坏主题是真实存在的输入，不是理论风险。
  // 现在把"落地"收成一个事务：拍快照 → 落地 → 出错按相反顺序还原。
  //
  // ⚠️ paint() 的高亮目标恒等于 dataset 里的 id（三条路径都这么写），
  //    所以快照不必单独记它，回滚时直接用 dataset 的旧值。
  // ⚠️ skinOwned 必须在 applyMode 之前落好：applyMode 靠它决定要不要 syncAppearance。
  const commitTheme = (next) => {
    const before = {
      css: style.textContent,
      skinId: document.documentElement.dataset.anonbuddySkin ?? null,
      owned: skinOwned,
      surface: activeSurface,
      codexLayout: isCodexLayout(),
    };
    const applySkinId = (id) => {
      if (id === null) delete document.documentElement.dataset.anonbuddySkin;
      else document.documentElement.dataset.anonbuddySkin = id;
    };
    try {
      style.textContent = next.css;
      applySkinId(next.skinId);
      setLayoutMarker(next.skinId==="codex-minimal");
      applySurfaceProfile();
      skinOwned = next.owned;
      applyMode(next.surface);
      paint(next.skinId);
      if(next.storageValue!==null)writeLastTheme(next.storageValue);
      return true;
    } catch (error) {
      try {
        // 逆序撤：先还原样式，再还原身份，最后还原外观与高亮，
        // 顺序和上面落地时相反，中途失败也不会叠出更坏的状态。
        style.textContent = before.css;
        applySkinId(before.skinId);
        setLayoutMarker(before.codexLayout);
        applySurfaceProfile();
        skinOwned = before.owned;
        applyMode(before.surface);
        paint(before.skinId);
      } catch {}
      // 回滚成功 = 页面回到换肤前的样子，用户感受是"点了没反应"，
      // 总好过"皮肤坏了"。错误照旧抛出去，控制台里能看到真实原因。
      throw error;
    }
  };

  const setTheme = (id) => {
    // 自定义上传的主题不在 data.themes 里，从本地保存的列表里取，避免为了恢复它而重新压缩图片
    if(autoRestorePaused()||data.fixedThemePolicy&&id!=="codex-minimal")return;
    themeRequestEpoch++;
    const custom = customThemes.find((candidate) => candidate.id === id);
    if (custom) { applyCustomTheme(custom); return; }
    const theme = data.themes.find((candidate) => candidate.id === id);
    if (!theme) return;
    if(data.fixedThemePolicy&&id==="codex-minimal"){
      setBaseTheme("codex-minimal");
      // In the supported two-theme policy, selecting Codex changes layout,
      // not the already selected local wallpaper.
      const choice=readWeTheme()||pendingWeId;
      const wallpaper=weItems.find(item=>item.id===choice);
      if(wallpaper){if(weActiveId===wallpaper.id&&isCodexLayout())return;applyWeTheme(wallpaper);return;}
    }
    onLeaveWeTheme();
    commitTheme({ css: theme.css, skinId: theme.id, owned: true, surface: theme.surface, storageValue: theme.id });
  };
  const clearTheme = () => {
    themeRequestEpoch++;
    setBaseTheme(NATIVE_MARK);
    // 交还给 WorkBuddy 自带外观：撤掉 data-skin（让原生 ThemeManager 恢复自理）、
    // 解开外观护栏，并把外观状态恢复成用户上次在原生面板里选的那个。
    // 护栏解开后若事务失败，回滚路径里 skinOwned 回到 true、applyMode 会重新 syncAppearance
    // 把代管权拿回来 —— 不需要给 releaseAppearanceOwnership 写一个反函数。
    onLeaveWeTheme();
    if(data.fixedThemePolicy)writeWeTheme(null);
    releaseAppearanceOwnership();
    commitTheme({ css: "", skinId: null, owned: false, surface: "#ffffff", storageValue: NATIVE_MARK });
  };

  // Pause only runtime appearance, retaining saved choices for explicit resume.
  const suspendTheme=()=>{
    themeRequestEpoch++;
    onLeaveWeTheme(true);
    releaseAppearanceOwnership();
    commitTheme({css:"",skinId:null,owned:false,surface:"#ffffff",storageValue:null});
  };
  const resumeTheme=()=>{
    if(autoRestorePaused())return;
    const id=automaticId(),usable=id===NATIVE_MARK||id&&(canApplyTheme(id)||weItems.some(item=>weThemeId(item)===id));
    const chosen=!isChildWindow&&usable?id:(readLastTheme()||readBootTheme()||data.activeId||NATIVE_MARK);
    if(chosen===NATIVE_MARK){clearTheme();return;}
    const we=weItems.find(item=>weThemeId(item)===chosen);
    if(we){applyWeTheme(we);return;}
    if(canApplyTheme(chosen))setTheme(chosen);else clearTheme();
  };

  // 5.6.x 的设置是独立窗口：在那边点主题只改它自己的 DOM，主窗口不会跟着变
  // （实测：在设置窗口调 setTheme 后，主窗口的 dataset.anonbuddySkin 纹丝不动，
  //  但 localStorage 已经写进去了）。两个窗口共享同一个 file:// origin 的
  // localStorage，所以用 storage 事件把状态同步过去。
  // 该事件只在"别的窗口"写入时触发，本窗口自己写不会触发，天然不会形成回环；
  // 再加一道值比较，避免重复应用。
  //
  // ⚠️ 要同步的不止主题：Wallpaper Engine 壁纸走的是另外两个键
  //    （WE_THEME_KEY / WE_PAUSED_KEY）。只盯 LAST_KEY 的话，
  //    在设置窗口里点「应用」换壁纸，主窗口不会有任何反应。
  window.addEventListener("storage", (event) => {
    if (!event || autoRestorePaused()) return;

    if (event.key === LAST_KEY) {
      const current = document.documentElement.dataset.anonbuddySkin ?? null;
      const next = fixedThemeId(event.newValue);
      if (!next || next === NATIVE_MARK) {
        if (current) clearTheme();
        return;
      }
      if (next === current) return;
      if (canApplyTheme(next)) setTheme(next);
      return;
    }

    if(data.fixedThemePolicy&&event.key===BASE_THEME_KEY){
      if(event.newValue==="codex-minimal"&&readWeTheme()){
        const item=weItems.find(candidate=>candidate.id===readWeTheme());
        if(item&&!isCodexLayout())applyWeTheme(item);
      }
      return;
    }
    if (event.key === WE_THEME_KEY) {
      syncWeFromStorage();
      return;
    }

    if (event.key === WE_PAUSED_KEY) {
      wePaused = readWePaused();
      syncBgVideoPlayback();
      syncWeUi();
    }
  });

  for (const theme of data.themes) {
    rows.set(theme.id, row(data.fixedThemePolicy?theme.name:displayName(theme.id, theme.name), theme.accent, () => { if(manualThemeOverride())setTheme(theme.id); panel.style.display = "none"; }, { id: theme.id, renamable: !data.fixedThemePolicy, defaultLabel: theme.name }));
  }

