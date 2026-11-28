# dsh-wallpaper

把 **本机 Wallpaper Engine** 的视频壁纸（或内置渐变）铺在 DeepSeek Harness 窗口背景上，并为启动加入一段黑白极简的三段式启动动画。原有按键、面板与功能全部保留。

> 本项目是第三方插件，与 DeepSeek 官方无关；启动动画使用自有文案（`视觉层` / `DSH VISUAL LAYER`），不包含任何厂商 logo 或商标素材。

## 平台前提（先看这个）

| 能力 | 前提 |
|---|---|
| 视频壁纸 | **Windows** + Steam + 已安装 Wallpaper Engine（读取的是**安装者本机**的库） |
| 渐变背景 / 启动动画 / 音效 | 任意平台，无额外依赖 |
| `dsh web` | 扫描发生在 Host 所在机器；远程访问别人的 DSH 会看到**对方的**壁纸库 |
| macOS / Linux | 只有渐变与启动动画（Wallpaper Engine 不支持这些平台） |


## 功能

- **本机壁纸**：只读扫描 Steam 的 `workshop/content/431960`（创意工坊）、`wallpaper_engine/projects/myprojects`、`projects/defaultprojects`，只列出 Video 类型条目，带封面缩略图。
- **流式播放**：选中后通过 loopback 路由以字节区间（Range）方式播放，`<video>` 可正常拖进度，7 GB 的片子也能放。
- **渐变兜底**：不依赖本机文件，永远可用。
- **面板玻璃化**：通过主题令牌让底色透明、面板半透明、侧边栏单独可调。
- **启动动画**：黑（暗场）→ 白（圆环校验）→ WELCOME 三段，配 Web Audio 合成的科幻音效；期间隐藏应用界面，结束后淡出到壁纸。
- **诊断**：浏览器半会把渲染结果回报给 Host，`GET /dsh-wallpaper/status` 可读，便于无浏览器环境下验证。

## 安装

**最省事：把这句话发给任何带 `plugin_manager` 工具的 DSH agent：**

> 装这个 DSH 插件：`git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#3b145aca3f546e7eaefd5330165891c1c137626f`

英文版、含失败兜底的完整说明见 [INSTALL.md](INSTALL.md)。

手动安装：

```bash
# 1. 固定到某个提交（推荐，DSH 会把它识别为可更新的 Git 安装）
dsh plugin --profile desktop add "git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#3b145aca3f546e7eaefd5330165891c1c137626f"

# 2. 插件市场（添加本仓库的索引源后，在 Discover 里点安装）
#    https://tilc-loxy.github.io/dsh-wallpaper/index.json

# 3. 本地目录（开发用，link 方式）
dsh plugin --profile desktop add "D:/path/to/dsh-wallpaper"
```

装完在 **插件 → Installed → 壁纸** 里启用；设置区在插件详情页的描述下方。

### 插件市场索引

`index.json` 是本仓库的 format-1 市场索引，用 `node scripts/make-index.mjs` 生成（自动填入当前提交与内联图标），已通过 DSH 自带的 `parseMarketIndex` 校验。托管到 GitHub Pages 后，在 **插件 → Discover → 添加索引源** 里填：

```text
https://tilc-loxy.github.io/dsh-wallpaper/index.json
```

索引必须直接返回 200（不跟随重定向），GitHub Pages 满足这个要求。

## 使用

| 控件 | 作用 |
|---|---|
| 渐变预设 | 不依赖本机文件的兜底背景 |
| 视频网格 | 本机 Wallpaper Engine 的可播放条目 |
| 壁纸暗化 | 叠在壁纸上的黑色遮罩强度 |
| 面板不透明度 | 卡片/输入框等面板（默认 62%） |
| 侧边栏不透明度 | 左右侧栏（默认 35%） |
| 启动动画 / 音效 / 忽略减少动效 / 预览 | 启动序列相关 |

系统开启「减少动效」时，启动动画默认仍然播放（可用「忽略减少动效」关闭）。

## 隐私与成本

不上传、不下载、无遥测、不请求任何模型。视频与封面字节只在 `127.0.0.1` 上从你的磁盘流到你的窗口，**不消耗 token，也不产生外部流量**。

## 更新

DSH 能不能自动发现新版本，取决于用户当初的安装方式：

| 安装方式 | 能否发现新版本 | 升级动作 |
|---|---|---|
| 市场索引（Discover 安装） | ✅ 卡片显示 **Update available** | 点一次 **Update** |
| GitHub 直装（`git+…#sha`） | ⚠️ 只有索引里列出新版本时才会提示 | 一键 Update，或手动重装 |
| npm 安装 | ✅ 插件页 **Versions** 区自动检查注册表 | 点 **Update** |
| 本地目录（`link:`） | ❌ 无更新概念 | 无（跟随工作区） |

