  // ==================== 设置面板集成 ====================
  // 在 WorkBuddy 设置面板（.settings-modal-overlay）左侧「功能」分组里插一个
  // 「ChihayaAnon 插件」条目，点它时右侧内容区换成我们的面板。
  //
  // 为什么用 MutationObserver 而不是直接在导航栏上插：
  //   设置面板是 React 渲染的，每次打开 / 切换 tab 都会重建整个 .settings-navigation，
  //   我们插进去的按钮会被一起回收。只能守着导航栏，出现就补。
  //
  // 内容区不能真的"接管"右上角面板（那需要 React 路由），做法是：
  //   原生 .settings-modal__panel 保留，我们只在它上面盖一层自己的面板并切换显隐。
  //   切到别的 tab 时（原生面板内容变了）自动把自己收起来。

  const pluginEntryId = data.menuId + "-settings-entry";
  const pluginPaneId = data.menuId + "-settings-pane";
  const customEntryId = data.menuId + "-custom-entry";
  let customEntry = null;
  let pluginSection = "skin";
  let settingsPane = null;      // 右侧我们的面板
  let pluginEntry = null;       // 左侧导航条目
  let pluginEntryActive = false;

  // 插件设置使用独立样式与系统深浅色；宿主仅提供挂载容器。
  // 设置弹窗根容器解析：按候选列表逐个试，不依赖单一类名，也不依赖任何顺序。
  // 旧版（5.5.x）：设置是主窗口内的弹层，根是 .settings-modal-overlay。
  // 新版（5.6.x）：设置跑在独立 renderer 窗口里，没有 overlay 包装，根是 .settings-modal--window。
  // 两者内层结构一致，所以只需要在这里吸掉差异。
  const resolveSettingsRoot = () => {
    for (const selector of data.settingsRootSelectors) {
      const el = document.querySelector(selector);
      if (el) return el;
    }
    return null;
  };

  const currentThemeId = () => data.fixedThemePolicy?(isCodexLayout()?"codex-minimal":null):document.documentElement.dataset.anonbuddySkin??null;

  // 面板行：和悬浮菜单的 row 同源（复用 row()），只是容器不同、点击后不关面板
  const paneRow = (label, dotColor, onPick, options = {}) => row(label, dotColor, onPick, options);

  // ⚠️ 这两个工厂必须定义在 buildSettingsPane **之前**（模块级 const 有 TDZ）。
  //    「自动调优」按钮长在外观调节那一组上，比壁纸那一组更早求值 —— 放在壁纸段里
  //    会让整个 buildSettingsPane 抛 ReferenceError，症状是"面板根本建不出来"
  //    （点入口没反应、pane 元素不存在），而不是某一块少了东西。
  const mkWeBtn = (text, primary) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = text;
    btn.style.cssText = "border-radius:8px;cursor:pointer;font:500 12px/1 system-ui;padding:7px 11px;" +
      (primary
        ? "border:1px solid var(--wb-pane-accent,#24c9d7);background:var(--wb-pane-accent,#24c9d7);color:var(--wb-pane-on-accent,#fff);"
        : "border:1px solid var(--wb-pane-border,rgba(0,0,0,.14));background:transparent;color:inherit;");
    return btn;
  };
  const mkWeHeadRow = (labelText) => {
    const rowEl = document.createElement("div");
    rowEl.className="wb-p-control-row";rowEl.style.cssText = "display:flex;align-items:center;gap:10px;";

    const labelEl = document.createElement("span");
    labelEl.textContent = labelText;

    labelEl.style.cssText = "flex:none;font:400 12px/1.4 system-ui;opacity:.8;";
    rowEl.appendChild(labelEl);
    return rowEl;
  };

  // ---- 面板控件样式 ----
  // 口径取自 dsh-wallpaper-engine（MIT）的控件设计：track 4px / thumb 16px 带 accent 边框 /
  // 数值回显 48px 胶囊 / 只过渡非布局属性（background-color、transform 这类），
  // 动画曲线用 cubic-bezier(.16,1,.3,1)。
  // 做成一份样式表而不是每个元素各写一坨内联：内联写法在六个滑块上已经看得出重复，
  // 而且没有 hover/active 伪类可用（内联给不了 ::-webkit-slider-thumb）。
  // ⚠️ 整段在模板字符串之外（是数组 join），所以这里可以用双引号里的 CSS 原样书写。
  const PANE_STYLE_ID = data.menuId + "-pane-style";
  const ensurePaneStyle = () => {
    const existing=document.getElementById(PANE_STYLE_ID);
    if(existing?.dataset.wbLayout==="self-contained-v2")return;
    existing?.remove();
    const styleEl = document.createElement("style");
    styleEl.id = PANE_STYLE_ID;
    styleEl.dataset.wbLayout="self-contained-v2";
    styleEl.textContent = [
      "#"+pluginPaneId+",.wb-p-nav-group{--wb-pane-surface:#f7f6fa;--wb-pane-card:#ffffff;--wb-pane-text:#23212a;--wb-pane-muted:#676373;--wb-pane-input:#f3f1f7;--wb-pane-border:#e3dfea;--wb-pane-accent:#6354b5;--wb-pane-on-accent:#fff;--wb-pane-active:#e9e3ff;--wb-pane-hover:#eeebf5;--wb-pane-switch-off:#a7a2b2;--wb-pane-track:#dfd9e9;--wb-p-switch-width:36px;--wb-p-switch-height:22px;--wb-p-switch-thumb:16px;color-scheme:light;}",
      "@media(prefers-color-scheme:dark){#"+pluginPaneId+",.wb-p-nav-group{--wb-pane-surface:#201f26;--wb-pane-card:#292731;--wb-pane-text:#f0edf6;--wb-pane-muted:#b8b1c7;--wb-pane-input:#35323f;--wb-pane-border:#454050;--wb-pane-accent:#c4b5ff;--wb-pane-on-accent:#2a1d66;--wb-pane-active:#403568;--wb-pane-hover:#383444;--wb-pane-switch-off:#6e687b;--wb-pane-track:#544d62;color-scheme:dark;}}",
      "#"+pluginPaneId+"{box-sizing:border-box;font-size:13px;line-height:1.45;min-width:0;background:var(--wb-pane-surface)!important;color:var(--wb-pane-text)!important;container-type:inline-size;}",
      ".wb-p-nav-group{margin:10px 4px 0;padding:6px;border:1px solid var(--wb-pane-border);border-radius:12px;background:var(--wb-pane-surface);color:var(--wb-pane-text);font:500 13px/1.4 system-ui;}",
      ".wb-p-nav-title{padding:4px 8px;font-size:11px;font-weight:650;color:var(--wb-pane-muted);}",
      ".wb-p-nav-entry{display:flex;width:100%;align-items:center;gap:8px;border:0;border-radius:8px;padding:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;}",
      ".wb-p-nav-entry span:last-child{min-width:0;overflow-wrap:anywhere;white-space:normal;}",
      ".wb-p-nav-entry:hover{background:var(--wb-pane-hover);}.wb-p-nav-entry[aria-current=page]{background:var(--wb-pane-active);color:var(--wb-pane-accent);font-weight:650;}",
      ".settings-navigation[data-wb-plugin-nav-active] .settings-navigation__item--active{background:transparent!important;font-weight:400!important;color:inherit!important;box-shadow:none!important;}",
      ".wb-p-nav-entry:focus-visible,#"+pluginPaneId+" :is(button,input,select,[tabindex]):focus-visible{outline:2px solid var(--wb-pane-accent);outline-offset:2px;}",
      ".wb-p-header{flex:none;display:flex;align-items:center;gap:10px;justify-content:space-between;padding:13px 16px 8px;}",
      ".wb-p-heading{margin:0;font:650 20px/1.3 system-ui;letter-spacing:-.025em;}",
      ".wb-p-tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:thin;flex:none;margin:0 16px 6px;padding:4px;border:1px solid var(--wb-pane-border);border-radius:12px;background:var(--wb-pane-input);}",
      ".wb-p-tab{flex:1 0 auto;display:flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:8px;background:transparent;color:var(--wb-pane-muted);font:600 12px/1.35 system-ui;padding:9px 10px;cursor:pointer;white-space:nowrap;}",
      ".wb-p-tab[aria-selected=true]{background:var(--wb-pane-active);color:var(--wb-pane-text);box-shadow:0 1px 2px #0001;}.wb-p-tab:hover{color:var(--wb-pane-text);}",
      ".wb-p-note{margin:0 16px 6px;padding:7px 10px;color:var(--wb-pane-muted);background:var(--wb-pane-card);border:1px solid var(--wb-pane-border);border-radius:8px;font-size:11px;}",
      ".wb-p-panel-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 16px 18px;scrollbar-width:thin;}",
      ".wb-p-tab-panel{min-width:0;}.wb-p-tab-panel>*{margin-bottom:12px!important;}",
      "#"+pluginPaneId+" [hidden]{display:none!important;}",
      "#"+pluginPaneId+" button:disabled{opacity:.45;cursor:not-allowed;}",
      "#"+pluginPaneId+" .wb-p-setting-row>span:first-child{min-width:0;}",
      "#"+pluginPaneId+" .wb-p-setting-row>*{min-width:0;}",
      "@container (max-width:330px){.wb-p-header{padding:10px 10px 7px}.wb-p-heading{font-size:17px}.wb-p-tabs{margin:0 10px 5px}.wb-p-tab{padding:8px 7px;font-size:11px;gap:4px}.wb-p-note{margin:0 10px 5px}.wb-p-panel-body{padding:4px 10px 12px}.wb-p-setting-row{flex-wrap:wrap;gap:7px}.wb-p-compact-input{width:100%!important;max-width:100%;}.wb-p-setting-row .wb-p-switch{margin-left:auto!important}.wb-p-setting-actions{gap:5px}.wb-p-control-row{flex-wrap:wrap;min-width:0}.wb-p-control-row>span{overflow-wrap:anywhere;max-width:100%}.wb-p-control-stack{width:100%;justify-content:flex-start!important}.wb-p-header button{font-size:11px;padding:7px 8px!important}}",

      "#"+pluginPaneId+" *{box-sizing:border-box;}",
      ".wb-p-section-label{margin:0 0 7px;font-weight:650!important;font-size:12px!important;color:var(--wb-pane-muted)!important;opacity:1!important;}",
      ".wb-p-setting-card{border-radius:12px!important;border:1px solid var(--wb-pane-border)!important;background:var(--wb-pane-card)!important;box-shadow:none!important;overflow:hidden;}",
      ".wb-p-setting-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;min-height:40px;font-size:13px;font-weight:550;}",
      ".wb-p-setting-row+.wb-p-setting-row{border-top:1px solid var(--wb-pane-border);}",
      ".wb-p-setting-caption{display:block;font-size:12px;color:var(--wb-pane-muted);font-weight:400;margin-top:2px;}",
      ".wb-p-compact-input{min-width:0;width:min(245px,48%);border:1px solid var(--wb-pane-border);background:var(--wb-pane-input);color:inherit;border-radius:8px;padding:7px 9px;font:400 12px/1.4 system-ui;}",
      ".wb-p-switch{appearance:none;-webkit-appearance:none;width:var(--wb-p-switch-width,34px);height:var(--wb-p-switch-height,20px);min-width:var(--wb-p-switch-width,34px);position:relative;border:0!important;border-radius:999px;background:var(--wb-p-switch-off,var(--wb-pane-switch-off));cursor:pointer;margin:0;box-shadow:none;}",
      ".wb-p-switch:checked{background:var(--wb-p-switch-on,var(--wb-pane-accent));}",
      ".wb-p-switch::after{content:'';position:absolute;top:calc((var(--wb-p-switch-height,20px) - var(--wb-p-switch-thumb,16px))/2);left:2px;width:var(--wb-p-switch-thumb,16px);height:var(--wb-p-switch-thumb,16px);border-radius:50%;background:var(--wb-p-switch-thumb-bg,white);transition:transform .16s;}",
      ".wb-p-switch:checked::after{transform:translateX(calc(var(--wb-p-switch-width,34px) - var(--wb-p-switch-thumb,16px) - 4px));}",
      ".wb-p-switch:focus-visible,.wb-p-wallpaper-pick:focus-visible{outline:2px solid var(--wb-pane-accent);outline-offset:-2px;}",
      ".wb-p-wallpaper-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,100px),1fr));gap:7px;padding:9px 12px;}",
      ".wb-p-wallpaper-cell{position:relative;min-width:0;border:1px solid transparent;border-radius:9px;overflow:hidden;isolation:isolate;}",
      ".wb-p-wallpaper-pick{display:block;width:100%;aspect-ratio:4/3;position:relative;padding:0;border:0;background:linear-gradient(135deg,#768c97,#46515f);color:white;text-align:left;cursor:pointer;overflow:hidden;}",
      ".wb-p-wallpaper-pick>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;}",
      ".wb-p-wallpaper-overlay{position:absolute;inset:auto 0 0;padding:20px 6px 6px;background:linear-gradient(transparent,rgba(0,0,0,.85));pointer-events:none;}",
      ".wb-p-wallpaper-title{font:500 11px/1.35 system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;}",
      ".wb-p-wallpaper-meta{font:400 10px/1.3 system-ui;opacity:.88;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".wb-p-wallpaper-status{position:absolute;top:5px;left:5px;background:rgba(0,0,0,.62);padding:2px 5px;border-radius:5px;color:white;font:600 10px/1.2 system-ui;pointer-events:none;}",
      ".wb-p-wallpaper-cell[data-selected='1']{outline:2px solid var(--wb-pane-accent);outline-offset:-2px;}",
      ".wb-p-wallpaper-cell[data-selected='1'] .wb-p-wallpaper-status{background:var(--wb-pane-accent);}",
      ".wb-p-wallpaper-pin{position:absolute!important;top:4px;right:4px;background:rgba(0,0,0,.65)!important;color:white!important;border:0!important;font-size:10px!important;padding:4px 6px!important;border-radius:5px!important;}",
      ".wb-p-setting-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;}",
      ".wb-p-slider{width:100%;min-width:0;}",
      ".wb-p-slider{-webkit-appearance:none;appearance:none;height:18px;margin:0;background:transparent;cursor:pointer;user-select:none;}",
      ".wb-p-slider::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:var(--wb-pane-track,rgba(0,0,0,.12));}",
      ".wb-p-slider::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-6px;border-radius:50%;background:var(--wb-pane-card,#fff);border:2px solid var(--wb-pane-accent,#24c9d7);box-shadow:none;transition:transform .12s cubic-bezier(.16,1,.3,1);}",
      ".wb-p-slider:hover::-webkit-slider-thumb{transform:scale(1.12);}",
      ".wb-p-slider:active::-webkit-slider-thumb{transform:scale(1.2);}",
      ".wb-p-slider:focus-visible{outline:2px solid var(--wb-pane-accent,#24c9d7);outline-offset:2px;border-radius:4px;}",
      ".wb-p-value{flex:none;min-width:48px;padding:2px 8px;border-radius:999px;font:500 12px/1.4 ui-monospace,monospace;text-align:center;opacity:.9;background:var(--wb-pane-active,rgba(0,0,0,.06));}",
      ".wb-p-row{display:flex;align-items:center;gap:10px;min-height:32px;}",
      "@media (prefers-reduced-motion: reduce){.wb-p-slider::-webkit-slider-thumb{transition:none;}}",
    ].join("");
    document.head.appendChild(styleEl);
  };

  const buildSettingsPane = () => {
    ensurePaneStyle();
    const pane = document.createElement("div");
    pane.id = pluginPaneId;
    pane.dataset.wbPluginPane = "1";
    // Plugin controls own all events; prevent bubble delegation into host settings.
    for(const type of ["click","change","input","submit","pointerdown","mousedown"])pane.addEventListener(type,event=>event.stopPropagation());
    pane.style.cssText = "display:none;flex-direction:column;height:100%;overflow:hidden;font:400 13px/1.45 system-ui;color:var(--wb-pane-text,#1a1a1a);";

    // 头部：和原生 settings-modal__header 对齐
    const headerBar=document.createElement("div");headerBar.className="wb-p-header";
    const header = document.createElement("h2");header.className="wb-p-heading";
    header.textContent = data.pluginName;

    header.dataset.wbSettingsHeader="1";

    headerBar.append(header);pane.append(headerBar);

    const body = document.createElement("div");
    body.className="wb-p-panel-body";

    // ---- 分组 1：皮肤列表 ----
    // 行的主题 id 存在 data-wb-theme-id 上，null（原生界面）编码成 "native"：
    // dataset 会把 null 序列化成字符串 "null"，不能直接存原值。
    const encodeRowId = (id) => (id === null ? "native" : String(id));
    const decodeRowId = (raw) => (raw === "native" ? null : raw);
    const listGroup = document.createElement("div");
    listGroup.style.cssText = "margin-bottom:18px;";
    const listLabel = document.createElement("p");
    listLabel.textContent = "皮肤";
    listLabel.style.cssText = "margin:0 0 8px;font:500 13px/1.4 system-ui;opacity:.6;";
    // 皮肤列表：三列网格（2026-09-20 由单列改为网格）。
    // 原先每行占满整宽、右侧大片留白，主题一多列表就拉得很长；改成 3 列后
    // 9 个主题正好 3×3，列表高度约减半，横向空间也用满了。
    // ⚠️ 用「gap + 每格独立边框」而不是「1px gap 借容器底色当分隔线」：
    //    深色下 --wb-pane-card 是 rgba(255,255,255,.06) 半透明，
    //    容器底色会透上来，hairline 分隔线那套会直接失效。
    const listCard = document.createElement("div");
    listCard.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr));gap:6px;padding:6px;border-radius:12px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.08));background:var(--wb-pane-card,#fff);";
    if(data.fixedThemePolicy)listCard.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,160px));gap:12px;max-width:340px;";
    listLabel.className="wb-p-section-label";listGroup.append(listLabel, listCard);

    // 原生界面行 + 全部内置主题 + 全部自定义主题
    const paneRows = new Map();
    const renderList = () => {
      listCard.textContent = "";
      paneRows.clear();
      const mk = (label, dotColor, onPick, options) => {
        if(data.fixedThemePolicy){
          const item=document.createElement("button");item.type="button";item.className="wb-p-theme-card";
          item.style.cssText="position:relative;box-sizing:border-box;width:100%;aspect-ratio:4 / 3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px;border-radius:12px;border:1px solid var(--wb-pane-border);background:var(--wb-pane-card);color:var(--wb-pane-text);cursor:pointer;font:600 13px/1.4 system-ui;min-width:0;";
          const logo=makePaletteIcon(40,options?.id===null?data.nativeThemeSvg:data.codexThemeSvg);logo.style.color="var(--wb-pane-muted)";logo.style.maxWidth="55%";
          const caption=document.createElement("span");caption.textContent=label;caption.style.cssText="white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;";
          item.__text=caption;item.append(logo,caption);item.addEventListener("click",onPick);
          item.addEventListener("mouseenter",()=>{if(item.getAttribute("aria-pressed")!=="true")item.style.background="var(--wb-pane-hover)";});
          item.addEventListener("mouseleave",syncPaneSelection);
          listCard.appendChild(item);paneRows.set(options?.id??null,item);markRow(item,options?.id??null);
          item.__check.style.cssText+=";position:absolute;right:8px;top:6px;";
          return item;
        }
        const item = paneRow(label, dotColor, onPick, {
          ...options,
          container: listCard,
          hoverBg: "var(--wb-pane-hover,rgba(0,0,0,.04))",
          // 离开时重算整列选中态：网格里每格是独立卡片，不能靠 paint() 擦掉悬停底
          onLeave: () => syncPaneSelection(),
        });
        // 网格单元格：自带圆角与边框（不再是"整块卡片 + 行间分隔线"）
        item.setAttribute("role","button");item.tabIndex=0;item.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();item.click();}});
        item.style.padding = "10px 10px";
        item.style.borderRadius = "8px";
        item.style.border = "1px solid var(--wb-pane-border,rgba(0,0,0,.06))";
        // 名字在窄格子里要能吃满剩余宽度，否则截断得太早
        item.__text.style.maxWidth = "none";
        paneRows.set(options?.id ?? null, item);
        markRow(item, options?.id ?? null);
        return item;
      };
      mk(data.fixedThemePolicy?NATIVE_LABEL:displayName(null, NATIVE_LABEL), "rgba(0,0,0,.24)", () => { if(manualThemeOverride())clearTheme(); syncPaneSelection(); }, { id: null, renamable: true, defaultLabel: NATIVE_LABEL, menuHint: "\uff08\u53f3\u952e\u91cd\u547d\u540d\uff09" });
      for (const theme of data.themes) {
        mk(data.fixedThemePolicy?theme.name:displayName(theme.id, theme.name), theme.accent, () => { if(manualThemeOverride())setTheme(theme.id); syncPaneSelection(); }, { id: theme.id, renamable: true, defaultLabel: theme.name });
      }
      for (const theme of data.fixedThemePolicy?[]:customThemes) {
        mk(data.fixedThemePolicy?theme.name:displayName(theme.id, theme.name), theme.colors.accent, () => { if(manualThemeOverride())applyCustomTheme(theme); syncPaneSelection(); }, { id: theme.id, renamable: true, defaultLabel: theme.name, menuHint: "\uff08\u53f3\u952e\uff1a\u91cd\u547d\u540d / \u5220\u9664\uff09" });
      }
      syncPaneSelection();
    };

    // 当前选中：底色 + 打勾
    let selectionMark = null;
    const markRow = (item, id) => {
      item.dataset.wbThemeId = encodeRowId(id);
      const check = document.createElement("span");
      check.textContent = "\u2713";
      check.style.cssText = "flex:none;width:16px;text-align:center;opacity:0;color:var(--wb-pane-accent,#24c9d7);font-weight:700;";
      item.appendChild(check);
      item.__check = check;
    };
    const syncPaneSelection = () => {
      const active = currentThemeId();
      for (const [id, item] of paneRows) {
        const on = id === active;item.setAttribute("aria-pressed",String(on));
        if (item.__check) item.__check.style.opacity = on ? "1" : "0";
        item.style.background = on ? "var(--wb-pane-active,rgba(36,201,215,.12))" : data.fixedThemePolicy?"var(--wb-pane-card)":"transparent";
        // 网格里每格是独立卡片，选中态再给一道强调色描边，比只靠一个 ✓ 更醒目
        item.style.borderColor = on
          ? "var(--wb-pane-accent,rgba(36,201,215,.6))"
          : "var(--wb-pane-border,rgba(0,0,0,.06))";
      }
      // 悬浮菜单的选中态也同步一下
      paint(active);
    };

    // ---- 分组 2：添加皮肤 ----
    const addGroup = document.createElement("div");
    addGroup.style.cssText = "margin-bottom:18px;";
    const addLabel = document.createElement("p");
    addLabel.textContent = "添加";
    addLabel.style.cssText = "margin:0 0 8px;font:500 13px/1.4 system-ui;opacity:.6;";
    const addCard = document.createElement("div");
    addCard.style.cssText = "border-radius:12px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.08));overflow:hidden;background:var(--wb-pane-card,#fff);";
    const addRow = document.createElement("div");
    addRow.setAttribute("role", "button");
    addRow.tabIndex = 0;
    addRow.style.cssText = "display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;";
    const addPlus = document.createElement("span");
    addPlus.textContent = "\uff0b";
    addPlus.style.cssText = "flex:none;width:22px;height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;background:var(--wb-pane-active,rgba(36,201,215,.12));color:var(--wb-pane-accent,#0e8fa0);font-weight:700;";
    const addText = document.createElement("span");
    addText.textContent = "上传图片作为新皮肤";
    addText.style.cssText = "flex:1;min-width:0;";
    const addHint = document.createElement("span");
    addHint.textContent = "PNG / JPG / WebP";
    addHint.style.cssText = "flex:none;font-size:12px;opacity:.5;";
    addRow.append(addPlus, addText, addHint);
    addRow.addEventListener("mouseenter", () => { addRow.style.background = "var(--wb-pane-hover,rgba(0,0,0,.04))"; });
    addRow.addEventListener("mouseleave", () => { addRow.style.background = "transparent"; });
    addRow.addEventListener("click", () => picker.click());
    addRow.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();picker.click();}});
    addCard.appendChild(addRow);
    addLabel.className="wb-p-section-label";addCard.className="wb-p-setting-card";addGroup.append(addLabel, addCard);

    // ---- 分组 3：悬浮图标开关 ----
    const toggleGroup = document.createElement("div");
    const toggleLabel = document.createElement("p");
    toggleLabel.textContent = "悬浮图标";
    toggleLabel.style.cssText = "margin:0 0 8px;font:500 13px/1.4 system-ui;opacity:.6;";
    const toggleCard = document.createElement("div");
    toggleCard.style.cssText = "border-radius:12px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.08));background:var(--wb-pane-card,#fff);";
    const toggleRow = document.createElement("div");
    toggleRow.style.cssText = "display:flex;align-items:center;gap:12px;padding:12px 14px;";
    const toggleCopy = document.createElement("div");
    toggleCopy.style.cssText = "flex:1;min-width:0;";
    const toggleTitle = document.createElement("div");
    toggleTitle.textContent = "仅在主窗口显示悬浮小图标";
    const toggleDesc = document.createElement("div");
    toggleDesc.textContent = "关闭后隐藏页面上的悬浮按钮，仍可从本页切换皮肤。";
    toggleDesc.style.cssText = "font-size:12px;opacity:.55;margin-top:2px;";

    toggleCopy.append(toggleTitle, toggleDesc);

    // 开关：仿原生 wb-switch 的两态按钮
    const switchEl = document.createElement("button");
    switchEl.type = "button";
    switchEl.setAttribute("role", "switch");
    switchEl.dataset.wbIconToggle = "1";
    switchEl.style.cssText = "flex:none;position:relative;width:var(--wb-p-switch-width,34px);height:var(--wb-p-switch-height,20px);border-radius:999px;border:none;padding:0;cursor:pointer;transition:background .18s;";
    const knob = document.createElement("span");
    knob.style.cssText = "position:absolute;top:calc((var(--wb-p-switch-height,20px) - var(--wb-p-switch-thumb,16px))/2);left:2px;width:var(--wb-p-switch-thumb,16px);height:var(--wb-p-switch-thumb,16px);border-radius:50%;background:var(--wb-p-switch-thumb-bg,#fff);box-shadow:none;transition:transform .18s;";

    switchEl.appendChild(knob);
    const syncSwitch = () => {
      switchEl.setAttribute("aria-checked", iconHidden ? "false" : "true");
      switchEl.style.background = iconHidden ? "var(--wb-p-switch-off,var(--wb-pane-switch-off))" : "var(--wb-p-switch-on,var(--wb-pane-accent))";
      knob.style.transform = iconHidden ? "translateX(0)" : "translateX(calc(var(--wb-p-switch-width,34px) - var(--wb-p-switch-thumb,16px) - 4px))";
      toggleDesc.textContent = iconHidden
        ? "\u5f53\u524d\u5df2\u9690\u85cf\uff0c\u4ecd\u53ef\u4ece\u672c\u9875\u5207\u6362\u76ae\u80a4\u3002"
        : "\u5173\u95ed\u540e\u9690\u85cf\u9875\u9762\u4e0a\u7684\u60ac\u6d6e\u6309\u94ae\uff0c\u4ecd\u53ef\u4ece\u672c\u9875\u5207\u6362\u76ae\u80a4\u3002";
    };
    switchEl.addEventListener("click", () => {
      iconHidden = !iconHidden;
      writeIconHidden(iconHidden);
      applyIconVisibility();
      syncSwitch();
    });
    toggleRow.append(toggleCopy, switchEl);
    toggleCard.className="wb-p-setting-card";
    toggleRow.className="wb-p-setting-row";
    toggleCard.appendChild(toggleRow);
    toggleGroup.append(toggleLabel, toggleCard);
    // 开关状态可能被别处改（例如测试重置），每次打开面板都重读一次
    pane.__syncSwitch = syncSwitch;

    // ---- 文字与具名入口精简 ----
    const personalGroup = document.createElement("section");
    personalGroup.style.cssText = "margin:0 0 14px;";
    const mkSectionTitle = label => {
      const el=document.createElement("p");
      el.textContent=label;el.className="wb-p-section-label";el.style.marginTop="12px";
      return el;
    };
    const autoThemeGroup=document.createElement("section");
    const autoThemeCard=document.createElement("div");autoThemeCard.className="wb-p-setting-card";
    const autoThemeFields={};
    const autoThemeRow=(label,key,type,options=[])=>{
      const row=document.createElement("label");row.className="wb-p-setting-row";
      const name=document.createElement("span");name.textContent=label;
      const field=document.createElement(type==="select"?"select":"input");field.className="wb-p-compact-input";field.dataset.wbAutoTheme=key;
      if(type==="select")for(const [value,text] of options)field.append(new Option(text,value));else field.type=type;
      autoThemeFields[key]=field;row.append(name,field);autoThemeCard.append(row);return row;
    };
    autoThemeRow("自动换肤","mode","select",[["off","关闭 · 手动选择"],["system","跟随系统深 / 浅色"],["time","按本地时间"]]);
    autoThemeRow("日间 / 浅色皮肤","light","select");
    autoThemeRow("夜间 / 深色皮肤","dark","select");
    const dayRow=autoThemeRow("日间开始","dayStart","time"),nightRow=autoThemeRow("夜间开始","nightStart","time");
    const autoThemeActions=document.createElement("div");autoThemeActions.className="wb-p-setting-actions";
    const autoThemeSave=mkWeBtn("保存自动换肤",true);autoThemeSave.dataset.wbAutoThemeSave="1";
    const autoThemeStatus=document.createElement("span");autoThemeStatus.className="wb-p-setting-caption";autoThemeStatus.dataset.wbAutoThemeStatus="1";autoThemeStatus.setAttribute("role","status");
    const autoOptions=()=>{
      const entries=[[NATIVE_MARK,"原生界面"],...data.themes.map(item=>[item.id,displayName(item.id,item.name)]),...customThemes.map(item=>[item.id,displayName(item.id,item.name)]),...weItems.map(item=>[weThemeId(item),"壁纸 · "+(item.title||item.name||item.id)])];
      for(const field of [autoThemeFields.light,autoThemeFields.dark]){
        const key=field.dataset.wbAutoTheme,value=autoTheme[key];
        const next=[...entries];if(!next.some(([id])=>id===value))next.push([value,"已不存在 · "+value]);
        const signature=JSON.stringify(next);
        if(field.dataset.options!==signature){field.replaceChildren(...next.map(([id,label])=>new Option(label,id)));field.dataset.options=signature;}
      }
    };
    let autoDraftDirty=false,autoLastSynced="";
    const showAutoRows=()=>{const time=autoThemeFields.mode.value==="time";dayRow.hidden=!time;nightRow.hidden=!time;dayRow.style.display=time?"":"none";nightRow.style.display=time?"":"none";};
    const syncAutoTheme=()=>{
      const signature=JSON.stringify(autoTheme);
      if(!autoDraftDirty||signature!==autoLastSynced){autoOptions();for(const [key,field] of Object.entries(autoThemeFields))field.value=autoTheme[key];autoDraftDirty=false;autoLastSynced=signature;}
      showAutoRows();
      const slot=automaticSlot(autoTheme),missing=slot&&!autoThemeTarget(autoTheme[slot]);
      const note=autoRestorePaused()?"一键还原期间已暂停自动换肤。":autoTheme.mode==="off"?(autoThemeNote||"手动选择任意皮肤会关闭自动换肤。"):missing?"所选皮肤/壁纸已不存在，保留当前外观。":autoThemeNote||(slot==="light"?"当前：日间 / 浅色规则":"当前：夜间 / 深色规则");
      if(autoThemeStatus.textContent!==note)autoThemeStatus.textContent=note;
    };
    pane.__syncAutoTheme=syncAutoTheme;
    for(const field of Object.values(autoThemeFields))field.onchange=()=>{autoDraftDirty=true;showAutoRows();};
    autoThemeSave.onclick=()=>{
      const value=Object.fromEntries(Object.entries(autoThemeFields).map(([key,field])=>[key,field.value]));
      if(!saveAutomaticTheme(value)){autoThemeStatus.textContent="保存失败：请选有效主题，两个时间不得相同，或先恢复个性化。";return;}
      autoDraftDirty=false;syncAutoTheme();
    };
    autoThemeActions.append(autoThemeSave,autoThemeStatus);autoThemeCard.append(autoThemeActions);
    autoThemeGroup.append(mkSectionTitle("自动换肤"),autoThemeCard);syncAutoTheme();
    const copyCard=document.createElement("div");
    copyCard.className="wb-p-setting-card";
    const copyFields={};
    for(const [key,label] of [["brand","左上角应用名称"],["title","主页欢迎标题"]]){
      const line=document.createElement("label");
      line.className="wb-p-setting-row";
      const labelWrap=document.createElement("span");labelWrap.textContent=label;
      const note=document.createElement("span");note.className="wb-p-setting-caption";note.textContent=key==="brand"?"显示在侧边栏顶部":"显示在新建任务的首页";labelWrap.append(note);line.append(labelWrap);
      const input=document.createElement("input");
      input.type="text";input.maxLength=160;input.dataset.wbCopy=key;
      input.className="wb-p-compact-input";
      line.append(input);copyCard.append(line);copyFields[key]=input;
    }
    const logoRow=document.createElement("label");logoRow.className="wb-p-setting-row";logoRow.setAttribute("data-wb-workbuddy-logo-row","1");
    const logoLabel=document.createElement("span");logoLabel.textContent="显示 WorkBuddy 图文 Logo";
    const logoCaption=document.createElement("span");logoCaption.className="wb-p-setting-caption";logoCaption.textContent="开启后在左上角使用官方图文标，关闭后恢复自定义名称。";logoLabel.append(logoCaption);
    const logoToggle=document.createElement("input");logoToggle.type="checkbox";logoToggle.className="wb-p-switch";logoToggle.setAttribute("role","switch");logoToggle.setAttribute("data-wb-workbuddy-logo","1");
    const logoStatus=document.createElement("span");logoStatus.className="wb-p-setting-caption";logoStatus.setAttribute("data-wb-workbuddy-logo-status","1");logoStatus.setAttribute("role","status");
    logoToggle.onchange=()=>{if(!setWorkBuddyLogoEnabled(logoToggle.checked)){logoToggle.checked=workBuddyLogoEnabled;logoStatus.textContent=autoRestorePaused()?"暂停个性化时不可修改。":"本地保存失败。";}else logoStatus.textContent=logoToggle.checked?"图文 Logo 已开启。":"已恢复自定义名称。";};
    logoRow.append(logoLabel,logoToggle);copyCard.append(logoRow,logoStatus);
    const copyActions=document.createElement("div");
    copyActions.className="wb-p-setting-actions";
    const copySave=mkWeBtn("保存文字",true),copyReset=mkWeBtn("恢复默认文字",false);
    copySave.dataset.wbCopySave="1";copyReset.dataset.wbCopyReset="1";
    const copyStatus=document.createElement("span");copyStatus.className="wb-p-setting-caption";copyStatus.setAttribute("role","status");
    copySave.onclick=()=>{
      if(!copyFields.brand.value.trim()||!copyFields.title.value.trim()){copyStatus.textContent="名称与标题不能为空。";return;}
      copyStatus.textContent=updateCopy({brand:copyFields.brand.value,title:copyFields.title.value})?"已保存。":"本地存储写入失败。";
      syncPersonalization();
    };
    copyReset.onclick=()=>{copyStatus.textContent=updateCopy(DEFAULT_COPY)?"已恢复默认文字。":"本地存储写入失败。";syncPersonalization();};
    copyActions.append(copySave,copyReset,copyStatus);copyCard.append(copyActions);
    const welcomeCard=document.createElement("div");welcomeCard.className="wb-p-setting-card";
    const welcomeModeRow=document.createElement("label");welcomeModeRow.className="wb-p-setting-row";
    const welcomeModeLabel=document.createElement("span");welcomeModeLabel.textContent="欢迎语模式";
    const welcomeMode=document.createElement("select");welcomeMode.className="wb-p-compact-input";welcomeMode.dataset.wbWelcomeMode="1";welcomeMode.append(new Option("默认欢迎语","default"),new Option("分时欢迎语","time"));welcomeModeRow.append(welcomeModeLabel,welcomeMode);welcomeCard.append(welcomeModeRow);
    const welcomeFields={},welcomeRows=[];
    for(const [key,label,range] of [["morning","早晨","05:00 – 11:00"],["noon","中午","11:00 – 17:00"],["evening","晚上","17:00 – 23:00"],["night","深夜","23:00 – 05:00"]]){
      const row=document.createElement("label");row.className="wb-p-setting-row";
      const name=document.createElement("span");name.textContent=label;
      const caption=document.createElement("span");caption.className="wb-p-setting-caption";caption.textContent=range;name.append(caption);
      const input=document.createElement("input");input.type="text";input.maxLength=160;input.placeholder="留空使用默认欢迎语";input.className="wb-p-compact-input";input.dataset.wbWelcome=key;
      row.append(name,input);welcomeCard.append(row);welcomeFields[key]=input;welcomeRows.push(row);
    }
    const welcomeActions=document.createElement("div");welcomeActions.className="wb-p-setting-actions";
    const welcomeSave=mkWeBtn("保存欢迎语",true),welcomeReset=mkWeBtn("恢复默认模式",false);welcomeSave.dataset.wbWelcomeSave="1";welcomeReset.dataset.wbWelcomeReset="1";
    const welcomeStatus=document.createElement("span");welcomeStatus.className="wb-p-setting-caption";welcomeStatus.dataset.wbWelcomeStatus="1";welcomeStatus.setAttribute("role","status");
    welcomeActions.append(welcomeSave,welcomeReset,welcomeStatus);welcomeCard.append(welcomeActions);
    let welcomeSynced="",welcomeDirty=false;
    const toggleWelcomeRows=()=>{for(const row of welcomeRows){row.hidden=welcomeMode.value!=="time";row.style.display=row.hidden?"none":"";}};
    const syncWelcomeUi=()=>{
      const sig=JSON.stringify(welcomeSchedule);
      if(!welcomeDirty||sig!==welcomeSynced){welcomeMode.value=welcomeSchedule.mode;for(const [key,input] of Object.entries(welcomeFields))input.value=welcomeSchedule[key];welcomeDirty=false;welcomeSynced=sig;}
      toggleWelcomeRows();
    };
    welcomeMode.onchange=()=>{welcomeDirty=true;toggleWelcomeRows();};
    for(const input of Object.values(welcomeFields))input.oninput=()=>{welcomeDirty=true;};
    welcomeSave.onclick=()=>{const value={mode:welcomeMode.value,...Object.fromEntries(Object.entries(welcomeFields).map(([key,input])=>[key,input.value]))};welcomeStatus.textContent=saveWelcome(value)?"已保存。":"保存失败，请先恢复个性化。";welcomeDirty=false;syncWelcomeUi();};
    welcomeReset.onclick=()=>{welcomeStatus.textContent=saveWelcome({...welcomeSchedule,mode:"default"})?"已恢复默认欢迎语模式。":"保存失败。";welcomeDirty=false;syncWelcomeUi();};
    syncWelcomeUi();
    const buddyCard=document.createElement("div");
    buddyCard.className="wb-p-setting-card";
    const buddyRow=document.createElement("div");buddyRow.className="wb-p-setting-row";
    const buddyLabel=document.createElement("span");buddyLabel.textContent="输入框 Buddy 形象";
    const buddyCaption=document.createElement("span");buddyCaption.className="wb-p-setting-caption";buddyCaption.textContent="本地图片，等比缩放不裁切，透明背景保留。仅替换已识别的输入框 Buddy。";
    buddyLabel.append(buddyCaption);
    const buddyPreview=document.createElement("img");buddyPreview.dataset.wbBuddyPreview="1";buddyPreview.alt="当前 Buddy 图片";buddyPreview.style.cssText="width:76px;height:56px;object-fit:contain;flex:none;border-radius:6px;";
    buddyRow.append(buddyLabel,buddyPreview);
    const buddyActions=document.createElement("div");buddyActions.className="wb-p-setting-actions";buddyActions.style.flexWrap="wrap";
    const buddyInput=document.createElement("input");buddyInput.type="file";buddyInput.accept="image/png,image/jpeg,image/webp";buddyInput.hidden=true;buddyInput.dataset.wbBuddyFile="1";
    const buddyChoose=mkWeBtn("导入图片",true),buddyReset=mkWeBtn("恢复默认 Buddy",false);
    buddyChoose.dataset.wbBuddyChoose="1";buddyReset.dataset.wbBuddyReset="1";
    const buddyStatus=document.createElement("span");buddyStatus.dataset.wbBuddyStatus="1";buddyStatus.className="wb-p-setting-caption";buddyStatus.setAttribute("role","status");
    const buddyResult=document.createElement("span");buddyResult.dataset.wbBuddyResult="1";buddyResult.className="wb-p-setting-caption";buddyResult.setAttribute("role","status");
    let fileTicket=0,importingBuddy=false;
    const syncBuddy=()=>{
      const value=buddyImage;
      buddyPreview.hidden=!value;
      if(value&&buddyPreview.getAttribute("src")!==value)buddyPreview.src=value;
      if(!value)buddyPreview.removeAttribute("src");
      buddyChoose.disabled=importingBuddy||isRestorePaused();buddyReset.disabled=!buddyImage&&!importingBuddy;
      const report=readBuddyReport();
      const message=isRestorePaused()?"个性化已暂停。":!value?"使用原生 Buddy。":report?.state==="applied"?"已应用到主页 Buddy。":report?.state==="ambiguous"?"图片已保存；主页有多个可能目标，保留原生 Buddy。":report?.state==="layout"?"图片已保存；替换可能改变原布局，保留原生 Buddy。":report?.state==="unmatched"?"图片已保存；未找到安全匹配，保留原生 Buddy。":"图片已保存，回到主页后自动应用。";
      if(buddyResult.textContent!==message)buddyResult.textContent=message;
    };
    pane.__syncBuddy=syncBuddy;
    buddyChoose.onclick=()=>buddyInput.click();
    buddyInput.onchange=async()=>{
      const file=buddyInput.files?.[0];buddyInput.value="";
      if(!file)return;
      const ticket=++fileTicket,globalTicket=++buddyImportTicket,epoch=buddyEpoch;
      importingBuddy=true;syncBuddy();buddyStatus.textContent="正在处理图片…";
      try{
        const decoded=await decodeBuddyFile(file);
        if(stopped||ticket!==fileTicket||globalTicket!==buddyImportTicket||epoch!==buddyEpoch)return;
        if(!saveBuddyImage(decoded.value)){buddyStatus.textContent="无法保存图片，原设置保持不变。";return;}
        buddyStatus.textContent=decoded.width+" × "+decoded.height+" 像素 · 已保存";
      }catch(error){if(ticket===fileTicket&&!stopped)buddyStatus.textContent=error.message;}
      finally{if(ticket===fileTicket&&!stopped){importingBuddy=false;syncBuddy();}}
    };
    buddyReset.onclick=()=>{
      fileTicket++;buddyImportTicket++;importingBuddy=false;
      buddyStatus.textContent=clearBuddyImage()?"已恢复默认 Buddy。":"本地存储写入失败。";syncBuddy();
    };
    const buddyHint=document.createElement("p");buddyHint.className="wb-p-setting-caption";
    buddyHint.style.cssText="padding:0 12px 9px;margin:0;";buddyHint.textContent="支持 PNG、JPEG、WebP（≤8 MB）。导入后立即保存并自动替换主页输入框右上角 Buddy，无需定位或确认。无法识别时可在主页面开发控制台运行 window.__anonbuddySkin.settings.buddyDiagnostic() 查看脱敏兼容诊断。";
    buddyActions.append(buddyChoose,buddyReset,buddyStatus,buddyResult,buddyInput);
    buddyCard.append(buddyRow,buddyActions,buddyHint);syncBuddy();
    const navCard=document.createElement("div");
    navCard.className="wb-p-setting-card";
    const navHint=document.createElement("p");navHint.textContent="独立控制各入口是否显示；未识别的版本不强制隐藏，设置及会话不受影响。";navHint.style.cssText="font-size:12px;color:var(--wb-pane-muted);margin:0;padding:9px 12px;";
    navCard.append(navHint);
    const navChecks=new Map();
    for(const spec of NAV_SPECS){
      const line=document.createElement("label");
      line.className="wb-p-setting-row";
      const name=document.createElement("span");name.textContent="隐藏"+spec.label;
      const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.className="wb-p-switch";checkbox.setAttribute("role","switch");checkbox.dataset.wbNavHidden=spec.id;
      checkbox.onchange=()=>{saveNavigationVisibility(checkbox.checked?[...hiddenNav,spec.id]:hiddenNav.filter(id=>id!==spec.id));syncPersonalization();};
      line.append(name,checkbox);navCard.append(line);navChecks.set(spec.id,checkbox);
    }
    const navReset=mkWeBtn("显示全部入口",false);navReset.dataset.wbNavReset="1";
    navReset.onclick=()=>{saveNavigationVisibility([]);syncPersonalization();};const navActions=document.createElement("div");navActions.className="wb-p-setting-actions";navActions.append(navReset);navCard.append(navActions);
    const syncPersonalization=()=>{
      if(document.activeElement!==copyFields.brand)copyFields.brand.value=BRAND_TEXT;
      if(document.activeElement!==copyFields.title)copyFields.title.value=HERO_TITLE_TEXT;
      logoToggle.checked=workBuddyLogoEnabled;logoToggle.setAttribute("aria-checked",String(workBuddyLogoEnabled));logoToggle.disabled=autoRestorePaused();
      if(autoRestorePaused())logoStatus.textContent="暂停个性化期间恢复原生名称。";
      for(const [id,check] of navChecks)check.checked=hiddenNav.includes(id);
      syncWelcomeUi();
    };
    pane.__syncPersonalization=syncPersonalization;
    personalGroup.append(mkSectionTitle("主页文字"),copyCard,mkSectionTitle("分时欢迎语"),welcomeCard,mkSectionTitle("Buddy 形象"),buddyCard);
    const navGroup=document.createElement("section");navGroup.append(mkSectionTitle("导航入口"),navCard);
    syncPersonalization();

    // ---- 自定义元素隐藏（不删除、不影响宿主数据）----
    const hiddenGroup = document.createElement("div");
    hiddenGroup.style.cssText = "margin:12px 0;";
    const hiddenTitle = document.createElement("p");
    hiddenTitle.textContent = "隐藏指定元素";hiddenTitle.className="wb-p-section-label";
    hiddenTitle.style.cssText = "margin:0 0 8px;font:500 13px/1.4 system-ui;opacity:.6;";
    const hiddenHelp = document.createElement("p");
    hiddenHelp.textContent = "输入元素的 CSS 选择器（如 .promo-banner、#welcome-tip、[data-feature=promo]）；规则跨页面保存，设置与关键控件受保护。";
    hiddenHelp.style.cssText = "font-size:12px;opacity:.8;margin:4px 0;";
    const hiddenRow = document.createElement("div");
    hiddenRow.style.cssText = "display:flex;gap:8px;align-items:center;";
    const hiddenInput = document.createElement("input");
    hiddenInput.type = "text"; hiddenInput.placeholder = ".promo-banner"; hiddenInput.maxLength = 160;
    hiddenInput.dataset.wbHiddenInput = "1";
    hiddenInput.setAttribute("aria-label", "要隐藏的元素选择器");
    hiddenInput.style.cssText = "min-width:0;flex:1;padding:8px;border:1px solid var(--wb-pane-border,#aaa);border-radius:8px;background:var(--wb-pane-card,#fff);color:inherit;";
    const addHidden = mkWeBtn("隐藏", true);
    addHidden.dataset.wbHiddenAdd = "1";
    const hiddenStatus = document.createElement("p");
    hiddenStatus.setAttribute("role", "status");
    const hiddenList = document.createElement("div");
    const clearHidden = mkWeBtn("恢复全部", false);
    clearHidden.dataset.wbHiddenClear = "1";
    const renderHidden = () => {
      hiddenList.replaceChildren();
      for (const selector of hiddenElements) {
        const line = document.createElement("div");
        line.style.cssText = "display:flex;gap:8px;align-items:center;padding:5px 0;";
        const label = document.createElement("code");
        label.textContent = selector;
        label.style.cssText = "flex:1;overflow-wrap:anywhere;";
        const restore = mkWeBtn("恢复", false);
        restore.dataset.wbHiddenRestore = "1";
        restore.onclick = () => {
          hiddenStatus.textContent = saveHiddenElements(hiddenElements.filter(x => x !== selector)) ? "已恢复。" : "本地存储写入失败。";
          renderHidden();
        };
        line.append(label, restore);
        hiddenList.appendChild(line);
      }
      clearHidden.disabled = !hiddenElements.length;
    };
    const onHide = () => {
      const result = addHiddenElement(hiddenInput.value);
      hiddenStatus.textContent = result.message;
      if (result.ok) { hiddenInput.value = ""; renderHidden(); }
    };
    addHidden.onclick = onHide;
    hiddenInput.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); onHide(); } });
    clearHidden.onclick = () => {
      hiddenStatus.textContent = saveHiddenElements([]) ? "已恢复全部。" : "本地存储写入失败。";
      renderHidden();
    };
    hiddenRow.append(hiddenInput, addHidden);
    const hiddenCard=document.createElement("div");hiddenCard.className="wb-p-setting-card";hiddenCard.style.padding="10px 12px";
    hiddenCard.append(hiddenHelp,hiddenRow,hiddenStatus,hiddenList,clearHidden);hiddenGroup.append(hiddenTitle,hiddenCard);
    pane.__syncHidden = renderHidden;
    renderHidden();

    // ---- 分组 4：外观调节（壁纸 / 液态玻璃 两组滑块）----
    // 2026-10-04 从"两个滑块"扩成一套外观系统。分组是必要的：六项平铺的话，
    // 用户分不清"壁纸模糊"和"玻璃模糊"分别动的是谁。
    const tuneGroup = document.createElement("div");
    // 标题行：左边分组名，右边「自动调优」。
    // 按钮放标题行而不是卡片里 —— 它是这一整组的总动作，跟逐项滑块不是一个层级。
    const tuneHead = document.createElement("div");
    tuneHead.style.cssText = "display:flex;align-items:center;gap:10px;margin:0 0 8px;";
    const tuneLabel = document.createElement("p");
    tuneLabel.textContent = "外观调节";tuneLabel.className="wb-p-section-label";
    tuneLabel.style.cssText = "margin:0;flex:1;min-width:0;font:500 13px/1.4 system-ui;opacity:.6;";
    const autoBtn = mkWeBtn("自动调优", false);
    autoBtn.dataset.wbAutoTune = "1";
    autoBtn.style.cssText += "flex:none;padding:6px 10px;";
    autoBtn.title = "看当前壁纸一眼，把遮罩 / 通透 / 高光 / 描边调成一组协调的值";
    tuneHead.append(tuneLabel, autoBtn);
    tuneGroup.appendChild(tuneHead);
    const tuneSyncers = [];
    const mkSlider = (spec) => {
      const rowEl = document.createElement("div");
      rowEl.style.cssText = "padding:12px 14px;";

      const head = document.createElement("div");
      head.style.cssText = "display:flex;align-items:center;gap:10px;margin-bottom:8px;";
      const name = document.createElement("span");
      name.textContent = spec.label;

      name.style.cssText = "flex:1;min-width:0;";
      const value = document.createElement("span");
      value.className = "wb-p-value";
      head.append(name, value);

      const input = document.createElement("input");
      input.type = "range";
      input.min = "0";
      input.max = "100";
      input.step = "1";
      input.dataset.wbTunable = spec.key;
      // 样式走 .wb-p-slider（见 ensurePaneStyle）：内联给不了 :hover 与 ::-webkit-slider-thumb，
      // 而"thumb 带 accent 描边 + hover 放大"正是这套控件的观感来源。
      input.className = "wb-p-slider";
      input.setAttribute("aria-label", spec.label);

      const sync = () => {
        input.value = String(tunables[spec.key]);
        value.textContent = String(tunables[spec.key]);
      };
      input.addEventListener("input", () => {
        tunables[spec.key] = clampTunable(spec, input.value);
        // ⚠️ 只跑渲染同步，**不更新数字标签**（见下面的性能说明）。
        applyTunables();
      });
      // 松手才落盘 + 才刷新数字：拖动过程中每次 input 都写 localStorage 是没必要的同步 IO。
      //
      // ⚠️ 数字为什么不在拖动中实时更新（2026-09-20 实测）：
      //    设置弹窗打开时，**任何**文本改动都会让文档布局变脏，而一次布局约 29ms
      //    （弹窗内有 2700+ 元素）→ 拖动只剩 ~33fps，明显卡顿。
      //    实测对照：改 textContent 后强制布局 = 29ms；同一元素只改 transform = 0ms；
      //    把读数挪到弹窗之外也一样是 29ms（代价来自"弹窗开着时整篇布局都很贵"，不是位置问题）。
      //    所以拖动路径刻意做成"零布局"：数字在松手时补上，拖动中的反馈交给
      //    滑块自身的位置 + 背景模糊的实时变化（那两项都是 0ms）。
      input.addEventListener("change", () => { writeTunables(); sync(); });
      // 别让拖动事件冒泡出去（设置弹窗有"点空白处关闭"之类的外部点击逻辑）
      ["click", "pointerdown", "mousedown"].forEach((type) => {
        input.addEventListener(type, (event) => event.stopPropagation());
      });

      rowEl.append(head, input);
      tuneSyncers.push(sync);
      sync();
      return rowEl;
    };
    // 按 spec.group 分组渲染：每组一个小标题 + 一张卡片。
    // 顺序以 TUNABLE_SPEC 里第一次出现该组的次序为准（壁纸在前、液态玻璃在后）。
    const tuneBuckets = [];
    for (const spec of TUNABLE_SPEC) {
      const name = spec.group || "外观";
      let bucket = tuneBuckets.find((entry) => entry.name === name);
      if (!bucket) {
        const caption = document.createElement("p");
        caption.textContent = name;caption.className="wb-p-section-label";
        caption.style.cssText = "margin:0 0 6px;font:500 12px/1.4 system-ui;opacity:.5;";
        const card = document.createElement("div");
        card.className="wb-p-setting-card";card.style.cssText = "border-radius:12px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.08));background:var(--wb-pane-card,#fff);margin-bottom:10px;";

        bucket = { name, card, count: 0 };
        tuneBuckets.push(bucket);
        tuneGroup.append(caption, card);
      }
      const el = mkSlider(spec);
      if (bucket.count > 0) el.style.borderTop = "1px solid var(--wb-pane-border,rgba(0,0,0,.06))";
      bucket.count += 1;
      bucket.card.appendChild(el);
    }
    // 值可能被别处改（测试/重置），每次打开面板都重读一次
    pane.__syncTunables = () => {
      for (const spec of TUNABLE_SPEC) tunables[spec.key] = clampTunable(spec, readTunables()[spec.key]);
      applyTunables();
      tuneSyncers.forEach((fn) => fn());
    };

    // 自动调优：按当前壁纸算一组参数并落盘。
    // 拿不到画面时（跨源污染 / 壁纸还没加载 / 三条来源都空）**必须说出来** ——
    // 点一下什么都没发生，比报一句话更让人困惑。
    autoBtn.addEventListener("click", () => {
      if (autoBtn.disabled) return;
      autoBtn.disabled = true;
      autoBtn.style.opacity = ".6";
      autoBtn.textContent = "分析中…";
      let note = "已按壁纸调好";
      Promise.resolve()
        .then(() => autoTuneFromWallpaper())
        .then((result) => {
          if (!result) {
            note = "读不到壁纸";
          } else {
            // 面板上的滑块要跟着回显新值（自动调优是绕过 UI 直接改 tunables 的）
            pane.__syncTunables();
            note = "已按壁纸调好";
          }
        })
        .catch(() => { note = "调优失败"; })
        .then(() => {
          autoBtn.disabled = false;
          autoBtn.style.opacity = "";
          autoBtn.textContent = note;
          setTimeout(() => { autoBtn.textContent = "自动调优"; }, 1800);
        });
    });

    // Independent wallpaper coverage and restrained composer materials.
    const surfaceGroup=document.createElement("section");surfaceGroup.dataset.wbSurfaceProfile="1";
    const coverageCard=document.createElement("div");coverageCard.className="wb-p-setting-card";
    const materialCard=document.createElement("div");materialCard.className="wb-p-setting-card";
    const coverageFields={};
    const makeSurfaceRow=(label,caption,control)=>{
      const row=document.createElement("label");row.className="wb-p-setting-row";
      const copy=document.createElement("span");copy.style.cssText="flex:1;min-width:0;";copy.textContent=label;
      if(caption){const note=document.createElement("span");note.className="wb-p-setting-caption";note.textContent=caption;copy.append(note);}
      row.append(copy,control);return row;
    };
    for(const [key,label,caption] of [
      ["chat","对话页显示壁纸","关闭后聊天保持纯色背景。"],
      ["side","侧栏显示壁纸","关闭后保留实色侧栏。"],
      ["top","顶栏显示壁纸","关闭后保留实色标题栏。"]
    ]){
      const check=document.createElement("input");check.type="checkbox";check.className="wb-p-switch";check.setAttribute("role","switch");check.dataset.wbSurface=key;
      check.onchange=()=>{setSurfaceProfile({[key]:check.checked});syncSurfaceProfile();};
      coverageFields[key]=check;coverageCard.append(makeSurfaceRow(label,caption,check));
    }
    const makeSurfaceSlider=(key,label,caption,min,max,unit,target)=>{
      const controls=document.createElement("span");controls.style.cssText="display:flex;align-items:center;gap:8px;width:min(165px,46%);";
      const slide=document.createElement("input");slide.type="range";slide.className="wb-p-slider";slide.min=String(min);slide.max=String(max);slide.step="1";slide.dataset.wbSurface=key;slide.style.cssText="flex:1;min-width:0;";
      const value=document.createElement("span");value.style.cssText="font-variant-numeric:tabular-nums;width:44px;text-align:right;color:var(--wb-pane-muted);";
      slide.oninput=()=>value.textContent=slide.value+unit;
      slide.onchange=()=>{setSurfaceProfile({[key]:Number(slide.value)});syncSurfaceProfile();};
      controls.append(slide,value);
      const row=makeSurfaceRow(label,caption,controls);target.append(row);
      return {row,slide,value,unit,key};
    };
    const makeSurfaceColor=(key,label,target,defaultColor="#ffffff",caption="遮罩、毛玻璃共用颜色，透明度另外调整。")=>{
      const controls=document.createElement("span");controls.style.cssText="display:flex;align-items:center;gap:8px;";
      const field=document.createElement("input");field.type="color";field.dataset.wbSurface=key;field.setAttribute("aria-label",label);field.style.cssText="width:38px;height:28px;padding:2px;box-sizing:border-box;border:1px solid var(--wb-pane-border);border-radius:7px;background:var(--wb-pane-card);cursor:pointer;";
      const value=document.createElement("span");value.style.cssText="color:var(--wb-pane-muted);font:12px ui-monospace,monospace;";
      field.oninput=()=>value.textContent=field.value.toUpperCase();
      field.onchange=()=>{setSurfaceProfile(key==="chatColor"?{chatColor:field.value,chatInk:"auto"}:{[key]:field.value});syncSurfaceProfile();};
      const white=mkWeBtn("默认",false);white.title="恢复默认颜色";white.onclick=e=>{e.preventDefault();setSurfaceProfile(key==="chatColor"?{chatColor:defaultColor,chatInk:"light"}:{[key]:defaultColor});syncSurfaceProfile();};
      controls.append(field,value,white);
      const row=makeSurfaceRow(label,caption,controls);target.append(row);
      return {row,field,value,white,key};
    };
    const chromeSlider=makeSurfaceSlider("chromeAlpha","聊天遮罩浓度","仅影响启用壁纸的聊天区。",35,95,"%",coverageCard);
    const chatColorField=makeSurfaceColor("chatColor","聊天遮罩颜色",coverageCard,"#12161d","默认深色遮罩，让消息正文更容易阅读。");
    const chatInkSelect=document.createElement("select");chatInkSelect.className="wb-p-compact-input";chatInkSelect.dataset.wbSurface="chatInk";
    for(const [value,label] of [["auto","自动匹配遮罩"],["light","浅色文字"],["dark","深色文字"]])chatInkSelect.append(new Option(label,value));
    chatInkSelect.onchange=()=>{setSurfaceProfile({chatInk:chatInkSelect.value});syncSurfaceProfile();};
    const chatInkRow=makeSurfaceRow("聊天文字颜色","不会修改输入框与侧栏的文字色。",chatInkSelect);coverageCard.append(chatInkRow);
    const chromeMaterials={};
    for(const [key,label] of [["side","侧栏"],["top","顶栏"]]){
      const card=document.createElement("div");card.className="wb-p-setting-card";
      const select=document.createElement("select");select.className="wb-p-compact-input";select.dataset.wbSurface=key+"Material";
      for(const [v,t] of [["mask","遮罩"],["glass","毛玻璃"],["clear","纯透明"]])select.append(new Option(t,v));
      select.onchange=()=>{setSurfaceProfile({[key+"Material"]:select.value});syncSurfaceProfile();};
      const row=makeSurfaceRow(label+"材质",key==="side"?"项目、分组与选中项跟随侧栏风格。":"仅影响标题栏，其他区域不变。",select);
      card.append(row);
      const color=makeSurfaceColor(key+"Color","遮罩颜色",card);
      const alpha=makeSurfaceSlider(key+"Alpha","遮罩浓度","数值越低，壁纸越清楚。",20,95,"%",card);
      const blur=makeSurfaceSlider(key+"Blur","模糊强度","单层毛玻璃，不重复模糊。",0,30,"px",card);
      const note=document.createElement("div");note.className="wb-p-setting-caption";note.style.cssText="padding:0 12px 10px;";card.append(note);
      chromeMaterials[key]={card,select,row,color,alpha,blur,note};
    }
    const designs=[
      ["solid","实色","清爽稳定"],
      ["mask","遮罩","半透明，无模糊"],
      ["glass","毛玻璃","低调模糊，无高光"],
      ["clear","纯透明","仅细边框"]
    ];
    const grid=document.createElement("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px;";
    const materialButtons=new Map(),materialSwatches=new Map();
    for(const [id,label,caption] of designs){
      const button=document.createElement("button");button.type="button";button.dataset.wbMaterial=id;button.style.cssText="text-align:left;min-width:0;border:1px solid var(--wb-pane-border);border-radius:11px;background:var(--wb-pane-card);color:inherit;padding:8px;cursor:pointer;font:inherit;";
      const backdrop=document.createElement("span");backdrop.style.cssText="height:60px;display:flex;align-items:flex-end;justify-content:center;padding:7px;box-sizing:border-box;border-radius:7px;background:radial-gradient(ellipse at 16% 20%,#f0d6da 0,transparent 55%),linear-gradient(125deg,#72869c,#ccd8d6 65%,#b08ba3);overflow:hidden;";
      const mini=document.createElement("span");mini.style.cssText="display:flex;align-items:center;gap:5px;width:88%;height:30px;padding:5px 7px;box-sizing:border-box;border-radius:8px;border:1px solid rgba(32,36,43,.25);background:"+(id==="solid"?"#fff":id==="mask"?"rgba(255,255,255,.7)":id==="glass"?"rgba(255,255,255,.42)":"transparent")+";"+(id==="glass"?"backdrop-filter:blur(8px);":"")+"color:#20242b;box-shadow:0 1px 4px #0002;";
      const line=document.createElement("span");line.style.cssText="height:4px;width:44%;border-radius:4px;background:currentColor;opacity:.6;";
      const plus=document.createElement("span");plus.textContent="+";plus.style.cssText="margin-left:auto;font-size:13px;line-height:1;";
      mini.append(line,plus);backdrop.append(mini);
      const title=document.createElement("span");title.textContent=label;title.style.cssText="display:block;margin:7px 2px 0;font-weight:600;";
      const hint=document.createElement("span");hint.className="wb-p-setting-caption";hint.textContent=caption;hint.style.cssText="display:block;margin:2px;";
      button.append(backdrop,title,hint);button.onclick=()=>{setSurfaceProfile({inputMaterial:id});syncSurfaceProfile();};
      grid.append(button);materialButtons.set(id,button);materialSwatches.set(id,mini);
    }
    materialCard.append(grid);
    const inputColorField=makeSurfaceColor("inputColor","输入框遮罩颜色",materialCard);
    const opacitySlider=makeSurfaceSlider("inputAlpha","输入框遮罩浓度","越高越接近实色。仅遮罩和毛玻璃使用。",20,95,"%",materialCard);
    const blurSlider=makeSurfaceSlider("blur","毛玻璃模糊","只作用于输入框，不影响壁纸清晰度。",0,30,"px",materialCard);
    const inkSelect=document.createElement("select");inkSelect.className="wb-p-compact-input";inkSelect.dataset.wbSurface="ink";
    for(const [value,label] of [["auto","自动（遮罩或壁纸对比度）"],["light","浅色文字"],["dark","深色文字"]])inkSelect.append(new Option(label,value));
    inkSelect.onchange=()=>{setSurfaceProfile({ink:inkSelect.value});syncSurfaceProfile();};
    const inkRow=makeSurfaceRow("透明输入框文字","自动匹配遮罩颜色，纯透明时参考壁纸；也可手动选择。",inkSelect);materialCard.append(inkRow);
    const materialNote=document.createElement("div");materialNote.className="wb-p-setting-caption";materialNote.style.cssText="padding:0 12px 10px;";materialCard.append(materialNote);
    const resetRow=document.createElement("div");resetRow.className="wb-p-setting-actions";
    const resetSurface=mkWeBtn("恢复默认风格",false);resetSurface.dataset.wbSurfaceReset="1";resetSurface.onclick=()=>{setSurfaceProfile(DEFAULT_SURFACE_PROFILE);syncSurfaceProfile();};resetRow.append(resetSurface);materialCard.append(resetRow);
    const syncSurfaceProfile=()=>{
      const p=surfaceProfile,paused=autoRestorePaused();
      for(const [key,field] of Object.entries(coverageFields)){field.checked=p[key];field.disabled=paused;field.setAttribute("aria-checked",String(p[key]));}
      for(const s of [chromeSlider,opacitySlider,blurSlider,...Object.values(chromeMaterials).flatMap(v=>[v.alpha,v.blur])]){s.slide.value=String(p[s.key]);s.value.textContent=p[s.key]+s.unit;s.slide.disabled=paused;}
      for(const c of [chatColorField,inputColorField,...Object.values(chromeMaterials).map(v=>v.color)]){
        if(c.field.value!==p[c.key])c.field.value=p[c.key];
        c.value.textContent=p[c.key].toUpperCase();c.field.disabled=paused;c.white.disabled=paused;
      }
      chromeSlider.row.hidden=!p.chat;chatColorField.row.hidden=!p.chat;chatInkRow.hidden=!p.chat;chatInkSelect.value=p.chatInk;chatInkSelect.disabled=paused||!p.chat;
      for(const [key,m] of Object.entries(chromeMaterials)){
        const material=p[key+"Material"];m.select.value=material;m.select.disabled=paused||!p[key];
        m.color.row.hidden=!p[key]||material==="clear";m.alpha.row.hidden=!p[key]||material==="clear";m.blur.row.hidden=!p[key]||material!=="glass";
        m.note.textContent=p[key]?"":"开启上方显示壁纸开关后，可调整此区域的材质。";m.note.hidden=p[key];
      }
      for(const [id,button] of materialButtons){const active=p.inputMaterial===id;button.disabled=paused;button.setAttribute("aria-pressed",String(active));button.style.borderColor=active?"var(--wb-pane-accent)":"var(--wb-pane-border)";button.style.background=active?"var(--wb-pane-active)":"var(--wb-pane-card)";}
      const previewInk=tintLightInk(p.inputColor,p.inputAlpha/100,false,surfaceAutoInk)?"#f8fafc":"#20242b";
      for(const [id,mini] of materialSwatches)if(id==="mask"||id==="glass"){mini.style.background="rgba("+surfaceRgb(p.inputColor).join(",")+","+p.inputAlpha/100+")";mini.style.color=previewInk;mini.style.borderColor="transparent";}
      inputColorField.row.hidden=!["mask","glass"].includes(p.inputMaterial);
      opacitySlider.row.hidden=!["mask","glass"].includes(p.inputMaterial);
      blurSlider.row.hidden=p.inputMaterial!=="glass";inkRow.hidden=p.inputMaterial==="solid";inkSelect.value=p.ink;inkSelect.disabled=paused;resetSurface.disabled=paused;
      materialNote.textContent=paused?"个性化已暂停，恢复后继续使用已保存风格。":p.inputMaterial==="clear"?"纯透明仅保留边框和文字阴影；动态画面变化较大时建议使用遮罩。":p.inputMaterial==="glass"?"克制的单层模糊，不使用液态高光。":"";
    };
    pane.__syncSurfaceProfile=syncSurfaceProfile;surfaceGroup.append(mkSectionTitle("壁纸显示范围"),coverageCard,mkSectionTitle("侧栏材质"),chromeMaterials.side.card,mkSectionTitle("顶栏材质"),chromeMaterials.top.card,mkSectionTitle("输入框材质"),materialCard);syncSurfaceProfile();

    // ---- 分组 5：Wallpaper Engine 壁纸（本机）----
    // 面板结构对齐 dsh 皮肤中心的壁纸库：声音/音量 -> 手动目录 -> 评级筛选 -> 分页 -> 卡片。
    const weGroup = document.createElement("div");
    const weLabel = document.createElement("p");
    weLabel.textContent = "Wallpaper Engine 壁纸";weLabel.className="wb-p-section-label";
    weLabel.style.cssText = "margin:0 0 8px;font:500 13px/1.4 system-ui;opacity:.6;";
    const weCard = document.createElement("div");
    weCard.className="wb-p-setting-card";
    weCard.style.cssText = "border-radius:12px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.08));background:var(--wb-pane-card,#fff);overflow:hidden;";

    // 「仅本机」标注：WE 主题引用的是本机绝对路径，换台机器就是死链；
    // 创意工坊内容版权归作者，不可再分发。
    const weNote = document.createElement("div");
    weNote.textContent = data.fixedThemePolicy?"本机壁纸 · 与 Codex 布局独立叠加，不上传文件":"本机壁纸 · 文案与预览可见，文件不会上传";
    weNote.title = "这些壁纸引用你电脑上的本地文件路径，换机器即失效；创意工坊内容版权归作者，请不要打包分发";
    weNote.style.cssText = "padding:8px 12px;font:400 12px/1.5 system-ui;color:var(--wb-pane-muted);border-bottom:1px solid var(--wb-pane-border);";


    // ---------- 声音 / 音量（对齐 dsh 的 skin-wallpaper.sound / volume）----------
    const weHead = document.createElement("div");
    weHead.style.cssText = "padding:10px 12px;display:flex;flex-direction:column;gap:10px;" +
      "border-bottom:1px solid var(--wb-pane-border,rgba(0,0,0,.06));";

    const soundRow = mkWeHeadRow("壁纸声音");
    const soundToggle = document.createElement("button");
    soundToggle.type = "button";
    soundToggle.dataset.wbWeSound = "1";
    soundToggle.setAttribute("role", "switch");
    soundToggle.style.cssText = "flex:none;width:var(--wb-p-switch-width,34px);height:var(--wb-p-switch-height,20px);border-radius:999px;border:none;" +
      "cursor:pointer;padding:0;position:relative;transition:background .15s;";
    const soundKnob = document.createElement("span");
    soundKnob.style.cssText = "position:absolute;top:calc((var(--wb-p-switch-height,20px) - var(--wb-p-switch-thumb,16px))/2);left:2px;width:var(--wb-p-switch-thumb,16px);height:var(--wb-p-switch-thumb,16px);border-radius:50%;" +
      "background:var(--wb-p-switch-thumb-bg,#fff);box-shadow:none;transition:transform .15s;";

    soundToggle.appendChild(soundKnob);
    soundToggle.addEventListener("click", () => setWeSound(!weSound));
    // 面板里的暂停键：只在用视频壁纸时才有意义，文案与显隐由 syncWeButtons 同步
    wePaneToggle = mkWeBtn("暂停播放", false);
    wePaneToggle.dataset.wbWePaneToggle = "1";
    wePaneToggle.style.cssText += "margin-left:auto;padding:6px 10px;";
    wePaneToggle.addEventListener("click", () => setWePaused(!wePaused));
    soundRow.append(wePaneToggle, soundToggle);

    if(data.fixedThemePolicy){
      const offRow=mkWeHeadRow("当前壁纸");
      const offButton=mkWeBtn("关闭壁纸",false);offButton.dataset.wbWallpaperClear="1";
      offButton.style.marginLeft="auto";offButton.onclick=()=>{if(manualThemeOverride())clearWallpaperKeepLayout();};offRow.append(offButton);weHead.append(offRow);
    }
    const volumeRow = mkWeHeadRow("壁纸音量");
    const volumeInput = document.createElement("input");
    volumeInput.type = "range";
    volumeInput.className="wb-p-slider";
    volumeInput.min = "0";
    volumeInput.max = "100";
    volumeInput.step = "1";
    volumeInput.dataset.wbWeVolume = "1";
    volumeInput.style.cssText = "flex:1;min-width:0;accent-color:var(--wb-pane-accent,#24c9d7);cursor:pointer;";
    const volumeText = document.createElement("span");
    volumeText.style.cssText = "flex:none;min-width:36px;text-align:right;font:400 12px/1.4 system-ui;opacity:.7;";
    volumeInput.addEventListener("input", () => setWeVolume(volumeInput.value));
    volumeRow.append(volumeInput, volumeText);
    const fpsRow=mkWeHeadRow("场景壁纸帧率上限");
    const fpsSelect=document.createElement("select");fpsSelect.dataset.wbWeFps="1";fpsSelect.setAttribute("aria-label","场景壁纸帧率上限");
    fpsSelect.style.cssText="min-width:100px;border:1px solid var(--wb-pane-border);border-radius:6px;padding:5px 8px;background:var(--wb-pane-card);color:inherit;";
    for(const option of WE_FPS_VALUES){const el=document.createElement("option");el.value=option;el.textContent=option==="240"?"高刷新（240 FPS）":option+" FPS";fpsSelect.append(el);}
    fpsSelect.addEventListener("change",()=>{if(!setWeFps(fpsSelect.value))fpsSelect.value=weFps;});
    fpsRow.append(fpsSelect);
    const fpsHint=document.createElement("div");fpsHint.className="wb-p-setting-caption";fpsHint.style.padding="0 12px 8px";fpsHint.textContent="仅限制 WebWallGL 实时场景壁纸；视频按原始帧率播放，静态图片不受影响。最高 240 FPS，实际仍受设备刷新率与性能限制。";
    weHead.append(soundRow, volumeRow,fpsRow,fpsHint);

    // ---------- 手动目录 ----------
    // renderer 拿不到本地绝对路径，所以这一行用 <input webkitdirectory> 直接选目录：
    // 选中的媒体文件立即灌进面板（视频走 Blob / file URL），不经过 Node 侧二次扫描。
    const weDirWrap = document.createElement("div");
    weDirWrap.style.cssText = "padding:10px 12px;display:flex;flex-direction:column;gap:8px;" +
      "border-bottom:1px solid var(--wb-pane-border,rgba(0,0,0,.06));";
    const dirRow = document.createElement("div");dirRow.className="wb-p-control-row";
    dirRow.style.cssText = "display:flex;align-items:center;gap:8px;";
    const dirLabel = document.createElement("span");
    dirLabel.textContent = "手动目录";
    dirLabel.style.cssText = "flex:none;font:400 12px/1.4 system-ui;opacity:.8;";
    const dirInput = document.createElement("input");
    dirInput.type = "text";
    dirInput.readOnly = true;
    dirInput.dataset.wbWeDirInput = "1";
    dirInput.placeholder = "/path/to/wallpapers 或 ~/";
    dirInput.style.cssText = "flex:1;min-width:0;border-radius:8px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.14));" +
      "background:transparent;color:inherit;font:400 12px/1.4 system-ui;padding:6px 9px;";
    const dirAddBtn = mkWeBtn("添加", true);
    const dirBrowseBtn = mkWeBtn("浏览", false);
    dirRow.append(dirLabel, dirInput, dirAddBtn, dirBrowseBtn);

    const dirHint = document.createElement("div");
    dirHint.dataset.wbWeDirHint = "1";
    dirHint.style.cssText = "font:400 11px/1.5 system-ui;opacity:.6;";

    const dirPicker = document.createElement("input");
    dirPicker.type = "file";
    dirPicker.webkitdirectory = true;
    dirPicker.multiple = true;
    dirPicker.style.display = "none";
    const openDirPicker = () => dirPicker.click();
    dirAddBtn.addEventListener("click", openDirPicker);
    dirBrowseBtn.addEventListener("click", openDirPicker);
    weDirWrap.append(dirRow, dirHint, dirPicker);

    // ---------- 状态 ----------
    const WE_FILTER_KEY = "anonbuddySkinWeFilter";
    const WE_PIN_KEY = "anonbuddySkinWePinned";
    const WE_PAGE_SIZE = 9;
    let weFilter = (() => { try { const raw = localStorage.getItem(WE_FILTER_KEY); return ["all", "g", "pg13", "r18"].indexOf(raw) >= 0 ? raw : "all"; } catch (error) { return "all"; } })();
    let wePage = 1;
    let weLocalItems = [];
    const readPins = () => { try { const raw = JSON.parse(localStorage.getItem(WE_PIN_KEY) || "[]"); return Array.isArray(raw) ? raw : []; } catch (error) { return []; } };
    const writePins = (pins) => { try { localStorage.setItem(WE_PIN_KEY, JSON.stringify(pins)); } catch (error) {} };
    let wePins = readPins();

    // ---------- 评级筛选 + 页码 ----------
    const weToolbar = document.createElement("div");
    weToolbar.style.cssText = "display:flex;align-items:center;gap:8px;padding:10px 12px;flex-wrap:wrap;" +
      "border-bottom:1px solid var(--wb-pane-border,rgba(0,0,0,.06));";
    const RATING_TABS = [
      { id: "all", label: "全部" },
      { id: "g", label: "G" },
      { id: "pg13", label: "PG-13" },
      { id: "r18", label: "R18" },
    ];
    const ratingPills = new Map();
    for (const tab of RATING_TABS) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.textContent = tab.label;
      pill.dataset.wbWeRating = tab.id;
      pill.style.cssText = "border-radius:999px;cursor:pointer;font:500 12px/1 system-ui;padding:6px 12px;";
      pill.addEventListener("click", () => {
        weFilter = tab.id;
        wePage = 1;
        try { localStorage.setItem(WE_FILTER_KEY, weFilter); } catch (error) {}
        renderWeGrid();
        syncWeUi();
      });
      ratingPills.set(tab.id, pill);
      weToolbar.appendChild(pill);
    }
    const pageText = document.createElement("span");
    pageText.dataset.wbWePageText = "1";
    pageText.style.cssText = "margin-left:auto;font:400 12px/1.4 system-ui;opacity:.7;";
    weToolbar.appendChild(pageText);

    // ---------- 卡片网格 ----------
    const weGrid = document.createElement("div");
    weGrid.className="wb-p-wallpaper-grid";
    const weEmpty = document.createElement("div");
    weEmpty.dataset.wbWeEmpty = "1";
    weEmpty.style.cssText = "grid-column:1/-1;padding:22px 14px;text-align:center;font:400 12px/1.6 system-ui;opacity:.6;";

    // ---------- 分页 ----------
    const wePager = document.createElement("div");
    wePager.style.cssText = "display:flex;align-items:center;gap:8px;padding:0 12px 12px;";
    const prevBtn = mkWeBtn("上一页", false);
    const nextBtn = mkWeBtn("下一页", false);
    const jumpInput = document.createElement("input");
    jumpInput.type = "number";
    jumpInput.min = "1";
    jumpInput.dataset.wbWeJump = "1";
    jumpInput.style.cssText = "width:58px;border-radius:8px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.14));" +
      "background:transparent;color:inherit;font:400 12px/1.4 system-ui;padding:6px 8px;";
    const jumpBtn = mkWeBtn("跳转", false);
    wePager.append(prevBtn, nextBtn, jumpInput, jumpBtn);

    // ---------- 数据 ----------
    const ratingOf = (value) => (value === "pg13" || value === "r18" ? value : "g");
    const allLocal = () => weLocalItems.concat(wePins);
    const sourceItems = () => weItems.concat(allLocal());
    const visibleItems = () => {
      const list = sourceItems();
      return weFilter === "all" ? list : list.filter((x) => ratingOf(x.rating) === weFilter);
    };
    const pageCount = () => Math.max(1, Math.ceil(visibleItems().length / WE_PAGE_SIZE));
    const typeLabel = (item) => {
      if (item.kind === "video") return "视频";
      if (item.rawType === "scene") return "场景(静态)";
      if (item.rawType === "web") return "网页";
      return "静态图片";
    };
    const ratingLabel = (rating) => (rating === "r18" ? "R18" : rating === "pg13" ? "PG-13" : "G");
    const ratingColor = (rating) => (rating === "r18" ? "#d14343" : rating === "pg13" ? "#d18b2b" : "#3f9e5a");

    // ---------- 渲染 ----------
    syncWeList = () => {
      for (const cell of weGrid.querySelectorAll("[data-wb-we-item]")) {
        const on = cell.dataset.wbWeItem === weActiveId;
        cell.dataset.selected=on?"1":"0";
        const pick=cell.querySelector("[data-wb-we-pick]");
        if(pick)pick.setAttribute("aria-pressed",String(on));
        const status=cell.querySelector(".wb-p-wallpaper-status");
        if(status){status.textContent=on?"当前":"";status.hidden=!on;}

      }
    };

    const renderWeGrid = () => {
      weGrid.textContent = "";
      const list = visibleItems();
      const total = pageCount();
      if (wePage > total) wePage = total;
      if (wePage < 1) wePage = 1;
      const slice = list.slice((wePage - 1) * WE_PAGE_SIZE, (wePage - 1) * WE_PAGE_SIZE + WE_PAGE_SIZE);

      for (const item of slice) {
        const cell = document.createElement("div");
        cell.dataset.wbWeItem=item.id;cell.className="wb-p-wallpaper-cell";
        const pick=document.createElement("button");
        pick.type="button";pick.className="wb-p-wallpaper-pick";pick.dataset.wbWePick="1";
        pick.setAttribute("aria-label","应用壁纸："+item.title);pick.title=item.title+(item.sizeMB?" · "+item.sizeMB+" MB":"");
        // Reuse the existing preview URL. Never load the raw video or scene as an image.
        if(item.previewUrl){
          const thumb=document.createElement("img");thumb.src=item.previewUrl;thumb.alt="";thumb.loading="lazy";
          thumb.addEventListener("error",()=>thumb.remove(),{once:true});pick.append(thumb);
        }
        const overlay=document.createElement("span");overlay.className="wb-p-wallpaper-overlay";
        const nameEl=document.createElement("span");nameEl.className="wb-p-wallpaper-title";nameEl.textContent=item.title;
        const meta=document.createElement("span");meta.className="wb-p-wallpaper-meta";meta.textContent=typeLabel(item)+" · "+ratingLabel(ratingOf(item.rating));
        const status=document.createElement("span");status.className="wb-p-wallpaper-status";status.hidden=true;
        overlay.append(nameEl,meta);pick.append(overlay,status);cell.append(pick);
        pick.addEventListener("click",()=>{if(manualThemeOverride()&&weActiveId!==item.id)applyWeTheme(item);});

        if (item.manual || item.pinned) {
          const sideBtn = mkWeBtn(item.pinned ? "移除" : "导入", false);
          sideBtn.className="wb-p-wallpaper-pin";
          sideBtn.setAttribute("aria-label",(item.pinned?"移除收藏：":"导入壁纸：")+item.title);
          sideBtn.addEventListener("click", () => {
            if (item.pinned) {
              wePins = wePins.filter((x) => x.id !== item.id);
              writePins(wePins);
            } else {
              // 「导入」= 把这条手动条目固定下来：写进 localStorage，重新 apply 后仍然显示。
              // 只有拿到真实 file:// 路径的条目才固定得住（Blob URL 出不了这次会话）。
              if (!/^file:/i.test(item.fileUrl || "")) {
                sideBtn.textContent = "本会话有效";
                setTimeout(() => { sideBtn.textContent = "导入"; }, 1400);
                return;
              }
              const pin = {
                id: item.id, title: item.title, kind: item.kind, rawType: item.rawType,
                fileUrl: item.fileUrl, previewUrl: item.previewUrl, sizeMB: item.sizeMB,
                rating: item.rating, manual: true, pinned: true,
              };
              wePins = wePins.filter((x) => x.id !== item.id).concat(pin);
              writePins(wePins);
              weLocalItems = weLocalItems.filter((x) => x.id !== item.id);
            }
            renderWeGrid();
            syncWeUi();
          });
          cell.appendChild(sideBtn);
        }

        weGrid.appendChild(cell);
      }

      if (!slice.length) {
        weEmpty.textContent = sourceItems().length === 0
          ? "未发现壁纸。可先在 Wallpaper Engine 创意工坊订阅，或在上面的手动目录里添加文件夹。"
          : "该评级下没有壁纸，换个筛选看看。";
        weGrid.appendChild(weEmpty);
      }
      syncWeList();
    };

    syncWeUi = () => {
      if(fpsSelect.value!==weFps)fpsSelect.value=weFps;
      soundToggle.style.background = weSound ? "var(--wb-p-switch-on,var(--wb-pane-accent))" : "var(--wb-p-switch-off,var(--wb-pane-switch-off))";
      soundKnob.style.transform = weSound ? "translateX(calc(var(--wb-p-switch-width,34px) - var(--wb-p-switch-thumb,16px) - 4px))" : "translateX(0)";
      soundToggle.setAttribute("aria-checked", weSound ? "true" : "false");
      if (volumeInput.value !== String(weVolume)) volumeInput.value = String(weVolume);
      // 静音时标明状态：声音开关是独立的一行，只拖音量滑块不会解除静音
      //（浏览器不允许非静音自动播放，所以默认是静音起播）。
      // 不提示的话很容易误判成"音量功能坏了"。
      // 静音 / 暂停都是在"用户设的那个音量"之外的叠加状态，所以读数要把原因一并写出来，
      // 否则用户会以为"音量没生效"。暂停时 weVolume 保持原值不变（见 effectiveVolume）。
      volumeText.textContent = weVolume + "%" + (weSound ? (wePaused ? " 暂停" : "") : " 静音");

      for (const [id, pill] of ratingPills) {
        const on = id === weFilter;
        pill.style.background = on ? "var(--wb-pane-accent,#24c9d7)" : "transparent";
        pill.style.color = on ? "#fff" : "inherit";
        pill.style.border = on ? "1px solid transparent" : "1px solid var(--wb-pane-border,rgba(0,0,0,.14))";
      }

      const total = pageCount();
      pageText.textContent = "第 " + wePage + " / " + total + " 页";
      jumpInput.max = String(total);
      prevBtn.disabled = wePage <= 1;
      nextBtn.disabled = wePage >= total;
      prevBtn.style.opacity = wePage <= 1 ? ".45" : "1";
      nextBtn.style.opacity = wePage >= total ? ".45" : "1";

      const localCount = weLocalItems.length + wePins.length;
      dirInput.value = localCount ? localCount + " 个条目" : "";
      dirHint.textContent = localCount
        ? "已加入 " + localCount + " 个条目（仅本机）。点卡片上的「导入」可把带真实路径的条目固定下来。"
        : "还没有手动目录。没有 Wallpaper Engine（或想用零散素材）？把任意 .mp4/.webm 视频或项目文件夹加进来，就是你的壁纸库。";
    };

    prevBtn.addEventListener("click", () => { if (wePage > 1) { wePage -= 1; renderWeGrid(); syncWeUi(); } });
    nextBtn.addEventListener("click", () => { if (wePage < pageCount()) { wePage += 1; renderWeGrid(); syncWeUi(); } });
    jumpBtn.addEventListener("click", () => {
      const want = Math.round(Number(jumpInput.value));
      if (!Number.isFinite(want)) return;
      wePage = Math.min(pageCount(), Math.max(1, want));
      renderWeGrid();
      syncWeUi();
    });

    const ratingFromTitle = (title) => {
      if (/(^|[^\w])(r-?18|nsfw|18\+)([^\w]|$)/i.test(title)) return "r18";
      if (/(^|[^\w])(pg-?13|r-?16)([^\w]|$)/i.test(title)) return "pg13";
      return "g";
    };
    const toFileUrlLocal = (rawPath) => {
      const norm = String(rawPath).replace(/\\/g, "/").replace(/^\/+/, "");
      const parts = norm.split("/");
      return "file:///" + parts.map((seg, index) => (index === 0 ? seg : encodeURIComponent(seg))).join("/");
    };
    // Electron 能给出真实绝对路径时优先用它（可持久），拿不到才退回 Blob URL（仅本次会话有效）
    const localUrlOf = (file) => {
      try {
        const wu = window.webUtils;
        if (wu && typeof wu.getPathForFile === "function") {
          const real = wu.getPathForFile(file);
          if (real) return toFileUrlLocal(real);
        }
      } catch (error) {}
      try {
        if (typeof file.path === "string" && file.path) return toFileUrlLocal(file.path);
      } catch (error) {}
      try { return URL.createObjectURL(file); } catch (error) { return null; }
    };

    dirPicker.addEventListener("change", () => {
      const files = Array.from(dirPicker.files || []);
      dirPicker.value = "";
      if (!files.length) return;
      const picked = [];
      for (const file of files) {
        const name = file.name;
        const dot = name.lastIndexOf(".");
        if (dot <= 0) continue;
        const ext = name.slice(dot).toLowerCase();
        const isVideo = ext === ".mp4" || ext === ".webm";
        const isImage = ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".webp";
        if (!isVideo && !isImage) continue;
        const url = localUrlOf(file);
        if (!url) continue;
        const title = name.slice(0, dot);
        picked.push({
          id: "local-" + (file.webkitRelativePath || name),
          title,
          kind: isVideo ? "video" : "preview",
          rawType: isVideo ? "video" : "image",
          fileUrl: url,
          previewUrl: isVideo ? null : url,
          sizeMB: Math.round((file.size / 1048576) * 10) / 10,
          rating: ratingFromTitle(title),
          manual: true,
        });
      }
      if (!picked.length) return;
      const known = new Set(weLocalItems.map((x) => x.id));
      for (const item of picked) if (!known.has(item.id)) { known.add(item.id); weLocalItems.push(item); }
      wePage = 1;
      renderWeGrid();
      syncWeUi();
    });

    weCard.append(weNote, weToolbar, weGrid, wePager, weDirWrap);
    const playbackGroup=document.createElement("section"),playbackCard=document.createElement("div");playbackCard.className="wb-p-setting-card";playbackCard.append(weHead);playbackGroup.append(mkSectionTitle("壁纸播放与性能"),playbackCard);
    weGroup.append(weLabel, weCard);
    renderWeGrid();
    syncWeUi();
    syncWeButtons();

    // ---- 分组 6：关于（版本 / 检查更新 / 项目地址）----
    // 摆在最底部：低频操作，不该去抢上面那些日常开关的位置。
    // 版本号与仓库地址来自 payload（Node 侧读 package.json，见 constants.mjs）。
    // 两者都缺失就整块不渲染 —— 宁可少一行，也不要放一个点了没反应的按钮。
    let aboutGroup = null;
    if (data.version || data.repo) {
      aboutGroup = document.createElement("div");
      const aboutLabel = document.createElement("p");
      aboutLabel.textContent = "插件更新";aboutLabel.className="wb-p-section-label";
      aboutLabel.style.cssText = "margin:0 0 8px;font:500 13px/1.4 system-ui;opacity:.6;";
      const aboutCard = document.createElement("div");aboutCard.className="wb-p-setting-card";
      aboutCard.style.cssText = "border-radius:12px;border:1px solid var(--wb-pane-border,rgba(0,0,0,.08));background:var(--wb-pane-card,#fff);";

      // ---------- 行 1：版本 + 检查更新 ----------
      const updateRow = document.createElement("div");updateRow.className="wb-p-control-row";
      updateRow.style.cssText = "display:flex;align-items:center;gap:10px;padding:12px 14px;";
      const updateCopy = document.createElement("div");
      updateCopy.style.cssText = "flex:1;min-width:0;";
      const updateTitle = document.createElement("div");
      updateTitle.textContent = "当前提交 " + (data.commit ? data.commit.slice(0,12) : "未知（旧包）");
      updateTitle.title = data.commit || "";
      const updateDesc = document.createElement("div");
      updateDesc.dataset.wbUpdateDesc = "1";
      updateDesc.textContent = "直接比较 GitHub main 提交，不依赖 Release。";
      updateDesc.style.cssText = "font-size:12px;opacity:.75;margin-top:2px;overflow-wrap:anywhere;";
      updateCopy.append(updateTitle,updateDesc);
      const checkBtn=mkWeBtn("检查提交",false);
      checkBtn.dataset.wbCheckUpdate="1";
      checkBtn.style.cssText+="flex:none;padding:7px 12px;";
      updateRow.append(updateCopy,checkBtn);
      let pendingCommit=null,installedCommit=null;
      const UPDATE_PROXY_KEY="anonbuddySkinUpdateProxy";
      let updateProxy="";
      try{updateProxy=localStorage.getItem(UPDATE_PROXY_KEY)||"";}catch{}
      const proxyRow=document.createElement("div");
      proxyRow.className="wb-p-setting-row";
      const proxyLabel=document.createElement("span");
      proxyLabel.textContent="更新代理（可选）";
      const proxyTip=document.createElement("span");proxyTip.className="wb-p-setting-caption";
      proxyTip.textContent="留空使用系统/环境代理。仅用于 GitHub 更新，不影响 WorkBuddy 网络。";
      proxyLabel.append(proxyTip);
      const proxyControls=document.createElement("div");proxyControls.className="wb-p-control-stack";proxyControls.style.cssText="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;min-width:0;";
      const proxyInput=document.createElement("input");proxyInput.type="url";proxyInput.maxLength=512;proxyInput.value=updateProxy;
      proxyInput.placeholder="http://127.0.0.1:7890";
      proxyInput.setAttribute("aria-label","GitHub 更新代理");proxyInput.dataset.wbUpdateProxy="1";
      proxyInput.className="wb-p-compact-input";proxyInput.style.width="min(245px,100%)";
      const proxySave=mkWeBtn("保存",false);proxySave.dataset.wbUpdateProxySave="1";
      proxySave.onclick=()=>{
        let value=proxyInput.value.trim();
        if(value){
          try{
            const u=new URL(value);
            if(!["http:","https:","socks5:","socks5h:"].includes(u.protocol)||!u.hostname||u.username||u.password||u.search||u.hash||!["","/"].includes(u.pathname))throw new Error();
            value=u.href;
          }catch{updateDesc.textContent="请输入不含账号、密码或路径的 HTTP/HTTPS/SOCKS5 代理地址。";return;}
        }
        try{localStorage.setItem(UPDATE_PROXY_KEY,value);updateProxy=value;proxyInput.value=value;pendingCommit=null;if(!installedCommit)checkBtn.textContent="检查提交";updateDesc.textContent=value?"已保存独立更新代理。请重新检查提交。":"已恢复系统/环境代理。请重新检查提交。";}
        catch{updateDesc.textContent="本地代理设置无法保存。";}
      };
      proxyControls.append(proxyInput,proxySave);proxyRow.append(proxyLabel,proxyControls);
      const UPDATE_MIRROR_KEY="anonbuddySkinUpdateMirror";
      let updateMirror="";
      try{updateMirror=localStorage.getItem(UPDATE_MIRROR_KEY)||"";}catch{}
      const mirrorRow=document.createElement("div");mirrorRow.className="wb-p-setting-row";
      const mirrorLabel=document.createElement("span");mirrorLabel.textContent="下载镜像（可选）";
      const mirrorTip=document.createElement("span");mirrorTip.className="wb-p-setting-caption";
      const refreshMirrorTip=()=>{let source="GitHub 官方";if(updateMirror){try{source=new URL(updateMirror).hostname;}catch{source="配置无效";}}mirrorTip.textContent="当前下载源："+source+"。仅加速固定提交 ZIP，提交与文件哈希仍由 GitHub 校验；速度取决于镜像。";};refreshMirrorTip();
      mirrorLabel.append(mirrorTip);
      const mirrorControls=document.createElement("div");mirrorControls.className="wb-p-control-stack";mirrorControls.style.cssText="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;min-width:0;";
      const mirrorInput=document.createElement("input");mirrorInput.type="text";mirrorInput.maxLength=512;mirrorInput.value=updateMirror;
      mirrorInput.placeholder="https://镜像域名/{url}";mirrorInput.setAttribute("aria-label","GitHub ZIP 下载镜像");mirrorInput.dataset.wbUpdateMirror="1";mirrorInput.className="wb-p-compact-input";mirrorInput.style.width="min(245px,100%)";
      const mirrorSave=mkWeBtn("保存",false);mirrorSave.dataset.wbUpdateMirrorSave="1";
      const mirrorClear=mkWeBtn("恢复官方源",false);mirrorClear.dataset.wbUpdateMirrorClear="1";
      function saveMirror(raw){
        let value=raw.trim();
        if(value){try{
          const prefix=value.endsWith("/{url}")?value.slice(0,-5):value.endsWith("/")?value:value+"/";
          const u=new URL(prefix),h=u.hostname;
          if(u.protocol!=="https:"||u.port||u.username||u.password||u.search||u.hash||!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/.test(h)||/^(?:localhost|.*\.(?:localhost|local|lan|internal|home|test|invalid|example|onion))$/.test(h)||!/^https:\/\/[a-z0-9.-]+(?:\/[A-Za-z0-9_-]+)*\/$/i.test(prefix))throw new Error();
          value=u.href+"{url}";
        }catch{updateDesc.textContent="镜像仅接受无账号密码的公网 HTTPS 前缀或 /{url} 模板。";return;}}
        try{localStorage.setItem(UPDATE_MIRROR_KEY,value);updateMirror=value;mirrorInput.value=value;refreshMirrorTip();pendingCommit=null;if(!installedCommit)checkBtn.textContent="检查提交";updateDesc.textContent=value?"已保存镜像 "+new URL(value).hostname+"，需重新检查提交。":"已恢复 GitHub 官方 ZIP 下载源。";}
        catch{updateDesc.textContent="本地镜像设置无法保存。";}
      }
      mirrorSave.onclick=()=>saveMirror(mirrorInput.value);mirrorClear.onclick=()=>saveMirror("");
      mirrorControls.append(mirrorInput,mirrorSave,mirrorClear);mirrorRow.append(mirrorLabel,mirrorControls);


      const checkForUpdate=async()=>{
        const activating=Boolean(installedCommit&&data.updatePort&&data.updateToken);
        const updating=Boolean(!activating&&pendingCommit&&data.updatePort&&data.updateToken);
        checkBtn.disabled=true;checkBtn.textContent=activating?"请求切换…":updating?"校验并安装中…":"检查中…";
        try{
          let result;
          if(data.updatePort&&data.updateToken){
            const url="http://127.0.0.1:"+data.updatePort+(activating?"/activate?commit="+installedCommit:updating?"/update?commit="+pendingCommit:"/check");
            let res;
            try{res=await fetch(url,{method:updating||activating?"POST":"GET",headers:{"x-anonbuddy-update-token":data.updateToken,...(updateProxy?{"x-anonbuddy-update-proxy":updateProxy}:{}),...(updateMirror?{"x-anonbuddy-update-mirror":updateMirror}:{})}});}
            catch{throw new Error("本机更新守护（127.0.0.1:"+data.updatePort+"）不可达，请通过新版一键换肤启动器重新启动守护。");}
            result=await res.json();
          }else{
            if(updateProxy||updateMirror)throw new Error("更新代理或镜像需要新版守护，请先通过启动器开启。");
            const slug=data.repo.replace(/^https:\/\/github\.com\//i,"");
            let res;
            try{res=await fetch("https://api.github.com/repos/"+slug+"/git/ref/heads/main",{signal:AbortSignal.timeout(12000)});}
            catch{throw new Error("读取 main 提交（api.github.com）：浏览器网络请求失败。请通过新版启动器启动守护，使用系统或独立代理。");}
            if(!res.ok)throw new Error("GitHub HTTP "+res.status);
            const info=await res.json();
            result={ok:true,to:info.object?.sha};
          }
          if(!result.ok)throw new Error(result.error||"提交检查失败");
          if(!/^[0-9a-f]{40}$/.test(result.to||""))throw new Error("远端提交哈希无效");
          if(result.stage==="activating"){
            pendingCommit=null;installedCommit=null;checkBtn.textContent="切换请求已提交";
            updateDesc.textContent="正在启动新版本 "+result.to.slice(0,12)+"；以设置页新的提交哈希以及启动日志为准，尚未确认切换成功。日志："+result.log;
          }else if(result.installed){
            pendingCommit=null;installedCommit=result.to;
            checkBtn.textContent="切换到新版本";
            updateDesc.textContent="提交 "+result.to.slice(0,12)+" 已验证"+(result.downloadSource?"（来源："+result.downloadSource+"）":"")+"并安装到新目录："+result.path+"。点击切换将更换本插件守护、重新注入和绑定快捷方式，WorkBuddy 不会被强制结束；当前仍为旧版本。也可手动双击新目录一键换肤.bat。";
          }else if(result.to===data.commit){
            pendingCommit=null;checkBtn.textContent="检查提交";updateDesc.textContent="当前提交与远端一致："+result.to.slice(0,12);
          }else{
            pendingCommit=result.to;
            updateDesc.textContent="远端提交 "+result.to.slice(0,12)+(data.updateToken?"；再次点击验证并安装指定提交。":"；请用新版启动器开启守护后安装。");
            checkBtn.textContent=data.updateToken?"安装此提交":"检查提交";
          }
        }catch(error){
          pendingCommit=null;installedCommit=null;checkBtn.textContent="检查提交";updateDesc.textContent="检查/安装失败："+(error.message||String(error))+"；旧安装与配置未覆盖。";
        }finally{checkBtn.disabled=false;}
      };

      checkBtn.addEventListener("click", checkForUpdate);

      // ---------- 行 2：项目地址 ----------
      aboutCard.append(updateRow,proxyRow,mirrorRow);

      if (data.repo) {
        const repoRow = document.createElement("a");
        repoRow.href = data.repo;
        repoRow.target = "_blank";
        repoRow.rel = "noreferrer noopener";
        repoRow.dataset.wbRepoLink = "1";repoRow.className="wb-p-control-row";
        repoRow.style.cssText = "display:flex;align-items:center;gap:10px;padding:12px 14px;" +
          "border-top:1px solid var(--wb-pane-border,rgba(0,0,0,.06));text-decoration:none;color:inherit;cursor:pointer;";
        const repoName = document.createElement("span");
        repoName.textContent = "GitHub 项目地址";
        repoName.style.cssText = "flex:1;min-width:0;";
        const repoSlug = document.createElement("span");
        repoSlug.textContent = data.repo.replace(/^https:\/\/github\.com\//i, "");
        repoSlug.style.cssText = "flex:none;font:400 12px/1.4 system-ui;opacity:.5;";
        const repoArrow = document.createElement("span");
        repoArrow.textContent = "\u2197";
        repoArrow.style.cssText = "flex:none;opacity:.45;";
        repoRow.append(repoName, repoSlug, repoArrow);
        repoRow.addEventListener("mouseenter", () => { repoRow.style.background = "var(--wb-pane-hover,rgba(0,0,0,.04))"; });
        repoRow.addEventListener("mouseleave", () => { repoRow.style.background = "transparent"; });
        aboutCard.appendChild(repoRow);
      }

      aboutGroup.append(aboutLabel, aboutCard);
    }

    const skinPage=document.createElement("section"), customPage=document.createElement("section");
    skinPage.dataset.wbSettingsPage="skin";customPage.dataset.wbSettingsPage="custom";

    const restoreGroup=document.createElement("div"),restoreTitle=document.createElement("p"),restoreCard=document.createElement("div");
    restoreTitle.className="wb-p-section-label";restoreTitle.textContent="原生界面";
    restoreCard.style.cssText="border-radius:12px;border:1px solid var(--wb-pane-border);background:var(--wb-pane-card);";
    const restoreRow=document.createElement("div");restoreRow.className="wb-p-setting-row";
    const restoreCopy=document.createElement("div");restoreCopy.style.cssText="flex:1;min-width:0;";
    const restoreState=document.createElement("div"),restoreHint=document.createElement("div");
    restoreState.textContent="一键还原原生界面";restoreHint.className="wb-p-setting-caption";restoreHint.dataset.wbRestoreStatus="1";
    const restoreBtn=mkWeBtn("一键还原",false);restoreBtn.dataset.wbRestorePersonalization="1";
    pane.__syncRestore=()=>{
      const paused=isRestorePaused();
      restoreBtn.textContent=paused?"恢复个性化":"一键还原";
      restoreHint.textContent=paused?"个性化已暂停，重启仍有效。你的图片、主题、欢迎语和隐藏规则都保留，点击恢复个性化重新生效。":"恢复原生皮肤、壁纸、标题、Buddy、导航与悬浮球；保留全部个性化配置，不卸载插件。";restoreBtn.title=restoreHint.textContent;
    };
    restoreBtn.onclick=()=>{if(!setRestorePaused(!isRestorePaused()))restoreHint.textContent="无法保存还原状态，请检查本机存储。";};
    restoreCopy.append(restoreState,restoreHint);restoreRow.append(restoreCopy);headerBar.append(restoreBtn);restoreCard.append(restoreRow);restoreGroup.append(restoreTitle,restoreCard);
    pane.__syncRestore();


    const devtoolsGroup=document.createElement("div"),devtoolsTitle=document.createElement("p"),devtoolsCard=document.createElement("div");
    devtoolsTitle.className="wb-p-section-label";devtoolsTitle.textContent="开发工具";
    devtoolsCard.style.cssText="border-radius:12px;border:1px solid var(--wb-pane-border);background:var(--wb-pane-card);";

    const devtoolsRow=document.createElement("div");devtoolsRow.className="wb-p-setting-row";
    const devtoolsInfo=document.createElement("div");devtoolsInfo.style.cssText="flex:1;min-width:0;overflow-wrap:anywhere;";
    const devtoolsName=document.createElement("div");devtoolsName.textContent="主页面开发控制台";
    const devtoolsStatus=document.createElement("div");devtoolsStatus.className="wb-p-setting-caption";devtoolsStatus.style.userSelect="text";devtoolsStatus.dataset.wbMainDevtoolsStatus="1";devtoolsStatus.textContent="仅打开本机 WorkBuddy 主界面的调试入口，不调试设置窗口。";
    const devtoolsButton=mkWeBtn("打开主页面开发控制台",false);devtoolsButton.dataset.wbMainDevtools="1";
    devtoolsButton.onclick=async()=>{
      if(!data.updateToken||![10333,10334].includes(data.updatePort)){devtoolsStatus.textContent="请通过新版一键换肤启动器开启本机守护后重试。";return;}
      devtoolsButton.disabled=true;devtoolsStatus.textContent="正在查找主页面…";
      try{
        const res=await fetch("http://127.0.0.1:"+data.updatePort+"/main-devtools",{method:"POST",headers:{"x-anonbuddy-update-token":data.updateToken},signal:AbortSignal.timeout(12000)});
        const result=await res.json();if(!res.ok||!result.ok)throw new Error(result.error||"开发工具不可用");
        const address="127.0.0.1:"+(data.updatePort-1000);
        if(result.debugAddress!==address||!/^[a-fA-F0-9]{32}$/.test(result.id)||!["frontend_requested","inspect_requested","manual"].includes(result.stage))throw new Error("调试目标校验失败");
        const inspect=result.browser==="Edge"?"edge://inspect/#devices":"chrome://inspect/#devices";
        const manual="如未出现控制台，请在 "+inspect+" 中启用 Discover network targets，点击 Configure 添加 "+address+"，找到无 windowKind/windowAppId 参数的 renderer/index.html 主页面（目标 ID："+result.id+"），点击 inspect → Console。";
        const prefix=result.stage==="frontend_requested"?"已请求打开主页面调试前端，尚未确认控制台已打开。":result.stage==="inspect_requested"?"已请求打开浏览器调试目标列表。":"未自动打开浏览器。";
        devtoolsStatus.textContent=prefix+manual+" 本机目标列表：http://"+address;
      }catch(error){devtoolsStatus.textContent="打开失败："+(error.message||"本机守护不可达")+"。请使用新版启动器启动 WorkBuddy 后重试。";}
      finally{devtoolsButton.disabled=false;}
    };
    devtoolsInfo.append(devtoolsName,devtoolsStatus);devtoolsRow.append(devtoolsInfo,devtoolsButton);
    const diagRow=document.createElement("div");diagRow.className="wb-p-setting-row";
    const diagInfo=document.createElement("div");diagInfo.style.cssText="flex:1;min-width:0;overflow-wrap:anywhere;";
    const diagName=document.createElement("div");diagName.textContent="主页 / 聊天布局诊断";
    const diagStatus=document.createElement("div");diagStatus.className="wb-p-setting-caption";diagStatus.style.userSelect="text";diagStatus.dataset.wbLayoutDiagnosisStatus="1";
    diagStatus.textContent="先打开新建任务主页或出现问题的聊天页面，再打开设置。本地导出布局结构、尺寸、计算样式，不收集聊天文字、输入内容、图片、账号或存储。不会自动上传。";
    const diagButton=mkWeBtn("导出布局诊断",false);diagButton.dataset.wbLayoutDiagnosis="1";
    diagButton.onclick=async()=>{
      if(!data.updateToken||![10333,10334].includes(data.updatePort)){diagStatus.textContent="请通过新版一键换肤启动器开启本机守护后重试。";return;}
      diagButton.disabled=true;diagStatus.textContent="正在生成本地报告…";
      try{
        const res=await fetch("http://127.0.0.1:"+data.updatePort+"/layout-diagnostics",{method:"POST",headers:{"x-anonbuddy-update-token":data.updateToken},signal:AbortSignal.timeout(15000)});
        const result=await res.json();if(!res.ok||!result.ok)throw Error(result.error||"导出失败");
        if(typeof result.file!=="string"||!Number.isInteger(result.nodes))throw Error("报告无效");
        diagStatus.textContent="已导出 "+result.nodes+" 个控件"+(result.truncated?"（已限制报告大小）":"")+"。在文件资源管理器中打开 Downloads / AnonBuddySkin-Diagnostics，检查后发送 JSON。完整路径："+result.file;
      }catch(error){diagStatus.textContent="导出失败："+(error.message||"请检查主页面和守护程序");}
      finally{diagButton.disabled=false;}
    };
    diagInfo.append(diagName,diagStatus);diagRow.append(diagInfo,diagButton);
    devtoolsCard.append(devtoolsRow,diagRow);devtoolsGroup.append(devtoolsTitle,devtoolsCard);
    const featureGroup=document.createElement("section"),featureCard=document.createElement("div");featureCard.className="wb-p-setting-card";
    const claimCheck=document.createElement("input");claimCheck.type="checkbox";claimCheck.className="wb-p-switch";claimCheck.dataset.wbDailyClaim="1";claimCheck.setAttribute("role","switch");
    const claimRow=makeSurfaceRow("自动领取 Buddy 加油站免费积分","仅在主窗口显示唯一可领取的每日免费活动时尝试原生按钮，每个本地日最多一次；不会确认其他弹窗。",claimCheck);
    const claimNote=document.createElement("div");claimNote.className="wb-p-setting-caption";claimNote.style.cssText="padding:0 12px 10px;";claimNote.dataset.wbDailyClaimStatus="1";
    const syncDailyClaim=()=>{claimCheck.checked=buddyStationClaim.enabled();claimCheck.setAttribute("aria-checked",String(claimCheck.checked));claimCheck.disabled=isRestorePaused();const v=buddyStationClaim.status();if(claimNote.textContent!==v)claimNote.textContent=v;};
    claimCheck.onchange=()=>{buddyStationClaim.setEnabled(claimCheck.checked);syncDailyClaim();};
    pane.__syncBuddyStationClaim=syncDailyClaim;
    const replyCheck=document.createElement("input");replyCheck.type="checkbox";replyCheck.className="wb-p-switch";replyCheck.dataset.wbReplyModelAuthor="1";replyCheck.setAttribute("role","switch");
    const replyRow=makeSurfaceRow("回复作者显示模型名与图标","只使用此回复自己的模型信息；不确定的历史消息保留 WorkBuddy。",replyCheck);
    const syncReplyAuthor=()=>{replyCheck.checked=replyModelAuthorEnabled();replyCheck.setAttribute("aria-checked",String(replyCheck.checked));replyCheck.disabled=isRestorePaused();};
    replyCheck.onchange=()=>{setReplyModelAuthorEnabled(replyCheck.checked);syncReplyAuthor();};
    pane.__syncReplyAuthor=syncReplyAuthor;
    featureCard.append(replyRow,claimRow,claimNote);featureGroup.append(mkSectionTitle("功能"),featureCard);syncReplyAuthor();syncDailyClaim();
    // Small independent tab groups: no host UI classes or component state.
    const tabsByPage={
      skin:[["theme","主题",listGroup,...(data.fixedThemePolicy?[]:[addGroup]),autoThemeGroup],["wallpaper","壁纸",weGroup],["appearance","外观性能",...(data.fixedThemePolicy?[surfaceGroup]:[]),playbackGroup,...(data.fixedThemePolicy?[]:[tuneGroup]),restoreGroup],["update","更新工具",...(aboutGroup?[aboutGroup]:[]),devtoolsGroup]],
      custom:[["home","主页",personalGroup],["interface","界面",navGroup,toggleGroup,hiddenGroup],["features","功能",featureGroup]],
    };
    const tabBar=document.createElement("div");tabBar.className="wb-p-tabs";tabBar.setAttribute("role","tablist");tabBar.setAttribute("aria-label","设置分类");
    const hint=document.createElement("div");hint.className="wb-p-note";hint.dataset.wbAutoManualHint="1";
    hint.textContent="手动选择皮肤或壁纸会关闭自动换肤，修改规则可重新开启。";
    pane.append(tabBar,hint,body);
    body.append(skinPage,customPage);
    const tabKey="anonbuddySkinSettingsTabs";
    let memory={skin:"theme",custom:"home"};
    try{const old=JSON.parse(localStorage.getItem(tabKey)||"null");for(const page of Object.keys(tabsByPage))if(tabsByPage[page].some(row=>row[0]===old?.[page]))memory[page]=old[page];}catch{}
    const tabPanels=new Map(),scrolls=new Map();
    for(const [page,items] of Object.entries(tabsByPage)){
      for(const [key,label,...groups] of items){
        const section=document.createElement("section");section.className="wb-p-tab-panel";section.id=pluginPaneId+"-tab-"+key;section.dataset.wbTabPanel=key;section.setAttribute("role","tabpanel");section.setAttribute("aria-labelledby",pluginPaneId+"-tab-button-"+key);
        section.append(...groups);(page==="skin"?skinPage:customPage).append(section);tabPanels.set(key,section);
      }
    }
    let shownPage=null,shownTab=null;
    const chooseTab=(page,key,{focus=false}={})=>{
      if(shownTab)scrolls.set(shownTab,body.scrollTop);
      memory[page]=key;try{localStorage.setItem(tabKey,JSON.stringify(memory));}catch{}
      shownPage=page;shownTab=key;
      skinPage.hidden=page!=="skin";customPage.hidden=page!=="custom";
      for(const [id,section] of tabPanels)section.hidden=id!==key;
      for(const button of tabBar.querySelectorAll("button")){const on=button.dataset.wbSettingsTab===key;button.setAttribute("aria-selected",String(on));button.tabIndex=on?0:-1;}
      hint.hidden=page!=="skin"||!["theme","wallpaper"].includes(key);
      body.scrollTop=scrolls.get(key)||0;pane.dataset.wbTab=key;
      if(focus)tabBar.querySelector('[data-wb-settings-tab="'+key+'"]')?.focus();
    };
    const showPage=page=>{
      tabBar.replaceChildren();
      for(const [key,label] of tabsByPage[page]){
        const button=document.createElement("button");button.type="button";button.id=pluginPaneId+"-tab-button-"+key;button.className="wb-p-tab";button.dataset.wbSettingsTab=key;button.setAttribute("role","tab");button.setAttribute("aria-controls",pluginPaneId+"-tab-"+key);button.textContent=label;
        button.onclick=()=>chooseTab(page,key);
        button.onkeydown=e=>{
          const keys=tabsByPage[page].map(row=>row[0]);let i=keys.indexOf(key);
          if(e.key==="ArrowLeft")i=(i+keys.length-1)%keys.length;else if(e.key==="ArrowRight")i=(i+1)%keys.length;else if(e.key==="Home")i=0;else if(e.key==="End")i=keys.length-1;else return;
          e.preventDefault();chooseTab(page,keys[i],{focus:true});
        };
        tabBar.append(button);
      }
      chooseTab(page,memory[page]);
    };
    pane.__setSection=(section)=>{
      const page=section==="custom"?"custom":"skin";header.textContent=page==="custom"?"自定义页面":"皮肤";pane.dataset.wbSection=page;restoreBtn.hidden=page!=="skin";
      if(shownPage!==page)showPage(page);
    };
    pane.__setSection("skin");
    pane.__renderList = renderList;
    pane.__syncSelection = syncPaneSelection;
    return pane;
  };

