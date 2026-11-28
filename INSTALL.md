# 安装 / Install

`dsh-wallpaper` 是一个 DSH 插件 bundle（含 Host + 浏览器两半），不需要本地构建。

## 一句话（复制给 AI 工具）

**中文（推荐）**

> 用 plugin_manager 工具的 install_bundle 安装这个 spec：`git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#62a1e41f31dcf9e8780df889f032b7f2f5d1408d` —— 它是 DSH 插件 bundle。装完确认返回的 `application` 是 `applied`，然后告诉我它在插件页的位置、以及四个开关（启动动画 / 音效 / 忽略减少动效 / 预览）在哪。

**English**

> Install this DSH plugin bundle with the `plugin_manager` tool, action `install_bundle`, spec `git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#62a1e41f31dcf9e8780df889f032b7f2f5d1408d`. Confirm the result's `application` is `applied`, then tell me where it appears in the Plugins page and where the four switches are.

**更短的版本**

> 装这个 DSH 插件：`git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#62a1e41f31dcf9e8780df889f032b7f2f5d1408d`

## 对方需要什么

- 一个带 `plugin_manager` 工具的 session（Standard 或 Creator 预设都有）；
- 安装时会弹一次权限确认，允许即可（插件代码会以他的用户权限运行）；
- 装完在 **插件 → Installed → 壁纸** 里启用，设置在插件详情页描述下方。

如果对方的 agent 说没有这个工具，让他改成手动：插件页 **Add plugin** 里粘贴同一个 spec。

## 手动安装

```bash
dsh plugin --profile desktop add "git+https://github.com/Tilc-Loxy/dsh-wallpaper.git#62a1e41f31dcf9e8780df889f032b7f2f5d1408d"
```

或在 DSH 里：插件 → Add plugin → 粘贴 spec → 安装。

## 从本地 link 版切到正式版时报 EPERM

```text
EPERM: rename '...dsh-wallpaper_tmp_XXXX' -> '...dsh-wallpaper'
```

这是旧的 junction 占着目录名。删掉联接后重装即可（只删链接，不删源码）：

```cmd
rmdir "C:\Users\<你>\.dsh\profiles\desktop\node_modules\dsh-wallpaper"
```

然后再执行一次安装。首次从 git 安装的用户不会遇到。

## 平台前提

视频壁纸需要 Windows + Steam + Wallpaper Engine；渐变、启动动画、音效在任何平台可用。
