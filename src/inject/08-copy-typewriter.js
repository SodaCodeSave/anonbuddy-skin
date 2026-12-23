  // ---- 文案替换：侧边栏应用名 + 欢迎页主标题 ----
  // 这两处都是 React 从 i18n 词条直接渲染的文本，皮肤只能改样式改不到字。
  // 做法是原地改**文本节点**，不重建节点：
  //   - 侧边栏 .logo-workbuddy-title 是个 <span>，直接写 textContent 即可；
  //   - 欢迎页主标题 h1 是 "滚动槽" 的结构（原生翻滚会往里插 roll-cell），
  //     所以只替换它**当前那个 span** 的文字，绝不动 h1 本身和它的兄弟节点，
  //     否则会把原生翻滚动画赖以工作的裁剪槽结构拆掉。
  // 用 MutationObserver 守着：React 每次重新渲染 / 重新挂载都会把文案写回原文，
  // 必须改回去（切页、切场景、启动都会重渲染）。
  const DEFAULT_COPY = { brand:"ChihayaAnon AI", title:"探索未至之境" };
  const COPY_KEY = "anonbuddySkinCopy";
  const LOGO_KEY="anonbuddySkinShowWorkBuddyLogo",LOGO_ATTR="data-anonbuddy-workbuddy-logo";
  const readWorkBuddyLogoEnabled=()=>{try{return localStorage.getItem(LOGO_KEY)==="1";}catch{return false;}};
  let workBuddyLogoEnabled=readWorkBuddyLogoEnabled(),logoSvgSerial=0;
  const isLogoMainWindow=()=>!/[?&](?:windowKind|windowAppId)=/i.test(location.search)&&window.top===window;
  const directBrandText=el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue||"").join("").trim();
  const setDirectBrandText=(el,text)=>{
    const nodes=[...el.childNodes].filter(n=>n.nodeType===3);
    if(nodes.length){
      if(nodes[0].nodeValue!==text)nodes[0].nodeValue=text;
      for(const node of nodes.slice(1))if(node.nodeValue!=="")node.nodeValue="";
    }else if(text)el.insertBefore(document.createTextNode(text),el.querySelector(":scope > ["+LOGO_ATTR+"]"));
  };
  const buildWorkBuddyLogo=()=>{
    const wrap=document.createElement("span");wrap.setAttribute(LOGO_ATTR,"1");wrap.setAttribute("role","img");wrap.setAttribute("aria-label","WorkBuddy");
    wrap.style.cssText="display:inline-flex;align-items:center;justify-content:flex-start;gap:6px;vertical-align:middle;line-height:1;white-space:nowrap;color:inherit;";
    const addSvg=(source,width,height)=>{
      if(typeof source!=="string"||!source)return;
      const suffix="anonbuddy-wb-"+(++logoSvgSerial);
      const unique=source.replace(/id="([^"]+)"/g,(_,id)=>`id="${id}-${suffix}"`).replace(/url\(#([^)]*)\)/g,(_,id)=>`url(#${id}-${suffix})`).replace(/href="#([^"]+)"/g,(_,id)=>`href="#${id}-${suffix}"`);
      const svg=makePaletteIcon(width,unique);svg.setAttribute("height",String(height));svg.style.cssText=`display:block;flex:none;width:${width}px;height:${height}px;color:inherit;`;
      wrap.appendChild(svg);
    };
    addSvg(data.nativeThemeSvg,23,23);addSvg(data.workBuddyTextSvg,54,23);
    return wrap;
  };
  // WorkBuddy 5.13 has a brand-line and a separate version child in the
  // conversation-list-brand-block. Reflow only the two verified siblings.
  const BRAND_LAYOUT="data-anonbuddy-brand-layout",BRAND_VERSION="data-anonbuddy-brand-version";
  const brandLayouts=new Map();
  const clearBrandLayout=el=>{
    const old=brandLayouts.get(el);if(!old)return;
    old.parent.removeAttribute(BRAND_LAYOUT);old.version.removeAttribute(BRAND_VERSION);brandLayouts.delete(el);
  };
  const fitBrandVersion=el=>{
    const block=el.closest(".conversation-list-brand-block"),line=el.closest(".conversation-list-brand-line");
    const candidates=[block,line].filter(Boolean);
    let pair=null;
    for(const parent of candidates){
      const direct=[...parent.children],brand=direct.find(child=>child===el||child.contains(el));
      const versions=direct.filter(child=>child!==brand&&/^v?\d+\.\d+\.\d+(?:\.\d+)?(?:[-+][a-z0-9.-]+)?$/i.test((child.textContent||"").trim()));
      if(brand&&versions.length===1){pair={parent,version:versions[0]};break;}
    }
    const previous=brandLayouts.get(el);
    if(previous&&(!pair||previous.parent!==pair.parent||previous.version!==pair.version))clearBrandLayout(el);
    if(pair){pair.parent.setAttribute(BRAND_LAYOUT,"1");pair.version.setAttribute(BRAND_VERSION,"1");brandLayouts.set(el,pair);}
  };
  const setWorkBuddyLogoEnabled=value=>{
    if(autoRestorePaused())return false;
    const next=Boolean(value);try{localStorage.setItem(LOGO_KEY,next?"1":"0");}catch{return false;}
    workBuddyLogoEnabled=next;applyCopy();settingsPane?.__syncPersonalization?.();return true;
  };

  const cleanCopy = (value, fallback) => typeof value === "string" && value.trim() && !/[\u0000-\u001f\u007f]/.test(value) ? [...value.trim()].slice(0,80).join("") : fallback;
  const readCopy = () => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(COPY_KEY) || "{}") || {}; } catch {}
    return { brand:cleanCopy(saved.brand,DEFAULT_COPY.brand), title:cleanCopy(saved.title,DEFAULT_COPY.title) };
  };
  let { brand: BRAND_TEXT, title: HERO_TITLE_TEXT } = readCopy();
  const WELCOME_KEY="anonbuddySkinWelcomeSchedule";
  const DEFAULT_WELCOME={mode:"default",morning:"",noon:"",evening:"",night:""};
  const cleanWelcome=value=>({mode:value?.mode==="time"?"time":"default",...Object.fromEntries(["morning","noon","evening","night"].map(key=>[key,cleanCopy(value?.[key],"")]))});
  const readWelcome=()=>{try{return cleanWelcome(JSON.parse(localStorage.getItem(WELCOME_KEY)||"null"));}catch{return {...DEFAULT_WELCOME};}};
  let welcomeSchedule=readWelcome();
  const welcomeSlot=(now=new Date())=>{const h=now.getHours();return h>=5&&h<11?"morning":h>=11&&h<17?"noon":h>=17&&h<23?"evening":"night";};
  const welcomeText=()=>welcomeSchedule.mode==="time"?(welcomeSchedule[welcomeSlot()]||HERO_TITLE_TEXT):HERO_TITLE_TEXT;
  const saveWelcome=value=>{
    if(autoRestorePaused())return false;
    const next=cleanWelcome(value);
    try{localStorage.setItem(WELCOME_KEY,JSON.stringify(next));}catch{return false;}
    welcomeSchedule=next;applyCopy();settingsPane?.__syncPersonalization?.();return true;
  };
  const uprightCopyStyle=document.createElement("style");
  uprightCopyStyle.id=data.menuId+"-welcome-upright";
  uprightCopyStyle.textContent=".wb-home-header__title,.wb-home-header__title > span,.wb-home-header__title > span > i {font-style:normal!important}"+
    "[data-anonbuddy-brand-layout=\"1\"]{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;width:100%!important;box-sizing:border-box!important;min-width:0!important;gap:8px!important;}"+
    "[data-anonbuddy-brand-layout=\"1\"]>[data-anonbuddy-brand-version=\"1\"]{flex:0 0 auto!important;align-self:center!important;margin:0 0 0 auto!important;width:auto!important;white-space:nowrap!important;}"+
    "[data-anonbuddy-brand-layout=\"1\"]>.conversation-list-brand-line{flex:0 1 auto!important;min-width:0!important;width:auto!important;}";

  const savedBrand = new Map();
  const savedTitle = new Map();
  const BRAND_ORIGINALS = new Set(["WorkBuddy AI", "WorkBuddy"]);
  const HERO_ORIGINALS = new Set([
    "WorkBuddy, 我帮你",
    "WorkBuddy，我帮你",
    "WorkBuddy, Ideas into reality",
  ]);

  // 换掉元素里所有文本节点，但保留元素/子节点结构（只改 nodeValue）
  const replaceText = (el, text) => {
    let changed = false;
    for (const node of el.childNodes) {
      if (node.nodeType !== 3) continue;          // 只认文本节点
      if (node.nodeValue === text) continue;
      node.nodeValue = text;
      changed = true;
    }
    return changed;
  };

  // ---- 逐字拆分（打字机动画的载体）----
  // 为什么必须拆：CSS 没法"按第 n 个字"分别给动画延迟，纯 CSS 做不到真正的逐字。
  // 所以把 <span>探索未至之境</span> 拆成 <span><i>探</i><i>索</i>...</span>，
  // 每个字自己一个 animation-delay。
  //
  // 实测 React **不会**还原这个结构：它只 diff 自己管理的节点，插进内层 span 的
  // 孙子节点不在它的 reconciler 视野里（3 秒内 + 切场景重渲染都保持完好）。
  //
  // 拆字后有个必须处理的副作用：每个字变成独立盒子，background-image 会在
  // 每个字上**重新开始**，整行渐变就退化成"6 个相同色块"。解法是给每个字设
  // background-size = 整行宽、background-position-x = 负的该字左偏移，
  // 让渐变"跨字连续"。实测与不拆的基线渲染完全一致。
  const CHAR_TAG = "i";
  const charSelector = (root) => root.querySelectorAll(":scope > span > " + CHAR_TAG);

  const splitTitle = (host) => {
    // host 是承载文字的 span（h1 > span > 文字）
    const text = (host.textContent ?? "").trim();
    if (!text) return false;
    // 幂等：已经拆过就不重复拆（否则每帧都在重组 DOM）
    const existing = charSelector(host.parentElement ?? host);
    if (existing.length === [...text].length && [...existing].map((c) => c.textContent).join("") === text) return false;

    host.textContent = "";
    const chars = [...text];
    const frag = document.createDocumentFragment();
    chars.forEach((ch, index) => {
      const node = document.createElement(CHAR_TAG);
      node.textContent = ch;
      // 延迟靠 CSS 变量下发，CSS 里用 calc 算，避免把时序写死在 JS 里
      node.style.setProperty("--wb-char-index", String(index));
      frag.appendChild(node);
    });
    host.appendChild(frag);
    return true;
  };

  // 拆字后重新对齐渐变：让整行看起来还是一整条渐变，而不是每个字各一条。
  // 入参可以是 h1，也可以是 document（resize / 字体就绪时全量重算）。
  const alignCharGradient = (scope) => {
    // 承载文字的 span = h1 的直接子 span；它内部才是逐字 <i>
    const hosts = scope.matches?.(".wb-home-header__title")
      ? scope.querySelectorAll(":scope > span")
      : scope.querySelectorAll(".wb-home-header__title > span");
    for (const host of hosts) {
      const chars = host.querySelectorAll(":scope > " + CHAR_TAG);
      if (!chars.length) continue;
      // 先清掉上一轮的背景尺寸，量到自然宽度后才能算准
      for (const node of chars) {
        node.style.backgroundSize = "";
        node.style.backgroundPosition = "";
      }
      const hostRect = host.getBoundingClientRect();
      const total = hostRect.width;
      if (!total) continue;                 // 布局未稳定（如还没挂载完），下一帧再算
      for (const node of chars) {
        const rect = node.getBoundingClientRect();
        const offset = rect.left - hostRect.left;
        node.style.backgroundSize = total + "px 100%";
        node.style.backgroundPosition = (-offset) + "px 0";
      }
    }
  };

  const applyCopy = () => {
    if(autoRestorePaused()){restoreCustomCopy();uprightCopyStyle.remove();return;}
    if(!uprightCopyStyle.isConnected)document.head.append(uprightCopyStyle);
    const effectiveTitle=welcomeText();
    for (const node of savedBrand.keys()) if (!node.isConnected) {clearBrandLayout(node);savedBrand.delete(node);}
    for (const node of savedTitle.keys()) if (!node.isConnected) savedTitle.delete(node);
    document.querySelectorAll(".logo-workbuddy-title").forEach((el) => {
      const current = directBrandText(el);
      let record = savedBrand.get(el);
      if (BRAND_ORIGINALS.has(current) && current !== record?.last) {
        record = { original:current, originalTitle:record?record.originalTitle:el.getAttribute("title"), last:current };
        savedBrand.set(el, record);
      } else if (!record && current === DEFAULT_COPY.brand) {
        record = {original:"WorkBuddy AI",originalTitle:null,last:current}; savedBrand.set(el,record);
      }
      if (!record || (current !== record.last && !BRAND_ORIGINALS.has(current))) {clearBrandLayout(el);el.querySelector(":scope > ["+LOGO_ATTR+"]")?.remove();return;}
      const showLogo=workBuddyLogoEnabled&&isLogoMainWindow()&&!!el.closest('[data-view-id="sidebar"],.conversation-list-logo');
      if(showLogo){
        setDirectBrandText(el,"");
        if(!el.querySelector(":scope > ["+LOGO_ATTR+"]"))el.appendChild(buildWorkBuddyLogo());
        record.last="";fitBrandVersion(el);
      }else{
        clearBrandLayout(el);
        el.querySelector(":scope > ["+LOGO_ATTR+"]")?.remove();
        setDirectBrandText(el,BRAND_TEXT);
        record.last=BRAND_TEXT;
      }
      const tooltip=showLogo?"WorkBuddy":BRAND_TEXT;
      if(el.getAttribute("title")!==tooltip)el.setAttribute("title",tooltip);
    });
    document.querySelectorAll(".wb-home-header__title").forEach((el) => {
      const current = (el.textContent ?? "").trim();
      let record = savedTitle.get(el);
      if (HERO_ORIGINALS.has(current) && current !== record?.last) {
        const host = [...el.children].find(child => child.tagName === "SPAN" && (child.textContent ?? "").trim() === current) ?? el;
        record = { original:current, host, gap:el.style.gap, last:current };
        savedTitle.set(el,record);
      } else if (!record && current === DEFAULT_COPY.title) {
        const host = [...el.children].find(child => child.tagName === "SPAN" && (child.textContent ?? "").trim() === current) ?? el;
        record = {original:document.documentElement.lang.startsWith("en")?"WorkBuddy, Ideas into reality":"WorkBuddy，我帮你",host,gap:"",last:current}; savedTitle.set(el,record);
      }
      if (!record || !record.host.isConnected || current !== record.last) return;
      if (current !== effectiveTitle) {
        if (record.host.querySelector(":scope > " + CHAR_TAG)) record.host.textContent = effectiveTitle;
        else if (!replaceText(record.host,effectiveTitle)) return;
        el.style.gap = "0px";
        record.last = effectiveTitle;
      }
      if (record.host !== el && !record.host.querySelector(":scope > " + CHAR_TAG)) splitTitle(record.host);
      alignCharGradient(el);
    });
  };
  const restoreCustomCopy = () => {
    for (const [el, record] of savedBrand) {
      clearBrandLayout(el);
      if(!el.isConnected)continue;
      const current=directBrandText(el);
      el.querySelector(":scope > ["+LOGO_ATTR+"]")?.remove();
      if(current!==record.last)continue;
      setDirectBrandText(el,record.original);
      if (record.originalTitle === null) el.removeAttribute("title"); else el.setAttribute("title",record.originalTitle);
    }
    for (const [el, record] of savedTitle) {
      if (!el.isConnected || !record.host.isConnected || (el.textContent ?? "").trim() !== record.last) continue;
      if (record.host.querySelector(":scope > " + CHAR_TAG)) record.host.textContent = record.original;
      else replaceText(record.host,record.original);
      el.style.gap = record.gap;
    }
    savedBrand.clear(); savedTitle.clear();
  };
  const updateCopy = (patch) => {
    if(autoRestorePaused())return false;
    const next = {brand:cleanCopy(patch.brand, BRAND_TEXT), title:cleanCopy(patch.title,HERO_TITLE_TEXT)};
    try { localStorage.setItem(COPY_KEY,JSON.stringify(next)); } catch { return false; }
    BRAND_TEXT = next.brand; HERO_TITLE_TEXT = next.title;
    applyCopy();
    return true;
  };
  const onCopyStorage = (event) => {
    if(event.key===WELCOME_KEY||event.key===null)welcomeSchedule=readWelcome();
    if(event.key===LOGO_KEY||event.key===null)workBuddyLogoEnabled=readWorkBuddyLogoEnabled();
    if (event.key !== COPY_KEY && event.key!==WELCOME_KEY && event.key!==LOGO_KEY && event.key!=="anonbuddySkinRestorePaused" && event.key !== null) return;
    const next = readCopy();
    BRAND_TEXT = next.brand; HERO_TITLE_TEXT = next.title;
    applyCopy(); settingsPane?.__syncPersonalization?.();
  };
  window.addEventListener("storage",onCopyStorage);

  // 节流：MutationObserver 在 React 渲染期会疯狂回调，合并到下一帧统一处理
  // stopped：实例被 dispose 后，已经排进队列的 rAF / interval 回调必须变成空操作，
  // 否则旧实例会在新实例（或 restore 之后）把标题又拆一次。
  // （声明位置故意靠前：外观联动那段的 interval 回调也要读它）
  let copyScheduled = false;
  const scheduleCopy = () => {
    if (stopped || copyScheduled) return;
    copyScheduled = true;
    // ⚠️ 不能只靠 rAF 来重置标志位（2026-09-29 实测踩坑）：
    //    页面不可见时（窗口最小化 / 被收进托盘）requestAnimationFrame **完全不执行**
    //    —— 实测 hidden 状态下 300ms 内零回调。而重置写在 rAF 回调里，那次回调不来，
    //    copyScheduled 就永久卡在 true，之后每一次 scheduleCopy 都被它挡掉，
    //    文案替换的自动修复彻底停摆：切页 / React 重渲染把标题写回原文之后，
    //    再也不会变回来（观察器和 1.5s 定时器都走这里，一起阵亡）。
    //    加一道定时器兜底：rAF 与 setTimeout 谁先到用谁，标志位一定会被放掉。
    //    （setTimeout 在后台页面会被节流，但仍会执行；rAF 是压根不执行，这是区别。）
    const flush = () => {
      if (!copyScheduled) return;
      copyScheduled = false;
      if (stopped) return;
      applyCopy();
    };
    requestAnimationFrame(flush);
    // 隐藏场景的第二道与第三道兜底：
    //   页面不可见时 rAF 压根不执行（见上），而定时器会被 Chromium 节流 ——
    //   隐藏超过一会儿之后 setInterval/setTimeout 能拖到秒级甚至分钟级。
    //   两条路都慢，文案替换就会拖到用户重新看到窗口才补上（实测：还原成原文案后
    //   等 9.5 秒毫无反应）。microtask 不受页面可见性影响，用它兜住这一档；
    //   可见时它也先跑一次，但 applyCopy 幂等、且同一批 MutationObserver 回调
    //   本来就已经被合并过，代价可以忽略。
    queueMicrotask(flush);
  };
  applyCopy();

  const copyObserver = new MutationObserver(scheduleCopy);
  // 只观察这两处的父容器（子树 + 文字），避免监听整个 body 带来的开销
  const watchRoots = () => {
    if (stopped) return;
    const roots = new Set();
    for (const el of document.querySelectorAll(".conversation-list-header, .wb-home-header__title-wrap")) {
      roots.add(el);
    }
    // 侧边栏整体重挂时 header 会换节点，所以再兜一层侧边栏 + 首页路由容器
    for (const sel of ["[data-view-id=sidebar]", "[data-view-id=main-content]"]) {
      const el = document.querySelector(sel);
      if (el) roots.add(el);
    }
    for (const root of roots) {
      if (copyObserver.__roots?.has(root)) continue;
      copyObserver.observe(root, { childList: true, subtree: true, characterData: true });
      (copyObserver.__roots ??= new Set()).add(root);
    }
    if (window.__anonbuddySkin?.copy) window.__anonbuddySkin.copy.applied = (copyObserver.__roots?.size ?? 0);
  };
  watchRoots();

  // 路由切换后侧边栏 / 首页容器会换成新节点，定期把观察目标补全（幂等，开销极低）
  const watchTimer = setInterval(() => {
    watchRoots();
    scheduleCopy();
  }, 1500);

  // 窗口尺寸变化会让字宽变，渐变偏移要重算（防抖，因为 resize 事件很密）
  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { alignCharGradient(document); }, 120);
  };
  window.addEventListener("resize", onResize);

  // 字体加载完成后字宽会变（PingFang SC 是系统字体，一般已就绪，但首次仍可能闪一下）
  if (document.fonts?.ready) document.fonts.ready.then(() => { if (!stopped) alignCharGradient(document); });

  // 统一停机：停掉本实例所有定时器 / 监听器 / 观察器。
  // 必须幂等，且要在合并逐字节点之前调用（见 copy.restore 的注释）。
  const dispose = () => {
    stopped = true;
    clearInterval(watchTimer);
    clearInterval(settingsTimer);
    clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    copyObserver.disconnect();
    settingsObserver.disconnect();
    window.removeEventListener("storage",onRestoreStorage);
    window.removeEventListener("storage",onFpsStorage);
    restoreGlassInline();restoreGlassVars();
    disposeHiddenElements();
    disposeNavigationVisibility();
    disposeBuddyImage();
    disposeAutoTheme();
    disposeComposerPermission();
    disposeChatFade();
    disposeSafetyContrast();
    disposeReplyModelAuthors();
    buddyStationClaim.dispose();
    disposeSurfaceProfile();
    window.removeEventListener("storage",onCopyStorage);
    restoreCustomCopy();uprightCopyStyle.remove();
    // 设置面板里的注入物要一起收掉：它们是挂在 React 容器里的，
    // 只 disconnect 观察器会留下一份"孤儿"条目/面板。重新 apply 时新实例
    // 又会插一份 → 导航栏出现两个同名条目、内容区出现两层列表。
    try { closePluginPane(); } catch {}
    try { removeSettingsNavigationListener(); } catch {}
    try { document.getElementById(PANE_STYLE_ID)?.remove(); } catch {}
    try { document.getElementById(data.menuId + "-settings-group")?.remove(); } catch {}
    try { pluginEntry?.remove(); } catch {}
    try { settingsPane?.remove(); } catch {}
    pluginEntry = null;
    customEntry = null;
    settingsPane = null;
    pluginEntryActive = false;
    // 外观联动：监听器与轮询必须一起收掉。否则旧实例的捕获监听器还挂在 document 上，
    // 「外观护栏」会叠加多份（虽然幂等，但 stopped 之后的行为不可预期），
    // 护栏轮询也会一直被旧实例继续跑。
    document.removeEventListener("pointerdown", onGuardCapture, true);
    document.removeEventListener("click", onGuardCapture, true);
    guardUiObserver.disconnect();
    if (guardWatchTimer !== null) { clearInterval(guardWatchTimer); guardWatchTimer = null; }
    // 卸载时把「皮肤接管」的声明撤掉，并解除外观护栏，让原生外观恢复自理
    enforceAppearanceGuard(null);
    document.documentElement.removeAttribute("data-skin");
    delete document.documentElement.dataset.anonbuddyFlat;delete document.documentElement.dataset.anonbuddyLayout;delete document.documentElement.dataset.anonbuddyWallpaperActive;
    // WebWallGL 必须真销毁：destroy 才会停渲染循环并释放 WebGL 上下文。
    // 顺序必须在 bgLayer.remove() **之前** —— 反了就先摘掉容器、实例的循环还活着（幂等红线）。
    try { releaseWebWallGL(); } catch {}
    if (weGradientEl) { try { weGradientEl.remove(); } catch {} weGradientEl = null; }
    // 背景媒体层是我们插的节点，必须一起收掉（幂等红线：重复 apply 不能叠层）
    try { bgLayer?.remove(); } catch {}
    bgLayer = null;
    // 侧边栏上的内联模糊也要清掉，否则 pause 后原生界面会留着我们的模糊
    // restoreGlassInline() restores only plugin-owned changes on both glass surfaces.
    // WE 视频必须真释放（pause + 清 src + load()），否则旧实例的解码器会一直在后台跑
    releaseBgVideo();
    try { weToggleBtn.remove(); } catch {}
  };

  // 历史自定义主题全部还原成菜单行（按上传顺序，排在「＋ 自定义图片」上面）
  for (const theme of readCustomThemes()) {
    customThemes.push(theme);
    renderCustomRow(theme);
  }

