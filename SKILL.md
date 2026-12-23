---
name: anonbuddy-skin
description: >-
  Windows WorkBuddy 桌面端换肤（本机 CDP 注入）。当用户要求安装或使用
  SodaCodeSave/anonbuddy-skin、切换原生或 Codex 简约主题、Wallpaper Engine
  壁纸、调整个性化或还原 WorkBuddy 时使用。不要修改 app.asar、应用签名或
  官方安装目录；不适用于网页版和 macOS。
---

# AnonBuddy Skin

通过本机 CDP 注入 CSS 与 JavaScript。先明确要操作的 WorkBuddy 国内版或国际版，再按下面步骤安装；不要使用旧 Release，当前 Fork 以 main 的完整提交哈希作为版本。

## 前置检查

- Windows 10/11 和 WorkBuddy 桌面端。当前源码要求 Node.js 20+；安装包优先使用 WorkBuddy 自带的 Node。
- 使用 `Get-Process | Where-Object { $_.ProcessName -like '*WorkBuddy*' } | Select-Object -Unique ProcessName` 判断正在运行的版本。没有运行进程不代表未安装，也可使用仓库的 `node scripts/find-workbuddy.mjs` 查找。
- 需要以调试端口启动，先提醒用户保存 WorkBuddy 中未保存的工作；若宿主仍以普通方式运行，请让用户从托盘退出，不要强杀受保护的进程。

| 版本 | 主程序 | 默认 CDP 端口 | 安装包后缀 |
|:---|:---|:---:|:---|
| 国内版 | WorkBuddy.exe | 9334 | -cn.zip |
| 国际版 | WorkBuddyAI.exe | 9333 | -intl.zip |

两版都安装时明确用户要操作哪一版。`--prefer` 是软偏好，仅安装另一版时会回退；不要误将另一版当作所选版本。

## 安装与验证

1. 从 GitHub 克隆官方 Fork 的 main，检查 `git rev-parse HEAD` 和工作区状态。使用干净源码，不要下载旧 Release 安装包。

   ```powershell
   git clone https://github.com/SodaCodeSave/anonbuddy-skin.git
   cd anonbuddy-skin
   git rev-parse HEAD
   git status --short
   ```

2. 临时从源码启动（不绑定日常启动入口）：

   ```powershell
   node scripts/launch-and-skin.mjs --prefer cn
   # 国际版改为 --prefer intl
   ```

   或从干净源码构建安装包：

   ```powershell
   node packaging/build-package.mjs --edition cn
   # 国际版 --edition intl；省略 --edition 则构建两版
   ```

   `dist/chihayaanon-skin-<完整提交哈希>-cn.zip`（或 intl）解压至固定目录。安装包包含 `一键换肤.bat` / `一键换肤.vbs`，会在启动时绑定快捷方式、开始菜单和开机自启。在执行会改动这些入口的包内启动器之前，先用 `scripts/setup-autoskin.ps1 -ListOnly -Prefer cn` 检查、展示变更并确认；已有授权后才执行真正的绑定。未获得绑定授权则使用源码临时启动。

   工作区不干净时打包器可能回退 package.json 版本；不要将这种包宣称为已验证的固定提交构建。

3. 已运行且存在对应 CDP 端口时，可直接注入：

   ```powershell
   node src/cli.mjs apply --theme last --port 9334
   # 国际版端口改为 9333
   ```

   如找不到应用，运行 `node scripts/find-workbuddy.mjs`。非标准安装位置可设置 `WORKBUDDY_EXE` 指向实际 exe（用户环境变量仅影响新打开的终端）。

4. 验证状态，不把启动命令执行成功当作注入成功：

   ```powershell
   node src/cli.mjs doctor
   node src/cli.mjs status --port 9334
   node --check src/cli.mjs
   ```

   对应国际版用 9333。以目标 renderer 返回 `installed: true`、`menu: true` 为准，检查版本、提交与实际目录。如命令失败，保留现状并报告实情。

