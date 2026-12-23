  // 保留 DOM 与原生内联样式，只标记命中的非关键页面元素。
  // 输入限定为单个简单选择器，不允许 CSS 声明、通配符、关系选择器或伪类。
  const HIDDEN_ELEMENTS_KEY = "anonbuddySkinHiddenElements";
  const HIDDEN_MARK = "data-anonbuddy-user-hidden";
  const HIDDEN_STYLE_ID = data.menuId + "-hidden-style";
  const PROTECTED_SELECTOR = [
    "html", "body", "#root", "main", "nav", "header", "[role=navigation]", "[data-view-id=sidebar]",
    "[contenteditable]", "textarea", "input", "form", "[role=dialog]", "[aria-modal=true]",
    "[id*='anonbuddy' i]", "[class*='setting' i]", "[id*='setting' i]",
    "[title*='setting' i]", "[aria-label*='setting' i]", "[title*='设置']", "[aria-label*='设置']",
    "[class*='menu' i]", "[class*='titlebar' i]", "[class*='menubar' i]",
  ].join(",");
  const PROTECTED_DESCENDANT = PROTECTED_SELECTOR + ",button[aria-haspopup],a[href*='setting' i]";
  const validHiddenSelector = (value) => {
    if (typeof value !== "string" || value.length > 160) return false;
    return /^(?:[.#][a-zA-Z_][a-zA-Z0-9_-]*|\[data-[a-zA-Z0-9_-]+(?:=(?:"[a-zA-Z0-9_-]+"|'[a-zA-Z0-9_-]+'|[a-zA-Z0-9_-]+))?\])$/.test(value)
      && !/(?:anonbuddy|setting|menu|titlebar|menubar|^#root$)/i.test(value);
  };
  const readHiddenElements = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(HIDDEN_ELEMENTS_KEY) || "[]");
      return Array.isArray(saved) ? [...new Set(saved.filter(validHiddenSelector))].slice(0, 50) : [];
    } catch { return []; }
  };
  let hiddenElements = readHiddenElements();
  const hideStyle = document.createElement("style");
  hideStyle.id = HIDDEN_STYLE_ID;
  hideStyle.textContent = "[" + HIDDEN_MARK + "]{display:none!important}";
  document.getElementById(HIDDEN_STYLE_ID)?.remove();
  document.head.appendChild(hideStyle);
  let marked = new Set();
  const canHideElement = (el) => {
    if (!el.isConnected || !el.parentElement || el.parentElement === document.body) return false;
    // 禁止隐藏整个布局骨架、设置、插件、输入区、菜单及它们的祖先。
    if (el.matches(PROTECTED_SELECTOR) || el.querySelector(PROTECTED_DESCENDANT)) return false;
    if (el.closest(data.settingsRootSelectors.join(",") + ",[id*='anonbuddy' i]")) return false;
    if ([...el.querySelectorAll("button,a,[role=button]"), el].some((node) =>
      /^(?:设置|设置中心|系统设置|偏好设置|settings|preferences)$/i.test((node.textContent || "").trim()))) return false;
    return true;
  };
  const matchesForHiddenSelector = (selector) => {
    try { return [...document.querySelectorAll(selector)].filter(canHideElement); }
    catch { return []; }
  };
  const applyHiddenElements = () => {
    const next = new Set();
    // 设置等独立工具窗口一律不应用隐藏规则，确保恢复入口始终可用。
    if (!isRestorePaused() && !isChildWindow) for (const selector of hiddenElements) {
      for (const el of matchesForHiddenSelector(selector)) next.add(el);
    }
    for (const el of marked) if (!next.has(el)) el.removeAttribute(HIDDEN_MARK);
    for (const el of next) if (!el.hasAttribute(HIDDEN_MARK)) el.setAttribute(HIDDEN_MARK, "1");
    marked = next;
  };
  const saveHiddenElements = (next) => {
    try { localStorage.setItem(HIDDEN_ELEMENTS_KEY, JSON.stringify(next)); }
    catch { return false; }
    hiddenElements = next;
    applyHiddenElements();
    return true;
  };
  const addHiddenElement = (selector) => {
    selector = typeof selector === "string" ? selector.trim() : "";
    if (!validHiddenSelector(selector)) return { ok:false, message:"请输入单个 .class、#id 或 [data-*] 选择器（不能隐藏设置/菜单）。" };
    if (hiddenElements.includes(selector)) return { ok:false, message:"该规则已存在。" };
    if (hiddenElements.length >= 50) return { ok:false, message:"最多保存 50 条规则。" };
    // 有实际匹配时，不允许添加会指向关键区域的选择器。
    const all = [...document.querySelectorAll(selector)];
    if (all.some(el => !canHideElement(el))) return { ok:false, message:"此规则含受保护元素，无法添加。" };
    return saveHiddenElements([...hiddenElements, selector])
      ? { ok:true, message:all.length ? "已隐藏匹配元素。" : "已保存，匹配元素出现时生效。" }
      : { ok:false, message:"本地存储写入失败。" };
  };
  let hiddenFrame = 0;
  const hiddenObserver = new MutationObserver((records) => {
    if (!hiddenElements.length || hiddenFrame) return;
    if (!records.some(r => r.type === "childList" || r.attributeName !== HIDDEN_MARK)) return;
    hiddenFrame = requestAnimationFrame(() => { hiddenFrame = 0; applyHiddenElements(); });
  });
  hiddenObserver.observe(document.body, { subtree:true, childList:true, attributes:true });
  const onDisplayStorage = (event) => {
    if (event.key === ICON_HIDDEN_KEY || event.key === null) {
      iconHidden = readIconHidden(); applyIconVisibility(); settingsPane?.__syncSwitch?.();
    }
    if (event.key === HIDDEN_ELEMENTS_KEY || event.key === null) {
      hiddenElements = readHiddenElements(); applyHiddenElements(); settingsPane?.__syncHidden?.();
    }
  };
  window.addEventListener("storage", onDisplayStorage);
  const disposeHiddenElements = () => {
    window.removeEventListener("storage", onDisplayStorage);
    hiddenObserver.disconnect();
    if (hiddenFrame) cancelAnimationFrame(hiddenFrame);
    for (const el of marked) el.removeAttribute(HIDDEN_MARK);
    marked.clear();
    hideStyle.remove();
  };
  applyHiddenElements();
