# Buddy 形象个性化

在 WorkBuddy → 设置 → 外观设置 → 自定义页面 → Buddy 形象，点「导入图片」选择本机合法图片，校验成功后立即保存并自动替换主页输入框右上角 Buddy。无需定位、确认、预览操作或再次点击应用；页面内小图仅用于显示已保存的图片。

恢复默认会移除本地图片及旧版定位兼容记录，恢复宿主视觉。旧版已确认的安全定位签名可以作为兼容提示使用，旧版未完成定位请求会被丢弃，不再出现弹层。如果主页还未打开，图片先保存在本地，回到主页后自动识别；如果位置不明确、候选有多个或者原布局可能变化，保留原生，并在设置里显示情况。

- 支持 PNG、JPEG、WebP，每张不超过 8 MiB，宽高不超过 4096 px，像素不超过 16 Mi。先校验实际文件头和尺寸，再解码；不支持 SVG、HTML 或外部 URL。
- 本地 canvas 等比处理到最长边 512 px 以内，保留透明度，储存上限 512 KiB（含 Data URL），固定使用 contain，不改变原输入框尺寸或裁切图片。动画图片只取静态画面；保留宿主容器自身运动，不能复制原 Buddy 的内部动画。
- 图片保存在本地 renderer localStorage，类似其他自定义设置，跨同源窗口同步。不访问网络、不上传、不写 WorkBuddy 安装目录、不修改原生事件。存储失败时不覆盖已有图片。
- 只在原生 .wb-home-input-slot、.cr-input-container 内或首页输入框紧邻位置明确识别专属 Buddy 视觉容器。未识别时不会替换用户头像、会话内容、设置或其他控件；无需卸载即可恢复默认。
- 上游 WorkBuddy 5.5.2 截图 docs/images/preview-main.png 展示了输入框上方黑色猫耳 Buddy，但未包含实际 DOM 类名。当前布局与替换、跨窗、重启以及未知类名自动识别、直接图片 / Canvas 及 CSS 背景精灵均在 Chromium 独立 fixture 验证，未在真实 Windows 宿主实测。候选 Buddy 类名是保守适配，不保证覆盖每个版本。
- 如导入后主窗口无变化，可在主窗口开发者控制台运行 window.__anonbuddySkin.settings.buddyDiagnostic()，将返回的匹配数量、输入框数量、旧定位兼容状态、候选类名/标签及相对窗口矩形提供给维护者。诊断不读取图片 URL、账号、原生字段值或会话内容。

测试：使用 Python Playwright、Pillow 和 Chromium 运行 scripts/test-buddy-fixture.py、scripts/test-buddy-picker-fixture.py（后者已改为自动识别兼容回归，验证旧定位 UI 不存在）。
