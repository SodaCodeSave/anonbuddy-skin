<div align="center">

<img src="docs/images/icon.png" width="120" alt="AnonBuddy Skin">

# AnonBuddy Skin

**为 Windows 版 WorkBuddy 添加 Codex 简约界面、本机动态壁纸与个性化设置。**

[![License: MIT](https://img.shields.io/badge/license-MIT-e09c84?style=flat-square)](LICENSE)
![Platform: Windows](https://img.shields.io/badge/platform-Windows-e09c84?style=flat-square)
![WorkBuddy](https://img.shields.io/badge/WorkBuddy-国内版%20%7C%20国际版-e09c84?style=flat-square)

[快速安装](#快速安装) · [主题与壁纸](#主题与壁纸) · [个性化](#个性化) · [更新与还原](#更新与还原) · [常见问题](#常见问题)

</div>

<img src="docs/images/preview-scene.gif" width="820" alt="Wallpaper Engine 场景壁纸在 WorkBuddy 里实时渲染">

上图为场景壁纸渲染示例（旧版界面实录）。当前版本保留原生与 Codex 两种主题，动态壁纸可以独立叠加。

## 功能

- **双主题**：原生界面、Codex 简约；不再创建、重命名或切换旧自定义主题。
- **Wallpaper Engine**：自动发现 Steam 壁纸库，也支持手动目录；可播放视频和实时渲染场景。
- **独立材质**：对话页、侧栏、顶栏的壁纸显示范围独立控制；输入框可选实色、遮罩、毛玻璃、纯透明。
- **主页与导航**：改应用名称、图文 Logo、分时欢迎语和 Buddy 形象；按需隐藏界面入口或指定元素。
- **自动换肤与性能**：跟随系统深/浅色或设定时间，支持场景帧率上限、音量、播放状态联动。
- **提交更新**：直接核对 GitHub main 的完整提交哈希，不依赖 Release。
- **一键还原**：恢复原生外观，保留个性化配置；可独立撤销启动快捷方式绑定。

## 快速安装

此仓库是 [原项目 2939332182/anonbuddy-skin](https://github.com/2939332182/anonbuddy-skin) 的个人 Fork。当前 Fork 以 main 的提交哈希为版本，不再发布新版 Release 安装包。

### 构建安装包

需要 Windows 10/11、WorkBuddy 桌面端；从源码打包需 Git 和 Node.js 20+。

```powershell
git clone https://github.com/SodaCodeSave/anonbuddy-skin.git
cd anonbuddy-skin
node packaging/build-package.mjs
```

在 `dist/` 获取对应安装 ZIP。干净 Git 工作区默认以完整提交哈希命名安装包，并写入构建提交标记；可用 `--edition cn` 或 `--edition intl` 只构建一个版本。

| 版本 | 安装包后缀 | 主程序 | 默认 CDP 端口 |
|:---|:---|:---|:---:|
| 国际版（workbuddy.ai） | `-intl.zip` | `WorkBuddyAI.exe` | 9333 |
| 国内版（workbuddy.cn） | `-cn.zip` | `WorkBuddy.exe` | 9334 |

解压到固定目录。先保存 WorkBuddy 中的工作，必要时从托盘选择「退出」；首次双击 `一键换肤.bat` 查看安装过程，之后可使用 `一键换肤.vbs` 静默启动。

安装包会检测 WorkBuddy 安装路径，优先使用应用自带 Node。两个版本同时安装时，选择对应安装包；仅安装一个版本时启动器可回退到实际安装的版本。

> 首次启动会以调试端口启动 WorkBuddy，并备份、绑定桌面快捷方式、开始菜单和开机自启。若只想临时使用、不改启动入口，请走下方源码启动命令。

### 从源码运行

```powershell
node scripts/launch-and-skin.mjs --prefer cn
# 国际版用 --prefer intl
node src/cli.mjs doctor
node src/cli.mjs status
```

已带调试端口启动时也可直接执行 `node src/cli.mjs apply --theme last --port 9334`（国际版用 9333）。用对应端口检查状态（国内版 `node src/cli.mjs status --port 9334`，国际版 9333）。确认 `installed: true`、`menu: true` 后即可打开皮肤设置。

如果希望把日常启动入口绑定到插件，先用 `scripts/setup-autoskin.ps1 -ListOnly -Prefer cn` 预览变更，再运行对应设置命令。

### 让 AI 帮你安装

```text
请从 https://github.com/SodaCodeSave/anonbuddy-skin 的 main 克隆源码，
读 SKILL.md，核对提交哈希与 WorkBuddy 国内/国际版。用源码启动或构建对应
安装包，不要下载旧 Release。先提醒我保存工作，若需绑定启动入口先展示变更，
完成后用 CLI status 检查 installed 和 menu；不要修改 app.asar。
```

## 主题与壁纸

设置 → 皮肤 → 主题中只有两张 4:3 图标卡片：

| 主题 | ID | 说明 |
|:---|:---|:---|
| 原生界面 | `__native__` | 保留 WorkBuddy 原生布局 |
| Codex 简约 | `codex-minimal` | 浅灰蓝侧栏、居中正体欢迎语、底部输入框 |

主题卡片采用 LobeHub 的离线单色 SVG。原有自定义主题文件与数据不会删除，但不再列出或新建；旧选项回落原生布局。Codex 主题不复制 Codex 的项目、账户或功能，保留 WorkBuddy 的原生编辑、上传、权限、模型选择及发送行为。

在 「皮肤 → 壁纸」管理 Wallpaper Engine 内容，选择壁纸不会改变当前原生/Codex 布局。「关闭壁纸」仅移除壁纸。壁纸卡片可点击应用，支持评级筛选、分页、手动文件夹和壁纸音量控制。

| 类型 | 支持方式 |
|:---|:---|
| 视频 `mp4/webm` | 本机视频播放 |
| 场景 `scene.pkg` | WebWallGL 实时渲染；失败时尝试静态贴图、预览图或取色渐变 |
| 网页 `files/index.html` | 使用创意工坊预览图，不执行网页壁纸 |

场景复杂度及硬件会影响流畅度；在「外观性能」可设置 WebWallGL 场景帧率上限（最高 240 FPS），不改变视频的原始帧率。壁纸引用本地路径，不上传文件。创意工坊内容版权归原作者，请勿打包再分发。

## 个性化

插件在 WorkBuddy 设置内提供两个独立页面「皮肤」「自定义页面」。各页使用独立组件和离线 SVG 图标。

### 皮肤 → 外观性能

- **壁纸显示范围**：聊天区、侧栏、顶栏分别开关，未开启的区域保留实色。聊天区默认显示壁纸，默认深色遮罩、浅色正文。
- **聊天区**：可调遮罩颜色、浓度和文字深浅。
- **侧栏、顶栏**：开启显示壁纸后，分别选择遮罩、单层毛玻璃或纯透明；遮罩色、透明度、模糊半径独立调整。
- **输入框**：可选实色、半透明遮罩、单层毛玻璃或纯透明。支持自定义遮罩色、浓度、模糊半径及自动/浅/深文字。纯透明保留细边框与文字阴影。
- **壁纸播放与性能**：控制场景帧率、音量及播放联动。

旧液态玻璃、高光、全局壁纸模糊和自动调优面板已不再提供。新毛玻璃使用单层背景滤镜，开启遮罩或毛玻璃时不保留装饰白边框。

### 自定义页面 → 主页 / 界面 / 功能

- **主页文字**：自定义应用名称和欢迎标题；支持按早晨、中午、晚上、深夜设置不同欢迎语，可选显示 WorkBuddy 图文 Logo。
- **Buddy 形象**：导入本地 PNG、JPEG、WebP 后自动应用到识别出的主页输入框 Buddy，等比缩放、保留透明背景；未识别的宿主版本不强行替换。见 [Buddy 兼容说明](docs/BUDDY-IMAGE.md)。
- **界面精简**：单独隐藏助理、专家技能连接器（一个入口）、资料库、发现、定时任务、发现应用；也可关闭悬浮按钮。
- **隐藏元素**：可添加精确 CSS ID、类名或受支持的 data 属性选择器（最多 50 条）。可单独或全部恢复，不删除数据，避开设置和关键控件。
- **回复作者**：可将回复作者替换为该回复自己的模型名与图标；不能确认的历史消息仍显示 WorkBuddy。
- **每日免费积分**：默认不自动领取。用户开启后，仅在主窗口找到唯一且可用的「Buddy 加油站」原生按钮时尝试，每本地日最多一次；不操作充值、订阅或其他弹窗。

自动换肤在「皮肤 → 主题」设置。可按系统深浅色或本地时间切换原生、Codex 或本机壁纸；手动切换会关闭自动规则。详情见 [自动换肤与分时欢迎语](docs/AUTOMATIC-THEME.md)。

## 更新与还原

### 提交更新

在「皮肤 → 更新工具 → 插件更新」检查 main，核对显示的完整提交哈希后再安装。

更新下载固定提交 ZIP，校验 Git tree 及每个 blob 哈希，在新目录构建，不覆盖旧安装及已有配置；若确认前 main 有变化，需重新检查。完成后按提示「切换到新版本」或启动新目录内的一键换肤脚本，确认新版日志、提交和实际安装目录一致。

可设置更新代理（HTTP/HTTPS/SOCKS5）或可选公网 HTTPS 镜像（例如 `https://你的镜像域名/{url}`，须换成实际支持固定提交 archive ZIP 的镜像）。默认使用官方源；镜像只下载归档，提交与 tree 仍从 GitHub 官方 API 核实。无可用网络时更新失败并保留旧安装。

### 一键还原与撤销启动绑定

- 「皮肤 → 外观性能 → 一键还原原生界面」：暂停个性化，恢复原生布局、壁纸、标题、Buddy、导航与悬浮按钮；保留保存的数据，之后点击恢复个性化可再次应用。
- CLI 尝试移除当前 renderer 中的注入样式和菜单：`node src/cli.mjs pause --port 9334`（国际版 9333）；后台守护可能重新注入，要彻底退出请从托盘退出 WorkBuddy 并撤销启动入口绑定。
- 安装包的 `一键还原.bat` 或以下脚本可撤销启动入口绑定，使用原始快捷方式。执行前确认当前版本及备份。

```powershell
.\scripts\setup-autoskin.ps1 -ListOnly -Prefer cn
.\scripts\setup-autoskin.ps1 -Undo -Prefer cn
```

CDP 注入随渲染进程结束失效，手动裸启动不会带皮肤；需要再次运行启动器。

## 常见问题

- **找不到 WorkBuddy**：执行 `node scripts/find-workbuddy.mjs` 检查候选目录，也可设置用户环境变量 `WORKBUDDY_EXE` 指向实际 exe。
- **启动没生效**：用 `node src/cli.mjs doctor` 和 `status` 检查正确版本的端口；若 WorkBuddy 正在裸启动运行，手动从托盘退出后重新运行启动器。
- **场景壁纸不动**：检查 Wallpaper Engine 目录、场景文件及性能设置；实时渲染失败会尝试降级。
- **更新连不上**：在「更新工具」检查更新服务、GitHub 网络、代理或镜像配置；守护未运行则重新启动。
- **界面错位**：在新建任务主页复现问题后，进入「皮肤 → 更新工具 → 开发工具 → 导出布局诊断」。文件保存在 `Downloads/AnonBuddySkin-Diagnostics`，只有有限的布局属性和控件层级，不自动上传；先检查再自行分享。
- **开发控制台**：同一处「打开主页面开发控制台」会尝试打开本地 inspector 或浏览器自带 inspect 页面，以实际提示为准。

## 原理与边界

通过本机 Chromium DevTools Protocol 向 WorkBuddy 渲染进程注入 CSS 与 JavaScript。不改 `app.asar`、安装目录或应用签名。CDP 和更新服务绑定本机回环（更新端口为 CDP + 1000），同一用户下其他本地程序可能连接 CDP，使用期间请勿运行不可信软件。

启动器会按明确的 exe 匹配启动入口并保留备份；如需要退出 WorkBuddy，使用托盘菜单，不要强杀受保护的宿主进程。实际界面受 WorkBuddy 版本与设备影响，未知控件定位不确定时保持原样。本文描述仓库功能，不把离线 DOM 测试当作 Windows 实机验证。

## 开发

```powershell
node --check src/cli.mjs
npm run test:static
node scripts/run-tests.mjs --list
node packaging/build-package.mjs --edition cn
```

`test:core`、`test:ui` 等部分套件需要真实 WorkBuddy/CDP 环境。详见 [架构说明](docs/ARCHITECTURE.md)。

## 出处与许可

本项目源于 [WorkBuddy Skin Studio · WorkBuddy 换肤工作室 / anonbuddy-skin](https://github.com/2939332182/anonbuddy-skin)：CDP 注入架构、设计变量与设置菜单来自上游。Fork 在此基础上添加界面精简、Codex 布局、独立壁纸及材质与提交更新等功能。

- **RePKG**（MIT）：场景壁纸解包；第三方依赖许可见 [THIRD-PARTY-NOTICES](tools/repkg/THIRD-PARTY-NOTICES.txt)。
- **WebWallGL**（MIT，oneincase）：本机场景壁纸渲染器。
- **LobeHub Lobe Icons**（MIT）：[WorkBuddy、Codex 和 WorkBuddy 字标](vendor/lobehub/README.md)。
- **Lucide**（ISC / Feather MIT）：[设置及菜单 SVG 图标](vendor/lucide/README.md)。

代码以 [MIT](LICENSE) 开源。本项目与腾讯及 WorkBuddy 官方产品无隶属关系；名称、商标归权利人所有，内置旧主题背景及预览素材版权归各自作者，仅作展示，若需移除可开 issue。
