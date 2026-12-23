
  // 幂等收尾：apply 会被反复调用（启动 / 换主题 / 测试脚本），每次都 eval 一遍整段脚本。
  // 卸载上一个实例时只删 DOM 节点是不够的 —— 旧实例的 MutationObserver 和 1.5s setInterval
  // 还活着，会继续把主标题拆成逐字节点。结果就是 pause 时已经合并好的文本被旧实例
  // "拆回去"，看起来像 restore 完全失效（实测踩过：第一次 pause 有效，之后全部无效）。
  // 所以这里必须显式把上一个实例停掉，且顺序在创建新实例之前。
  try { window.__anonbuddySkin?.copy?.stop?.(); } catch {}
  try { window.__anonbuddySkin?.dispose?.(); } catch {}
  delete window.__anonbuddySkin;
  if(data.fixedThemePolicy)document.documentElement.dataset.anonbuddyFlat="1";else delete document.documentElement.dataset.anonbuddyFlat;

  // 用户主动选择暂停全部个性化：只记录开关，不清除任何用户配置。
  const RESTORE_PAUSED_KEY="anonbuddySkinRestorePaused";
  const isRestorePaused=()=>{try{return localStorage.getItem(RESTORE_PAUSED_KEY)==="1";}catch{return false;}};
  let style = document.getElementById(data.styleId);
  if (!style) {
    style = document.createElement("style");
    style.id = data.styleId;
    document.head.appendChild(style);
  }

  document.getElementById(data.menuId)?.remove();
  const root = document.createElement("div");
  root.id = data.menuId;
  root.style.cssText = "position:fixed;z-index:2147483000;font:500 13px/1.4 system-ui;user-select:none;";

  const button = document.createElement("button");
  button.type = "button";
  button.title = "AnonBuddy Skin\uff08\u53ef\u62d6\u52a8\uff09";
  // Lucide 0.468.0 palette，离线内联矢量图，不加载远程字体、图片或 CDN。
  const makePaletteIcon = (size, source=data.paletteSvg) => {
    const svg = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
    const icon = document.importNode(svg, true);
    icon.setAttribute("width", String(size));
    icon.setAttribute("height", String(size));
    icon.setAttribute("aria-hidden", "true");
    icon.style.cssText = "display:block;flex:none;";
    return icon;
  };
  const buttonBase = "display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:1px solid rgba(0,0,0,.18);background:rgba(255,255,255,.92);color:#17344f;box-shadow:0 3px 12px rgba(0,0,0,.24);cursor:grab;line-height:1;padding:0;touch-action:none;";
  button.style.cssText = buttonBase;
  button.appendChild(makePaletteIcon(20));
  button.setAttribute("aria-label", "皮肤");

  const panel = document.createElement("div");
  panel.style.cssText = "display:none;position:absolute;top:46px;right:0;min-width:200px;max-height:min(72vh,560px);overflow-y:auto;overscroll-behavior:contain;padding:6px;border-radius:12px;border:1px solid rgba(0,0,0,.1);background:rgba(255,255,255,.94);backdrop-filter:blur(16px);box-shadow:0 10px 30px rgba(0,0,0,.18);color:#17344f;";

  if(data.fixedThemePolicy){panel.style.backdropFilter="none";panel.style.background="#fff";}
  const rows = new Map();
  const paint = (id) => {
    if(data.fixedThemePolicy)id=(document.documentElement.dataset.anonbuddySkin==="codex-minimal"||document.documentElement.dataset.anonbuddyLayout==="codex-minimal")?"codex-minimal":null;
    for (const [rowId, row] of rows) {
      row.style.background = rowId === id ? "rgba(36,201,215,.16)" : "transparent";
      row.style.fontWeight = rowId === id ? "700" : "500";
    }
  };