## 选择主题和个性化

- 「皮肤 → 主题」只有原生界面（`__native__`）、Codex 简约（`codex-minimal`）。不要再用旧主题 ID 或 CLI create，不生成新主题文件。旧用户数据保留。
- `node src/cli.mjs list` 列出可选主题；`apply --theme codex-minimal` 或 `--theme last`。指定准确端口。
- 「皮肤 → 壁纸」可选择本机 Wallpaper Engine 动态/静态壁纸，独立叠加到当前布局；选择关闭壁纸不会关闭 Codex。
- 「皮肤 → 外观性能」选择聊天页、侧栏、顶栏显示壁纸及独立材质、颜色浓度、模糊、文字深浅。输入框可使用实色、遮罩、单层毛玻璃或纯透明；旧液态玻璃与自动调优面板已移除。
- 「自动换肤」按系统深浅色或本机时间安排原生、Codex 或本机壁纸，手动选择会暂停自动规则。
- 「自定义页面 → 主页」修改欢迎语、应用名称、图文 Logo 和 Buddy 形象；「界面」管理入口、悬浮按钮及元素隐藏；「功能」设置回复作者模型显示及用户明确开启的免费积分领取。
- 不使用带 UI 的截图当作壁纸，不重新分发创意工坊素材。

## 更新

「皮肤 → 更新工具 → 插件更新」先检查 main 并核对完整提交哈希，再经用户确认安装固定提交归档。更新会校验 Git tree 与全部 blob 哈希，在新目录构建，不覆盖旧安装及已有配置。完成后按提示切换新版或启动新目录。

更新失败先看具体请求阶段；可设置代理或受支持的 HTTPS 镜像下载归档。GitHub 官方 API 的提交/tree 核验仍需成功，不能关闭证书或文件校验，也不要执行不明镜像脚本。

## 启动入口与还原

绑定之前先预览：

```powershell
.\scripts\setup-autoskin.ps1 -ListOnly -Prefer cn
# 用户确认允许绑定后
.\scripts\setup-autoskin.ps1 -Prefer cn
# 从原始备份撤销
.\scripts\setup-autoskin.ps1 -Undo
```

皮肤的 UI「一键还原原生界面」会暂停个性化但保留设置，用户可再次恢复。CLI `node src/cli.mjs pause --port 9334` 尝试移除当前注入样式和菜单；后台守护可能补注入。彻底停用时从托盘退出并撤销启动入口绑定，正常启动 WorkBuddy。

## 注意事项

- CDP 端口绑定本机回环，但同用户的其他进程可访问；不要运行来源不明的本地程序。
- 注入寿命随 renderer 结束；手动裸启动后需重新启用。不要绕过宿主的图灵盾或权限，不改官方文件。
- 主页错位时可通过「皮肤 → 更新工具 → 开发工具 → 导出布局诊断」输出有限布局信息到用户的 Downloads 目录；先检查文件，未经用户同意不发送。开发控制台入口只打开本地 inspector 或浏览器 inspect 列表。
- 给用户报告实测结果：实际主题、应用版本、提交、目标端口以及 status；没有真实 Windows/CDP 验证时明确说明，不声称安装已验证。

## 资源

- `src/cli.mjs`：list / apply / status / pause / doctor / we。
- `src/injector.mjs`、`src/skin-menu.mjs`、`src/inject/`：renderer 注入与设置交互。
- `scripts/launch-and-skin.mjs`、`scripts/find-workbuddy.mjs`：启动和定位。
- `scripts/skin-guard.mjs`、`src/skin-guard.mjs`：新窗口补注入；`src/active-state.mjs` 记录激活状态。
- `src/commit-update.mjs`、`src/github-http.mjs`：提交检查、归档与网络。
- `packaging/build-package.mjs`：按完整 commit 构建两种安装包。
- `README.md`：安装与当前功能说明。