没有索引、也还没发 npm 时，用户只能手动重装：

```cmd
dsh plugin --profile desktop remove dsh-wallpaper
dsh plugin --profile desktop add "git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#<新SHA>"
```

**升级不会丢设置**：壁纸选择、滑块、启动动画/音效开关、自定义视频与图片都存在浏览器（`localStorage` + `IndexedDB`），替换包甚至卸载重装都保留。

### 发版 checklist（维护者）

```cmd
rem ① 先把功能改动提交掉
git add -A
git commit -m "feat: ..."

rem ② 升版本 + 自动提交 + 打 tag（patch / minor / major）
node scripts\release.mjs minor "这次改了什么"

rem ③ 推送代码与 tag
git push
git push origin v0.2.0

rem ④ 刷新市场索引（钉住刚才那个提交），再提交
node scripts\make-index.mjs
git add index.json
git commit -m "chore: refresh market index"
git push
```

**第 ④ 步不能省**：索引里钉的是提交 SHA，不重跑的话市场里的"更新"仍指向旧版本，用户永远收不到提示。

## 兼容性

见 [COMPATIBILITY.md](COMPATIBILITY.md)。插件**故意不声明 `engines.dsh`**：DSH 走 nightly 的 RC 频道，semver 的预发布规则会让任何范围在下一个 `0.2.3-rc.1` 上失效，从而让插件在自动更新后被直接禁用。取而代之的是运行期自检与版本日志（`[wallpaper] v0.1.0 ready · desktop`），以及 `GET /dsh-wallpaper/status` 的渲染诊断。

## 已知限制

- 只支持 Wallpaper Engine **Video** 类型；Scene（`scene.pkg`）与 Web（`index.html`）无法播放（渲染器是 WPE 私有的）。
- 创意工坊条目不会被复制或分发；使用范围以 Steam 创意工坊协议与条目作者许可为准。
- 视频静音；窗口失焦不会自动暂停（后续版本）。
- 启动动画只在窗口显示后生效——桌面端窗口在页面加载完成后才显示，所以它看起来就是开机第一帧，但它无法覆盖窗口出现之前的那段。
- 桌面端 **F5 不会刷新页面**，验证启动动画请完全退出并重开 DSH，或用设置页的「预览启动动画」。

## 发布流程（维护者）

```bash
# 首次
git init -b main
git add .
git commit -m "feat: wallpaper plugin 0.1.0"
git remote add origin https://github.com/Tilc-Loxy/dsh-wallpaper.git
git push -u origin main
git tag v0.1.0 && git push origin v0.1.0

# 之后每次内容更新
# 1) 改代码 → 2) 更新 CHANGELOG.md 与 package.json version
# 3) 在独立 profile 里实测 → 4) 提交、打 tag、推送
git tag v0.2.0 && git push origin v0.2.0

# 5) 重新生成市场索引并提交（索引会钉住上一步的提交）
node scripts/make-index.mjs
git add index.json && git commit -m "chore: refresh market index"
```

发 GitHub Release 时把**完整 40 位提交 SHA** 写进说明，用户就能用固定 SHA 安装，并且 DSH 会把它识别为可更新的 Git 安装。npm 发布用 `npm publish --access public`（发布前确认包名未被占用）。

### 冒烟测试（推送后第一件事）

```powershell
# 1. 用真实 GitHub 源安装（先卸掉本地 link 安装）
dsh plugin --profile desktop remove dsh-wallpaper
dsh plugin --profile desktop add "git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#<SHA>"

# 2. 确认三件事：插件出现在 Installed、设置页有四个开关、启动动画能预览
# 3. 换回开发副本（可选）
dsh plugin --profile desktop remove dsh-wallpaper
dsh plugin --profile desktop add "D:/path/to/dsh-wallpaper"
```

更干净的验证是新建一个空 profile（`dsh plugin --profile smoke add ...`），在自己的日常 profile 上不做任何改动。

## 商标说明

启动动画的文字锁排使用自有文案 `视觉层` / `DSH VISUAL LAYER`，**不包含任何厂商 logo、中文名或商标素材**；`DeepSeek Harness` 仅作为兼容性描述出现在文案与 README 中（指名性使用）。想换成自己的名字，改 `client.js` 顶部的 `BOOT_CN` / `BOOT_EN` 两个常量即可。本仓库也不分发任何壁纸文件。

## License

MIT，见 [LICENSE](LICENSE)。
