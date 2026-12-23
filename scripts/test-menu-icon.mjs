// 回归测试：换肤插件的图标（离线 Lucide SVG）
// 用法：node scripts/test-menu-icon.mjs [port]
// 内联 SVG；不读取图标素材图片。
// 素材要求：正方形、主体居中（按钮是 38×38 圆形，图片按 cover 裁切）。
import { createHarness } from "./_harness.mjs";
const t = await createHarness({name:"test-menu-icon"});

const { session } = t;

const info = await session.evaluate(`(() => {
  const btn = document.querySelector("#anonbuddy-skin-menu > button");
  if (!btn) return null;
  const cs = getComputedStyle(btn);
  const b = btn.getBoundingClientRect();
  return {
    hasImage: cs.backgroundImage.startsWith("url("),
    hasSvg: Boolean(btn.querySelector("svg > path")),
    imageHead: cs.backgroundImage.slice(0, 40),
    text: btn.textContent,
    w: Math.round(b.width), h: Math.round(b.height),
    radius: cs.borderRadius,
    draggable: cs.cursor,
  };
})()`);

if (!info) {
  t.check("图标按钮存在", false, "找不到 #anonbuddy-skin-menu > button");
} else {
  t.check("图标按钮存在且为 38×38 圆形", info.w === 38 && info.h === 38 && info.radius === "50%", `${info.w}×${info.h} ${info.radius}`);
  t.check("采用离线内联 SVG，不使用背景图片", info.hasSvg && !info.hasImage && info.text === "", JSON.stringify(info));
  t.check("图标仍可拖动", info.draggable === "grab", info.draggable);
}

await t.finish();
