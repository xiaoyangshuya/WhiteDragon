# 白龙 0.9.2-rc5 使用与排障

[首页](../README.md) · [来源清单](../SOURCES.md) · [第三方说明](../THIRD_PARTY_NOTICES.md)

## 第一次使用

适用于 Windows x64、Node.js 22+ 和兼容的商店版 ChatGPT / Codex（包系列 OpenAI.Codex_2p2nqsd0c76g0）。这是未签名的预发布工具，会通过本机调试管道向客户端页面加载脚本。请只使用可信版本，遵循设备脚本策略，无需关闭安全保护。

1. 获取 Windows 发行 ZIP 及同名 .sha256 文件。GitHub 自动生成的 Source code 需要按首页步骤先构建。
2. 在下载目录打开 PowerShell，运行下列命令。确认 Node 主版本至少为 22，哈希与可信来源的校验文件第一列一致。校验和不替代签名。

```powershell
node --version
Get-FileHash .\WhiteDragon-0.9.2-rc5-win-x64.zip -Algorithm SHA256
```

3. 完整解压至可写文件夹，确认 WhiteDragon 下有 desktop-test/DragonStudio.exe。保存工作，从系统托盘退出已有客户端和旧管理器。只关窗口可能仍在运行。
4. 按下表选一种启动方式。之后按 **Alt + Shift + B** 或点右下角星星。首次建议试默认主题、拖动桌宠和切换专注模式。

|方式|操作|
|---|---|
|便携|双击解压目录内的 WhiteDragon.exe（静默启动）或 00-Start-All.cmd，使用期间保留该目录。|
|当前用户安装|双击 Install.cmd，再从开始菜单打开 ChatGPT - White Dragon 0.9.2-rc5。安装器不自动启动，也不替换商店图标。|
|从旧版迁移|退出旧版本后单独启用 0.9.2-rc5。个人媒体和选中记录不自动迁移，部分本地偏好共享。|

安装位置为当前用户「文档」下的 Codex\WhiteDragon\0.9.2-rc5。以下操作在实际启动的那份目录执行。安装器遇到内容不同的同名文件会停止。请先退出、备份个人素材并将旧目录改名，再安装。若开始菜单写入失败，检查是否已复制成功，也可直接便携启动。

安装前可运行 `Install.cmd check` 核对文件和 Node.js，检查不会创建快捷方式。便携安装可在 PowerShell 使用 `.\Install.ps1 -PortablePath 'D:\WhiteDragon-0.9.2-rc5'`。遇到内容冲突请另选空目录。

## 用好白龙

- **背景**　默认昼夜壁纸为静态。将图片、MP4 或 WebM 放入「我的壁纸」。侧栏可放小于 16 MB 的 PNG、JPG、WEBP 或 GIF。重新扫描并选择。需要独立管理器时运行 03-Wallpapers.cmd。
- **Scene**　先启动 Wallpaper Engine，选择已下载且受支持的原生场景。黑边可尝试等比铺满并微调缩放。卡顿可尝试流畅档，负载偏高可试节能档。确认已退出专注模式。场景音量可能同时影响桌面壁纸。失焦 1.5 秒后默认暂停原生场景和静音视频。如需失焦低帧率播放，请在「性能」中关闭该选项。
- **桌宠**　可单独调整显示和表情。需要集中阅读时打开专注模式，点击「退出专注」恢复。
- **用量**　点额度卡查看概览、模型、单轮消耗和五小时趋势。新用户需自行打开回复摘要。本地日志不完整时可能显示未知来源。Chat 生图可手动记录，期间其他任务也可能消耗额度。
- **隐私**　用量统计会读取 CODEX_HOME 或用户目录 .codex 下的 sessions、archived_sessions 等记录。反馈时仅附版本、复现步骤及去敏错误。勿上传运行目录、session、日志、任务名和私人对话。

## 排障与恢复

- **Already running 或没有星星**　从托盘完全退出，只开一个版本。在解压目录运行 `cmd /c "01-Start.cmd check"` 检查宿主和资源，再查看 desktop-test 下的 check.log、status.log。自检不验证实际注入和播放。
- **管理器不可用**　检查 Node.js 版本、目录写权限、本机 48766 端口和 WallpaperStudio 下的 startup.log。不要向公网转发端口。
- **恢复原界面**　在主题仍运行时双击同版本 02-Restore.cmd。脚本写入 stop.flag，宿主收到后撤销页面样式。脚本会等待本次宿主确认。若未确认，可查看 desktop-test/status.log 中是否出现 Restore complete。无响应时保存工作、正常退出，再从官方图标打开。
- **卸载或回退**　先恢复并退出客户端和管理器，备份个人壁纸。移除对应版本的开始菜单快捷方式和版本目录，便携版只需处理解压目录。不会清除客户端本地偏好或 Codex 会话。回退时从旧版目录启动。
