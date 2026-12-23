  // 功能入口可见性：仅匹配宿主导航动作，不触碰会话列表、聊天正文或设置。
  const NAV_HIDDEN_KEY = "anonbuddySkinNavHidden";
  const NAV_MARK = "data-anonbuddy-nav-hidden";
  const NAV_SPECS = [
    {id:"assistant",label:"助理",names:["助理","助理Beta","助理 Beta","Assistant","Assistant Beta"],routes:["assistant","claw"]},
    {id:"expert-tools",label:"专家技能连接器",names:["专家技能连接器","专家 技能 连接器","专家、技能、连接器","专家 / 技能 / 连接器","专家/技能/连接器","专家 · 技能 · 连接器","专家、技能和连接器","专家、技能与连接器","Experts, Skills & Connectors","Expert, Skills & Connectors","Experts Skills Connectors","Expert Skills Connectors","Experts / Skills / Connectors","Experts, Skills and Connectors","Expert, Skills and Connectors","专家","Experts","Expert","技能","Skills","Skill","连接器","Connectors","Connector"],routes:["expert-tools","experts-skills-connectors","expert-skills-connectors","expert","experts","skill","skills","connector","connectors"]},
    {id:"library",label:"资料库",names:["资料库","Library","Knowledge Base","Knowledge Library"],routes:["library","knowledge-base","knowledge-library"]},
    {id:"discover",label:"发现",names:["发现","Discover","Discovery","Explore"],routes:["discover","discovery","explore"]},
    {id:"scheduled",label:"定时任务",names:["定时任务","自动化","Scheduled Tasks","Scheduled Task","Automation","Automations"],routes:["automation","automations","scheduled-tasks","scheduled-task"]},
    {id:"discover-apps",label:"发现应用",names:["发现应用","Discover Apps","Discover Applications","Explore Apps"],routes:["discover-apps","discover-applications","explore-apps"]},
  ];
  const NAV_IDS = new Set(NAV_SPECS.map(s=>s.id));
  const normalizeNavigationList=list=>Array.isArray(list)?[...new Set(list.map(id=>["expert","skills","connectors"].includes(id)?"expert-tools":id).filter(id=>NAV_IDS.has(id)))]:[];
  const readNavigationVisibility = () => {
    try {
      const list=JSON.parse(localStorage.getItem(NAV_HIDDEN_KEY)||"[]");
      const normalized=normalizeNavigationList(list);
      if(JSON.stringify(normalized)!==JSON.stringify(list))try{localStorage.setItem(NAV_HIDDEN_KEY,JSON.stringify(normalized));}catch{}
      return normalized;
    } catch { return []; }
  };
  let hiddenNav = readNavigationVisibility();
  const navStyle = document.createElement("style");
  navStyle.id = data.menuId + "-nav-style";
  navStyle.textContent = "[" + NAV_MARK + "]{display:none!important}";
  document.getElementById(navStyle.id)?.remove();
  document.head.appendChild(navStyle);
  let navMarked = new Set();
  const normalizedNavLabel = value => String(value || "").trim().replace(/\s+/g," ").toLowerCase();
  const navSpecFor = (el, homeOnly) => {
    if (el.closest(".settings-modal,.settings-modal-overlay,.settings-modal--window,[id*='anonbuddy' i],.conversation-list-content,.cb-agent-card")) return null;
    // 标签精确相等（不做 contains 或前缀推断）。中文 Beta 与旧自动化名各自显式列出。
    const visibleLabel = normalizedNavLabel(el.textContent);
    const labels = visibleLabel ? [visibleLabel] : [el.getAttribute("aria-label"),el.getAttribute("title")].map(normalizedNavLabel).filter(Boolean);
    // 如果元素同时有路由标记，仅接受单一明确路由段，不匹配任意子串。
    const routes = ["data-route","data-nav-id","data-tab-id","data-action","href"].map(attr=>el.getAttribute(attr))
      .filter(Boolean).map(value=>value.replace(/^#?\/?/,"").replace(/\/$/,"").toLowerCase());
    const options = NAV_SPECS.filter(spec=>!homeOnly || spec.id==="discover-apps");
    const compactCombined = value => normalizedNavLabel(value).replace(/[、，,／/·・|＆&+\s]/g,"").replace(/and(?=connectors?$)/g,"").replace(/[与和](?=连接器$)/g,"");
    const exact=options.find(spec=>labels.some(label=>spec.names.some(name=>normalizedNavLabel(name)===label || (spec.id==="expert-tools" && ["专家技能连接器","expertsskillsconnectors","expertskillsconnectors"].includes(compactCombined(label))))));
    if (exact) return exact;
    // 有可读标签但没有精确命中，不通过路由猜测其他功能；只允许纯图标导航项回退。
    if (labels.length) return null;
    return options.find(spec=>routes.some(route=>spec.routes.includes(route))) || null;
  };
  const applyNavigationVisibility = () => {
    const next = new Set(), canApply = !/[?&](?:windowKind|windowAppId)=/i.test(location.search);
    if (!isRestorePaused() && hiddenNav.length && canApply) {
      const sidebar = document.querySelector("[data-view-id=sidebar]");
      // 原生顶部导航类已由 WorkBuddy 5.9.4 的现有回归脚本确认；其他版本只补精确路由标识的动作。
      const candidates = sidebar?.querySelectorAll(".conversation-list-tab-button,.conversation-list-tab-button button,.conversation-list-tab-row[role=button],.conversation-list-tab-row button,.conversation-list-header button,button[data-route],a[data-route],button[data-nav-id],a[data-nav-id],button[data-tab-id],a[data-tab-id],button[data-action],a[href], .conversation-list-header button[aria-label],.conversation-list-header button[title]") ?? [];
      for (const el of candidates) {
        // 排除容器内含其它独立动作，避免隐藏多个导航/折叠组。
        if (el.querySelector("button,a,[role=button]")) continue;
        const spec=navSpecFor(el,false);
        if (spec && hiddenNav.includes(spec.id)) {
          // 若宿主把唯一按钮包进专属导航行，连该行一起隐藏，防止留下空槽。
          const row=el.closest(".conversation-list-tab-row,.conversation-list-tab-button-box");
          const actions=row ? [...row.querySelectorAll("button,a,[role=button]")] : [];
          if (row && row!==el && actions.length===1 && actions[0]===el && normalizedNavLabel(row.textContent)===normalizedNavLabel(el.textContent)) next.add(row);
          else next.add(el);
        }
      }
      // 发现应用可能是主页单独入口。仅在首页已知容器中寻找完整标签，不扫描任意聊天正文。
      for (const el of document.querySelectorAll(".wb-home-header button,.wb-home-header a,.wb-home-header__title-wrap button,.wb-home-header__title-wrap a,.wb-home-route button,.wb-home-route a,.wb-home-page button,.wb-home-page a,.wb-home-input-slot button,.wb-home-input-slot a")) {
        const spec=navSpecFor(el,true);
        if (spec && hiddenNav.includes(spec.id)) next.add(el);
      }
    }
    for (const el of navMarked) if (!next.has(el)) el.removeAttribute(NAV_MARK);
    for (const el of next) if (!el.hasAttribute(NAV_MARK)) el.setAttribute(NAV_MARK,"1");
    navMarked = next;
  };
  const saveNavigationVisibility = (next) => {
    if (!Array.isArray(next)) return false;
    next=normalizeNavigationList(next);
    try {localStorage.setItem(NAV_HIDDEN_KEY,JSON.stringify(next));} catch {return false;}
    hiddenNav=next; applyNavigationVisibility(); return true;
  };
  let navPending=false;
  const navObserver = new MutationObserver(records=>{
    if (navPending || !hiddenNav.length || !records.some(r=>r.type!=="attributes"||r.attributeName!==NAV_MARK)) return;
    navPending=true;
    queueMicrotask(()=>{navPending=false;if(!stopped) applyNavigationVisibility();});
  });
  navObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["class","aria-label","title","data-route","data-nav-id","data-tab-id","data-action","href"]});
  const onNavStorage = event => {
    if(event.key!==NAV_HIDDEN_KEY && event.key!==null)return;
    hiddenNav=readNavigationVisibility();applyNavigationVisibility();settingsPane?.__syncPersonalization?.();
  };
  window.addEventListener("storage",onNavStorage);
  const disposeNavigationVisibility = () => {
    window.removeEventListener("storage",onNavStorage);
    navObserver.disconnect();
    for(const el of navMarked) el.removeAttribute(NAV_MARK);
    navMarked.clear();navStyle.remove();
  };
  applyNavigationVisibility();
