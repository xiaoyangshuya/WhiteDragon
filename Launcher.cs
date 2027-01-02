using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("WhiteDragon")]
[assembly: AssemblyDescription("WhiteDragon 启动器")]
[assembly: AssemblyProduct("WhiteDragon")]
[assembly: AssemblyCompany("WhiteDragon Community")]
[assembly: AssemblyCopyright("Copyright (c) WhiteDragon contributors")]
[assembly: AssemblyVersion("0.9.3.5")]
[assembly: AssemblyFileVersion("0.9.3.5")]
[assembly: AssemblyInformationalVersion("0.9.3-rc5")]

internal static class PackageActivator {
 const uint DaxaoNonPackagedExe = 0x2u;
 const string GacAssemblyName = "Microsoft.Windows.Appx.PackageManager.Commands, Version=10.0.0.0, Culture=neutral, PublicKeyToken=31bf3856ad364e35";

 [ComImport]
 [Guid("168EB462-775F-42AE-9111-D714B2306C2E")]
 class DesktopAppXActivatorCoClass { }

 [ComImport]
 [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 [Guid("F158268A-D5A5-45CE-99CF-00D6C3F3FC0A")]
 interface IDesktopAppXActivatorWin11 {
  void Activate(
   [MarshalAs(UnmanagedType.LPWStr)] string applicationUserModelId,
   [MarshalAs(UnmanagedType.LPWStr)] string packageRelativeExecutable,
   [MarshalAs(UnmanagedType.LPWStr)] string arguments,
   out uint processId);
  void ActivateWithOptions(
   [MarshalAs(UnmanagedType.LPWStr)] string applicationUserModelId,
   [MarshalAs(UnmanagedType.LPWStr)] string executable,
   [MarshalAs(UnmanagedType.LPWStr)] string arguments,
   uint activationOptions,
   uint parentProcessId,
   out uint processId);
 }

 [ComImport]
 [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 [Guid("72E3A5B0-8FEA-485C-9F8B-822B16DBA17F")]
 interface IDesktopAppXActivatorWin10 {
  void Activate(
   [MarshalAs(UnmanagedType.LPWStr)] string applicationUserModelId,
   [MarshalAs(UnmanagedType.LPWStr)] string packageRelativeExecutable,
   [MarshalAs(UnmanagedType.LPWStr)] string arguments,
   out uint processId);
  void ActivateWithOptions(
   [MarshalAs(UnmanagedType.LPWStr)] string applicationUserModelId,
   [MarshalAs(UnmanagedType.LPWStr)] string executable,
   [MarshalAs(UnmanagedType.LPWStr)] string arguments,
   uint activationOptions,
   uint parentProcessId,
   out uint processId);
 }

 internal static bool ProbeAvailable(out string detail) {
  object instance = null;
  try {
   instance = new DesktopAppXActivatorCoClass();
   if (instance as IDesktopAppXActivatorWin11 != null) {
    detail = "COM:Win11";
    return true;
   }
   if (instance as IDesktopAppXActivatorWin10 != null) {
    detail = "COM:Win10";
    return true;
   }
  } catch (Exception ex) {
   detail = "COM probe error: " + ex.GetType().Name + " (0x" + ex.HResult.ToString("X8") + ")";
  } finally {
   if (instance != null && Marshal.IsComObject(instance)) {
    try { Marshal.ReleaseComObject(instance); } catch { }
   }
  }
  try {
   Assembly asm = Assembly.Load(GacAssemblyName);
   Type cls = asm.GetType("DesktopAppXActivatorNS.DesktopAppXActivator", false);
   Type iface = asm.GetType("DesktopAppXActivatorNS.IDesktopAppXActivator", false);
   if (cls != null && iface != null) {
    detail = "GAC:Reflection";
    return true;
   }
   detail = "GAC types not found";
   return false;
  } catch (Exception ex) {
   detail = "Unavailable: " + ex.GetType().Name + " (" + ex.Message + ")";
   return false;
  }
 }

 internal static uint Activate(string aumid, string exePath, string args, out string methodUsed) {
  object instance = null;
  try {
   instance = new DesktopAppXActivatorCoClass();
   IDesktopAppXActivatorWin11 v11 = instance as IDesktopAppXActivatorWin11;
   if (v11 != null) {
    uint pid11;
    v11.ActivateWithOptions(aumid, exePath, args, DaxaoNonPackagedExe, 0u, out pid11);
    methodUsed = "COM:Win11";
    return pid11;
   }
   IDesktopAppXActivatorWin10 v10 = instance as IDesktopAppXActivatorWin10;
   if (v10 != null) {
    uint pid10;
    v10.ActivateWithOptions(aumid, exePath, args, DaxaoNonPackagedExe, 0u, out pid10);
    methodUsed = "COM:Win10";
    return pid10;
   }
  } finally {
   if (instance != null && Marshal.IsComObject(instance)) {
    try { Marshal.ReleaseComObject(instance); } catch { }
   }
  }

  Assembly asm = Assembly.Load(GacAssemblyName);
  Type cls = asm.GetType("DesktopAppXActivatorNS.DesktopAppXActivator", true);
  Type iface = asm.GetType("DesktopAppXActivatorNS.IDesktopAppXActivator", true);
  MethodInfo mi = iface.GetMethod("ActivateWithOptions", new Type[] {
   typeof(string), typeof(string), typeof(string), typeof(uint), typeof(uint), typeof(uint).MakeByRefType()
  });
  if (mi == null) throw new MissingMethodException("ActivateWithOptions not found");
  object obj = Activator.CreateInstance(cls);
  try {
   object[] invokeArgs = new object[] { aumid, exePath, args, DaxaoNonPackagedExe, 0u, 0u };
   mi.Invoke(obj, invokeArgs);
   methodUsed = "GAC:Reflection";
   return Convert.ToUInt32(invokeArgs[5]);
  } catch (TargetInvocationException tie) {
   if (tie.InnerException != null) throw tie.InnerException;
   throw;
  } finally {
   if (obj != null && Marshal.IsComObject(obj)) {
    try { Marshal.ReleaseComObject(obj); } catch { }
   }
  }
 }
}

class Launcher {
 [DllImport("kernel32.dll", SetLastError = true)]
 static extern bool AttachConsole(uint dwProcessId);

 [DllImport("kernel32.dll", SetLastError = true)]
 static extern bool FreeConsole();

 static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
 static readonly string HostDir = Path.Combine(Root, "desktop-test");
 static readonly string StudioDir = Path.Combine(Root, "WallpaperStudio");
 static readonly string DragonExe = Path.Combine(HostDir, "DragonStudio.exe");
 static readonly string LauncherLog = Path.Combine(HostDir, "launcher.log");
 static readonly string StatusLog = Path.Combine(HostDir, "status.log");
 static readonly string LastLaunchJson = Path.Combine(HostDir, "last-launch.json");
 static bool ConsoleAttached;

 static void AttachParentConsoleIfNeeded() {
  try {
   if (Console.IsOutputRedirected) return;
  } catch { }
  if (AttachConsole(unchecked((uint)-1))) {
   ConsoleAttached = true;
   Encoding utf8NoBom = new UTF8Encoding(false);
   try {
    StreamWriter stdout = new StreamWriter(Console.OpenStandardOutput(), utf8NoBom);
    stdout.AutoFlush = true;
    Console.SetOut(stdout);
    StreamWriter stderr = new StreamWriter(Console.OpenStandardError(), utf8NoBom);
    stderr.AutoFlush = true;
    Console.SetError(stderr);
   } catch { }
  }
 }

 static void DetachConsoleIfNeeded() {
  if (ConsoleAttached) {
   ConsoleAttached = false;
   try { FreeConsole(); } catch { }
  }
 }

 static void Log(string message) {
  try {
   if (!Directory.Exists(HostDir)) Directory.CreateDirectory(HostDir);
   File.AppendAllText(LauncherLog, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff") + " " + message + Environment.NewLine, new UTF8Encoding(false));
  } catch (IOException) { } catch (UnauthorizedAccessException) { }
 }

 static void WriteLastLaunch(string entry, string stage, int exitCode, string activator, long elapsedMs, string message, string detail) {
  try {
   if (!Directory.Exists(HostDir)) Directory.CreateDirectory(HostDir);
   Dictionary<string, object> data = new Dictionary<string, object>();
   data["time"] = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff");
   data["version"] = LauncherOps.Version;
   data["entry"] = entry;
   data["stage"] = stage;
   data["exitCode"] = exitCode;
   data["activator"] = activator ?? "";
   data["elapsedMs"] = elapsedMs;
   data["message"] = message ?? "";
   data["detail"] = detail ?? "";
   JavaScriptSerializer serializer = new JavaScriptSerializer();
   File.WriteAllText(LastLaunchJson, serializer.Serialize(data), new UTF8Encoding(false));
  } catch { }
 }

 static Process StartHidden(string file, string args, string workDir) {
  ProcessStartInfo psi = new ProcessStartInfo(file, args);
  psi.WorkingDirectory = workDir;
  psi.UseShellExecute = false;
  psi.CreateNoWindow = true;
  psi.WindowStyle = ProcessWindowStyle.Hidden;
  return Process.Start(psi);
 }

 static bool IsPortListening(int port) {
  try {
   using (TcpClient client = new TcpClient()) {
    IAsyncResult ar = client.BeginConnect("127.0.0.1", port, null, null);
    if (!ar.AsyncWaitHandle.WaitOne(350, false)) return false;
    client.EndConnect(ar);
    return true;
   }
  } catch {
   return false;
  }
 }

 static bool IsHeartbeatFresh() {
  try {
   string hb = Path.Combine(StudioDir, "heartbeat");
   if (!File.Exists(hb)) return false;
   double age = (DateTime.UtcNow - File.GetLastWriteTimeUtc(hb)).TotalSeconds;
   return age >= -5.0 && age < 15.0;
  } catch {
   return false;
  }
 }

 static bool ActivateOfficialWindow(out string error) {
  error = "";
  try {
   string explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
   ProcessStartInfo psi = new ProcessStartInfo(explorer, @"shell:AppsFolder\" + LauncherOps.Aumid);
   psi.UseShellExecute = false;
   using (Process p = Process.Start(psi)) { }
   return true;
  } catch (Exception ex) {
   error = ex.Message;
   return false;
  }
 }

 static void TryStopTempStudio(Process studioProc) {
  if (studioProc == null) return;
  try {
   if (!studioProc.HasExited && !IsHeartbeatFresh()) {
    studioProc.Kill();
    Log("Stopped temporary WallpaperStudio process PID=" + studioProc.Id);
   }
  } catch { } finally {
   try { studioProc.Dispose(); } catch { }
  }
 }

 static void ShowFailureDialog(string stage, int exitCode, string reason, string detail, bool allowOfficialFallback, bool officialAlreadyRunning) {
  Application.EnableVisualStyles();
  Application.SetCompatibleTextRenderingDefault(false);

  using (Form form = new Form()) {
   form.Text = "WhiteDragon 启动提示";
   form.StartPosition = FormStartPosition.CenterScreen;
   form.FormBorderStyle = FormBorderStyle.FixedDialog;
   form.MaximizeBox = false;
   form.MinimizeBox = false;
   form.ShowInTaskbar = true;
   form.TopMost = true;
   form.ClientSize = new Size(540, 290);
   form.Font = new Font("Microsoft YaHei UI", 9.5f);

   Label title = new Label();
   title.Text = "白龙美化未能成功加载";
   title.Font = new Font("Microsoft YaHei UI", 12.5f, FontStyle.Bold);
   title.ForeColor = Color.FromArgb(180, 45, 45);
   title.Location = new Point(20, 16);
   title.Size = new Size(500, 28);
   form.Controls.Add(title);

   StringBuilder body = new StringBuilder();
   body.AppendLine("失败阶段：" + stage + "（退出码 " + exitCode + "）");
   body.AppendLine("原因说明：" + reason);
   if (!String.IsNullOrEmpty(detail)) {
    body.AppendLine("详细信息：" + detail);
   }
   body.AppendLine();
   body.AppendLine("日志位置：");
   body.AppendLine("  • " + LauncherLog);
   body.AppendLine("  • " + StatusLog);

   TextBox infoBox = new TextBox();
   infoBox.Multiline = true;
   infoBox.ReadOnly = true;
   infoBox.BorderStyle = BorderStyle.FixedSingle;
   infoBox.BackColor = Color.White;
   infoBox.ScrollBars = ScrollBars.Vertical;
   infoBox.Location = new Point(20, 52);
   infoBox.Size = new Size(500, 165);
   infoBox.Text = body.ToString();
   form.Controls.Add(infoBox);

   Button diagBtn = new Button();
   diagBtn.Text = "生成诊断报告";
   diagBtn.Location = new Point(20, 234);
   diagBtn.Size = new Size(125, 34);
   diagBtn.Click += delegate {
    string reportPath;
    int rc = Diagnostics.GenerateReport(Root, true, false, out reportPath);
    if (rc == 0) {
     MessageBox.Show(form, "已生成脱敏诊断报告：\n" + reportPath + "\n\n反馈问题时可直接附上该文件。", "WhiteDragon 诊断", MessageBoxButtons.OK, MessageBoxIcon.Information);
    } else {
     MessageBox.Show(form, "生成诊断报告失败，请确认当前目录有写入权限。", "WhiteDragon 诊断", MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }
   };
   form.Controls.Add(diagBtn);

   if (allowOfficialFallback) {
    Button fallbackBtn = new Button();
    fallbackBtn.Text = officialAlreadyRunning ? "切换到当前官方窗口（无美化）" : "打开原版客户端（无美化）";
    fallbackBtn.Location = new Point(156, 234);
    fallbackBtn.Size = new Size(242, 34);
    fallbackBtn.Click += delegate {
     Log("User confirmed official fallback (no theme); exitCode=" + exitCode);
     string err;
     if (!ActivateOfficialWindow(out err)) {
      MessageBox.Show(form, "无法打开官方客户端：" + err, "WhiteDragon", MessageBoxButtons.OK, MessageBoxIcon.Error);
     }
     form.Close();
    };
    form.Controls.Add(fallbackBtn);
   }

   Button closeBtn = new Button();
   closeBtn.Text = "关闭";
   closeBtn.Location = new Point(416, 234);
   closeBtn.Size = new Size(104, 34);
   closeBtn.DialogResult = DialogResult.Cancel;
   form.AcceptButton = closeBtn;
   form.CancelButton = closeBtn;
   form.Controls.Add(closeBtn);

   form.ShowDialog();
  }
 }

 static int Fail(bool consoleMode, string entry, string stage, int exitCode, string activator, Stopwatch sw, string reason, string detail, bool allowOfficialFallback, bool officialAlreadyRunning) {
  Log(String.Format("FAIL stage={0} code={1} reason={2} detail={3}", stage, exitCode, reason, detail));
  WriteLastLaunch(entry, stage, exitCode, activator, sw.ElapsedMilliseconds, reason, detail);
  if (consoleMode) {
   Console.Error.WriteLine("[白龙启动失败] 美化未能成功加载");
   Console.Error.WriteLine("失败阶段：" + stage + "（退出码 " + exitCode + "）");
   Console.Error.WriteLine("原因说明：" + reason);
   if (!String.IsNullOrEmpty(detail)) Console.Error.WriteLine("详细信息：" + detail);
   Console.Error.WriteLine("日志位置：" + LauncherLog + " ; " + StatusLog);
   Console.Error.WriteLine("排查提示：可运行 06-Diagnose.cmd 生成脱敏诊断报告。");
  } else {
   ShowFailureDialog(stage, exitCode, reason, detail, allowOfficialFallback, officialAlreadyRunning);
  }
  return exitCode;
 }

 static int RunCheck(bool consoleMode) {
  int failed = 0;
  string[] required = new string[] {
   Path.Combine(HostDir, "DragonStudio.exe"),
   Path.Combine(HostDir, "theme.js"),
   Path.Combine(StudioDir, "server.cjs")
  };
  for (int i = 0; i < required.Length; i++) {
   if (!File.Exists(required[i]) || LauncherOps.HasReparsePoint(required[i])) {
    if (consoleMode) Console.Error.WriteLine("FAIL missing file: " + required[i]);
    failed++;
   } else if (consoleMode) {
    Console.WriteLine("PASS file: " + Path.GetFileName(required[i]));
   }
  }

  string nodeSource;
  string nodeVersion;
  string nodeExe = LauncherOps.TryFindNode(out nodeSource, out nodeVersion);
  if (String.IsNullOrEmpty(nodeExe)) {
   if (consoleMode) Console.Error.WriteLine("FAIL Node.js 22+ unavailable");
   failed++;
  } else if (consoleMode) {
   Console.WriteLine("PASS Node.js " + nodeVersion + " (" + nodeSource + ")");
  }

  string pkgName;
  string codexExe = LauncherOps.TryFindInstalledCodex(out pkgName);
  if (String.IsNullOrEmpty(codexExe)) {
   if (consoleMode) Console.Error.WriteLine("FAIL OpenAI.Codex desktop package not found");
   failed++;
  } else if (consoleMode) {
   Console.WriteLine("PASS package: " + pkgName);
  }

  if (File.Exists(DragonExe) && !LauncherOps.HasReparsePoint(DragonExe)) {
   using (Process p = StartHidden(DragonExe, "check", HostDir)) {
    p.WaitForExit();
    if (p.ExitCode != 0) {
     if (consoleMode) Console.Error.WriteLine("FAIL DragonStudio.exe check exit=" + p.ExitCode);
     failed++;
    } else if (consoleMode) {
     Console.WriteLine("PASS DragonStudio.exe check");
    }
   }
  }

  if (!String.IsNullOrEmpty(nodeExe) && File.Exists(Path.Combine(StudioDir, "server.cjs"))) {
   using (Process p = StartHidden(nodeExe, "--check server.cjs", StudioDir)) {
    p.WaitForExit();
    if (p.ExitCode != 0) {
     if (consoleMode) Console.Error.WriteLine("FAIL node --check server.cjs exit=" + p.ExitCode);
     failed++;
    } else if (consoleMode) {
     Console.WriteLine("PASS node --check server.cjs");
    }
   }
  }

  try {
   LauncherOps.SelfTestLaunchResult();
   if (consoleMode) Console.WriteLine("PASS launch state checks");
  } catch (Exception ex) {
   if (consoleMode) Console.Error.WriteLine("FAIL " + ex.Message);
   failed++;
  }

  try {
   LauncherOps.SelfTestRestoreReceipt();
   if (consoleMode) Console.WriteLine("PASS restore receipt checks");
  } catch (Exception ex) {
   if (consoleMode) Console.Error.WriteLine("FAIL " + ex.Message);
   failed++;
  }

  try {
   Diagnostics.SelfTestRedaction();
   if (consoleMode) Console.WriteLine("PASS diagnostic redaction checks");
  } catch (Exception ex) {
   if (consoleMode) Console.Error.WriteLine("FAIL " + ex.Message);
   failed++;
  }

  string activatorDetail;
  if (PackageActivator.ProbeAvailable(out activatorDetail)) {
   if (consoleMode) Console.WriteLine("PASS DesktopAppXActivator (" + activatorDetail + ")");
  } else {
   if (consoleMode) Console.Error.WriteLine("FAIL DesktopAppXActivator (" + activatorDetail + ")");
   failed++;
  }

  try {
   int pid = LauncherOps.FindListeningPidOnPort(LauncherOps.StudioPort);
   if (consoleMode) Console.WriteLine("PASS port inspector (48766 pid=" + pid + ")");
  } catch (Exception ex) {
   if (consoleMode) Console.Error.WriteLine("FAIL port inspector: " + ex.Message);
   failed++;
  }

  return failed == 0 ? 0 : 1;
 }

 static int RunLaunch(bool consoleMode) {
  string entry = consoleMode ? "cmd" : "gui";
  Stopwatch sw = Stopwatch.StartNew();
  string activatorUsed = "";
  Process tempStudio = null;

  try {
   if (consoleMode) Console.WriteLine("[1/3] WhiteDragon " + LauncherOps.Version + " 正在检查会话与依赖...");
   Log("Launch start; entry=" + entry + "; version=" + LauncherOps.Version);

   // S1_SESSION_CHECK
   int chatGptCount = LauncherOps.CountRunningChatGpt();
   int ownDragonCount;
   int otherDragonCount;
   LauncherOps.CountRunningDragonStudio(DragonExe, out ownDragonCount, out otherDragonCount);

   if (chatGptCount > 0) {
    if (ownDragonCount > 0 && IsHeartbeatFresh()) {
     string err;
     ActivateOfficialWindow(out err);
     Log("WhiteDragon already active; focused existing window");
     WriteLastLaunch(entry, "S1_SESSION_CHECK", 0, "", sw.ElapsedMilliseconds, "Already active", "");
     if (consoleMode) Console.WriteLine("白龙已在运行，已为您切换回客户端窗口。");
     return 0;
    }
    if (otherDragonCount > 0) {
     return Fail(consoleMode, entry, "S1_SESSION_CHECK", 7, "", sw,
      "检测到其他版本或目录的白龙正在运行，请先退出旧版本后再启动。",
      "otherDragon=" + otherDragonCount, false, false);
    }
    return Fail(consoleMode, entry, "S1_SESSION_CHECK", 4, "", sw,
     "检测到官方客户端已在运行，白龙无法注入。请从系统托盘完全退出 ChatGPT 后重新启动白龙。",
     "runningChatGPT=" + chatGptCount + ", ownDragon=" + ownDragonCount, true, true);
   }

   if (ownDragonCount > 0) {
    Thread.Sleep(1500);
    LauncherOps.CountRunningDragonStudio(DragonExe, out ownDragonCount, out otherDragonCount);
    if (ownDragonCount > 0) {
     return Fail(consoleMode, entry, "S1_SESSION_CHECK", 7, "", sw,
      "检测到本目录残留白龙宿主进程，但客户端未运行。请稍候或结束 DragonStudio.exe 后重试。",
      "orphanDragon=" + ownDragonCount, false, false);
    }
   }

   // S2_PREFLIGHT
   string[] required = new string[] {
    DragonExe,
    Path.Combine(HostDir, "theme.js"),
    Path.Combine(StudioDir, "server.cjs")
   };
   for (int i = 0; i < required.Length; i++) {
    if (!File.Exists(required[i]) || LauncherOps.HasReparsePoint(required[i])) {
     return Fail(consoleMode, entry, "S2_PREFLIGHT", 2, "", sw,
      "缺少或无法访问核心文件，请重新完整解压发行包。",
      required[i], true, false);
    }
   }

   string nodeSource;
   string nodeVersion;
   string nodeExe = LauncherOps.TryFindNode(out nodeSource, out nodeVersion);
   if (String.IsNullOrEmpty(nodeExe)) {
    return Fail(consoleMode, entry, "S2_PREFLIGHT", 8, "", sw,
     "未找到 Node.js 22 或更高版本，请先安装 Node.js 22+ 后再启动。",
     "Checked codex-cache, Program Files, and PATH", true, false);
   }

   string pkgFullName;
   string codexExe = LauncherOps.TryFindInstalledCodex(out pkgFullName);
   if (String.IsNullOrEmpty(codexExe)) {
    return Fail(consoleMode, entry, "S2_PREFLIGHT", 3, "", sw,
     "未检测到兼容的商店版 ChatGPT / Codex 客户端（OpenAI.Codex）。",
     "Package family: " + LauncherOps.PackageFamily, false, false);
   }

   using (Process selfCheck = StartHidden(DragonExe, "check", HostDir)) {
    if (!selfCheck.WaitForExit(15000) || selfCheck.ExitCode != 0) {
     return Fail(consoleMode, entry, "S2_PREFLIGHT", 2, "", sw,
      "主题资源或宿主预检未通过，请查看 desktop-test\\check.log。",
      "DragonStudio.exe check exit=" + (selfCheck.HasExited ? selfCheck.ExitCode.ToString() : "timeout"), true, false);
    }
   }

   using (Process jsCheck = StartHidden(nodeExe, "--check server.cjs", StudioDir)) {
    if (!jsCheck.WaitForExit(15000) || jsCheck.ExitCode != 0) {
     return Fail(consoleMode, entry, "S2_PREFLIGHT", 8, "", sw,
      "壁纸服务脚本校验失败，请重新解压发行包。",
      "node --check server.cjs exit=" + (jsCheck.HasExited ? jsCheck.ExitCode.ToString() : "timeout"), true, false);
    }
   }

   // S3_ACTIVATE_PACKAGE
   if (consoleMode) Console.WriteLine("[2/3] 正在通过原生 Windows 接口激活桌面包...");
   long offset = File.Exists(StatusLog) ? new FileInfo(StatusLog).Length : 0;
   uint activatedPid;
   try {
    activatedPid = PackageActivator.Activate(LauncherOps.Aumid, DragonExe, "desktop", out activatorUsed);
    Log("Package activated via " + activatorUsed + "; pid=" + activatedPid);
   } catch (Exception ex) {
    string detail = ex.GetType().Name + " (0x" + ex.HResult.ToString("X8") + "): " + ex.Message;
    return Fail(consoleMode, entry, "S3_ACTIVATE_PACKAGE", 1, activatorUsed, sw,
     "商店版应用包激活失败，未能启动白龙宿主。",
     detail, true, false);
   }

   // S4_START_STUDIO_AND_WAIT
   if (consoleMode) Console.WriteLine("[3/3] 正在启动壁纸服务并等待主题生效...");
   bool ownStudioAlive = LauncherOps.CheckStudioSessionAlive(StudioDir, LauncherOps.StudioPort);
   if (ownStudioAlive && LauncherOps.IsOwnStudioStale(StudioDir, LauncherOps.StudioPort)) {
    string staleDetail;
    if (LauncherOps.TryReclaimOwnStaleStudio(StudioDir, LauncherOps.StudioPort, out staleDetail)) {
     Log("OK: " + staleDetail);
     Stopwatch freeClock = Stopwatch.StartNew();
     while (freeClock.ElapsedMilliseconds < 1200 && IsPortListening(LauncherOps.StudioPort)) Thread.Sleep(100);
     ownStudioAlive = false;
    } else {
     Log("WARN: " + staleDetail);
    }
   }
   if (ownStudioAlive) {
    Log("Own WallpaperStudio already ready");
   } else {
    if (IsPortListening(LauncherOps.StudioPort)) {
     string reclaimDetail;
     bool reclaimed = LauncherOps.TryReclaimStaleWhiteDragonStudio(Root, LauncherOps.StudioPort, out reclaimDetail);
     Log((reclaimed ? "OK: " : "WARN: ") + reclaimDetail);
     if (reclaimed) {
      Stopwatch freeClock = Stopwatch.StartNew();
      while (freeClock.ElapsedMilliseconds < 1200 && IsPortListening(LauncherOps.StudioPort)) Thread.Sleep(100);
     }
    }
    if (!IsPortListening(LauncherOps.StudioPort)) {
     try {
      tempStudio = StartHidden(nodeExe, "server.cjs", StudioDir);
      Log("Started WallpaperStudio PID=" + (tempStudio != null ? tempStudio.Id.ToString() : "null"));
      Stopwatch studioClock = Stopwatch.StartNew();
      bool studioReady = false;
      while (studioClock.ElapsedMilliseconds < 3000) {
       if (LauncherOps.CheckStudioSessionAlive(StudioDir, LauncherOps.StudioPort)) {
        studioReady = true;
        break;
       }
       Thread.Sleep(150);
      }
      Log(studioReady ? "WallpaperStudio ready" : "WallpaperStudio start warning: session not ready within 3s");
     } catch (Exception ex) {
      Log("WallpaperStudio start warning: " + ex.Message);
     }
    } else {
     Log("WARN: Port " + LauncherOps.StudioPort + " still busy; WallpaperStudio skipped");
    }
   }

   Stopwatch waitClock = Stopwatch.StartNew();
   while (waitClock.Elapsed.TotalSeconds < 35.0) {
    Thread.Sleep(300);
    string state = "pending";
    try {
     if (File.Exists(StatusLog)) {
      string appended = LauncherOps.ReadFileSliceFromOffset(StatusLog, offset);
      state = LauncherOps.GetLaunchResult(appended);
     }
    } catch (IOException) {
     continue;
    }
    if (state == "ready") {
     if (tempStudio != null) {
      tempStudio.Dispose();
      tempStudio = null;
     }
     Log("Theme active; activator=" + activatorUsed + "; elapsedMs=" + sw.ElapsedMilliseconds);
     WriteLastLaunch(entry, "S5_ACTIVE", 0, activatorUsed, sw.ElapsedMilliseconds, "Theme active", "");
     if (consoleMode) Console.WriteLine("白龙主题已成功加载。");
     return 0;
    }
    if (state == "failed") {
     TryStopTempStudio(tempStudio);
     tempStudio = null;
     bool clientOpen = LauncherOps.CountRunningChatGpt() > 0;
     return Fail(consoleMode, entry, "S4_START_STUDIO_AND_WAIT", 5, activatorUsed, sw,
      clientOpen ? "客户端已打开，但白龙宿主中途停止，美化未生效。" : "白龙宿主启动后异常退出，美化未能加载。",
      "See desktop-test\\status.log", !clientOpen, false);
    }
   }

   TryStopTempStudio(tempStudio);
   tempStudio = null;
   bool openAfterTimeout = LauncherOps.CountRunningChatGpt() > 0;
   return Fail(consoleMode, entry, "S4_START_STUDIO_AND_WAIT", 6, activatorUsed, sw,
    openAfterTimeout ? "客户端已打开，但 35 秒内未确认白龙主题生效。请检查日志，避免重复启动。" : "35 秒内未确认白龙主题生效，请查看日志或生成诊断报告。",
    "Timeout after 35s", !openAfterTimeout, false);
  } catch (Exception ex) {
   TryStopTempStudio(tempStudio);
   return Fail(consoleMode, entry, "UNHANDLED", 1, activatorUsed, sw,
    "启动过程中发生未预期错误。",
    ex.GetType().Name + ": " + ex.Message, true, false);
  }
 }

 [STAThread]
 static int Main(string[] args) {
  try {
   if (args.Length == 0) {
    bool owned = false;
    using (Mutex gate = new Mutex(false, @"Local\WhiteDragon.Launch")) {
     try {
      owned = gate.WaitOne(0, false);
     } catch (AbandonedMutexException) {
      owned = true;
      Log("Recovered abandoned launch mutex");
     }
     if (!owned) {
      Log("Coalesced duplicate click");
      return 0;
     }
     try {
      return RunLaunch(false);
     } finally {
      gate.ReleaseMutex();
     }
    }
   }

   string cmd = args[0].ToLowerInvariant();
   if (cmd == "launch") {
    bool consoleMode = args.Length > 1 && String.Equals(args[1], "--console", StringComparison.OrdinalIgnoreCase);
    if (consoleMode) AttachParentConsoleIfNeeded();
    bool owned = false;
    using (Mutex gate = new Mutex(false, @"Local\WhiteDragon.Launch")) {
     try {
      owned = gate.WaitOne(0, false);
     } catch (AbandonedMutexException) {
      owned = true;
      Log("Recovered abandoned launch mutex");
     }
     if (!owned) {
      Log("Coalesced duplicate click");
      if (consoleMode) Console.WriteLine("白龙正在启动中，已忽略重复请求。");
      return 0;
     }
     try {
      return RunLaunch(consoleMode);
     } finally {
      gate.ReleaseMutex();
     }
    }
   }

   AttachParentConsoleIfNeeded();

   if (cmd == "check") {
    return RunCheck(true);
   }

   if (cmd == "restore") {
    bool checkOnly = args.Length > 1 && (String.Equals(args[1], "--check", StringComparison.OrdinalIgnoreCase) || String.Equals(args[1], "check", StringComparison.OrdinalIgnoreCase));
    return LauncherOps.RunRestore(Root, checkOnly, true);
   }

   if (cmd == "install") {
    bool checkOnly = false;
    bool createDesktop = true;
    string portablePath = null;
    for (int i = 1; i < args.Length; i++) {
     string a = args[i];
     if (String.Equals(a, "--check", StringComparison.OrdinalIgnoreCase) || String.Equals(a, "check", StringComparison.OrdinalIgnoreCase)) {
      checkOnly = true;
     } else if (String.Equals(a, "--no-desktop", StringComparison.OrdinalIgnoreCase)) {
      createDesktop = false;
     } else if (String.Equals(a, "--portable", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length) {
      portablePath = args[++i];
     } else {
      Console.Error.WriteLine("未知安装参数：" + a);
      return 2;
     }
    }
    return LauncherOps.RunInstall(Root, checkOnly, portablePath, createDesktop, true);
   }

   if (cmd == "wallpapers") {
    bool manual = args.Length > 1 && String.Equals(args[1], "--manual", StringComparison.OrdinalIgnoreCase);
    return LauncherOps.RunWallpapers(Root, manual, true);
   }

   if (cmd == "diagnose") {
    bool openInExplorer = true;
    for (int i = 1; i < args.Length; i++) {
     if (String.Equals(args[i], "--no-open", StringComparison.OrdinalIgnoreCase)) openInExplorer = false;
     else if (String.Equals(args[i], "--open", StringComparison.OrdinalIgnoreCase)) openInExplorer = true;
    }
    string reportPath;
    return Diagnostics.GenerateReport(Root, openInExplorer, true, out reportPath);
   }

   Console.Error.WriteLine("未知命令：" + args[0]);
   return 2;
  } finally {
   DetachConsoleIfNeeded();
  }
 }
}
