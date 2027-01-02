# 白龙 0.9.3-rc5 使用与排障

[首页](../README.md) · [来源清单](../SOURCES.md) · [第三方说明](../THIRD_PARTY_NOTICES.md)

## 第一次使用

适用于 Windows x64、Node.js 22+ 和兼容的商店版 ChatGPT / Codex（包系列 OpenAI.Codex_2p2nqsd0c76g0）。这是未签名的预发布工具，会通过本机调试管道向客户端页面加载脚本。0.9.3-rc5 已移除运行期对 PowerShell 执行策略的依赖，无需调整系统策略、无需管理员权限、无需关闭杀毒软件。

1. 获取 Windows 发行 ZIP 及同名 .sha256 文件。GitHub 自动生成的 Source code 需要按首页步骤先构建。
2. 在下载目录打开终端，核对 Node 主版本至少为 22，并核对发行包哈希与可信来源一致。校验和不替代签名。

```powershell
node --version
Get-FileHash .\WhiteDragon-0.9.3-rc5-win-x64.zip -Algorithm SHA256
```

3. 完整解压至可写文件夹，确认根目录有 `WhiteDragon.exe`、`manifest.sha256` 及 `desktop-test\DragonStudio.exe`。保存工作，从系统托盘退出已有客户端和旧管理器。只关窗口可能仍在运行。
4. 按下表选一种启动方式。之后按 **Alt + Shift + B** 或点右下角星星。首次建议试默认主题、拖动桌宠和切换专注模式。

|方式|操作|
|---|---|
|便携|双击解压目录内的 `WhiteDragon.exe`（静默启动）或 `00-Start-All.cmd`（控制台启动），使用期间保留该目录。|
|当前用户安装|双击 `Install.cmd`，自动安装到文档下的 `Codex\WhiteDragon\0.9.3-rc5`，并同时创建开始菜单与桌面快捷方式 `ChatGPT - White Dragon 0.9.3-rc5`（传入 `--no-desktop` 可跳过桌面快捷方式）。|
|从旧版迁移|退出旧版本后单独启用 0.9.3-rc5。个人媒体和选中记录不自动迁移，部分本地偏好共享。|

安装器遇到内容不同的同名文件或指向别处的同名快捷方式会停止，避免覆盖已有数据。请先退出、备份个人素材并将旧目录改名后再安装。

安装前可运行 `Install.cmd check` 核对 `manifest.sha256` 完整性与 Node.js，不会复制文件或创建快捷方式。便携安装可执行 `WhiteDragon.exe install --portable "D:\WhiteDragon-0.9.3-rc5"`。

## 用好白龙

- **背景**　默认昼夜壁纸为静态。将图片、MP4 或 WebM 放入「我的壁纸」。侧栏可放小于 16 MB 的 PNG、JPG、WEBP 或 GIF。重新扫描并选择。需要独立管理器时运行 `03-Wallpapers.cmd`。
- **Scene**　先启动 Wallpaper Engine，选择已下载且受支持的原生场景。黑边可尝试等比铺满并微调缩放。卡顿可尝试流畅档，负载偏高可试节能档。确认已退出专注模式。场景音量可能同时影响桌面壁纸。失焦 1.5 秒后默认暂停原生场景和静音视频。如需失焦低帧率播放，请在「性能」中关闭该选项。
- **桌宠**　可单独调整显示和表情。需要集中阅读时打开专注模式，点击「退出专注」恢复。
- **用量**　点额度卡查看概览、模型、单轮消耗和五小时趋势。新用户需自行打开回复摘要。本地日志不完整时可能显示未知来源。Chat 生图可手动记录，期间其他任务也可能消耗额度。
- **隐私**　用量统计会读取 `CODEX_HOME` 或用户目录 `.codex` 下的 sessions、archived_sessions 等记录。反馈问题时优先使用 `06-Diagnose.cmd` 生成的脱敏报告，勿直接上传运行目录、session 文件或原始日志。

## 排障与恢复

- **启动失败弹窗 / 未加载美化**　正常启动完全静默；若失败或检测到官方客户端已在运行，白龙会弹出中文提示并列出 `desktop-test\launcher.log` 与 `desktop-test\status.log` 位置，不会静默伪装成功。可点击弹窗中的「生成诊断报告」直接导出脱敏报告。
- **Already running 或没有星星**　从系统托盘完全退出官方客户端，确保只开一个版本。在解压目录运行 `01-Start.cmd check` 检查宿主、依赖、COM 激活器与自检。
- **一键诊断**　双击 `06-Diagnose.cmd`（或执行 `WhiteDragon.exe diagnose`），在 `diagnostics\` 目录生成包含系统信息、依赖状态、完整性校验、最近启动阶段和脱敏日志片段的报告。报告已自动替换用户路径、用户名、计算机名和 48 位会话令牌，且不读取 `session` 文件和私人对话。
- **管理器不可用**　检查 Node.js 22+、目录写权限、本机 48766 端口和 `WallpaperStudio\startup.log`。不要向公网转发端口。
- **恢复原界面**　在主题仍运行时双击同版本 `02-Restore.cmd`。程序写入 `stop.flag` 并等待当前宿主确认恢复（`Restore complete`），客户端保持打开。无响应时保存工作、正常退出，再从官方图标打开。
- **卸载或回退**　先恢复并退出客户端和管理器，备份个人壁纸。移除对应版本的开始菜单/桌面快捷方式和版本目录，便携版只需处理解压目录。不会清除客户端本地偏好或 Codex 会话。回退时从旧版目录启动。
