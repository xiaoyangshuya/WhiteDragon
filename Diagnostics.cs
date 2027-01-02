using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32;

internal static class Diagnostics {
 static readonly Regex HexTokenRegex = new Regex(@"\b[a-fA-F0-9]{48}\b", RegexOptions.Compiled);
 static readonly Regex UsersPathRegex = new Regex(@"[A-Za-z]:\\Users\\[^\\/\r\n""'\s]+", RegexOptions.IgnoreCase | RegexOptions.Compiled);

 internal static string Redact(string text) {
  return RedactWithValues(
   text,
   Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
   Environment.UserName,
   Environment.MachineName
  );
 }

 internal static string RedactWithValues(string text, string userProfile, string userName, string machineName) {
  if (String.IsNullOrEmpty(text)) return text ?? "";
  string result = text;
  if (!String.IsNullOrEmpty(userProfile)) {
   result = Regex.Replace(result, Regex.Escape(userProfile), "<USERPROFILE>", RegexOptions.IgnoreCase);
  }
  result = UsersPathRegex.Replace(result, "<USERPROFILE>");
  if (!String.IsNullOrEmpty(machineName) && machineName.Length >= 2) {
   result = Regex.Replace(result, @"\b" + Regex.Escape(machineName) + @"\b", "<HOST>", RegexOptions.IgnoreCase);
  }
  if (!String.IsNullOrEmpty(userName) && userName.Length >= 2) {
   result = Regex.Replace(result, @"\b" + Regex.Escape(userName) + @"\b", "<USER>", RegexOptions.IgnoreCase);
  }
  result = HexTokenRegex.Replace(result, "<REDACTED_TOKEN>");
  return result;
 }

 internal static void SelfTestRedaction() {
  string fakeToken = "0123456789abcdef0123456789abcdef0123456789abcdef";
  string sample = @"Path=C:\Users\AliceDemo\Documents\Codex User=AliceDemo Host=DEV-BOX-99 Token=" + fakeToken;
  string cleaned = RedactWithValues(sample, @"C:\Users\AliceDemo", "AliceDemo", "DEV-BOX-99");
  if (cleaned.IndexOf("AliceDemo", StringComparison.OrdinalIgnoreCase) >= 0) throw new InvalidOperationException("Redaction failed: user leaked");
  if (cleaned.IndexOf("DEV-BOX-99", StringComparison.OrdinalIgnoreCase) >= 0) throw new InvalidOperationException("Redaction failed: host leaked");
  if (cleaned.IndexOf(fakeToken, StringComparison.OrdinalIgnoreCase) >= 0) throw new InvalidOperationException("Redaction failed: token leaked");
  if (!cleaned.Contains("<USERPROFILE>") || !cleaned.Contains("<USER>") || !cleaned.Contains("<HOST>") || !cleaned.Contains("<REDACTED_TOKEN>")) {
   throw new InvalidOperationException("Redaction failed: missing placeholder");
  }
 }

 static string ReadRegistryString(RegistryHive hive, string subKey, string name) {
  try {
   using (RegistryKey baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64))
   using (RegistryKey key = baseKey.OpenSubKey(subKey)) {
    if (key == null) return null;
    object val = key.GetValue(name);
    return val == null ? null : Convert.ToString(val);
   }
  } catch {
   return null;
  }
 }

 static string GetOsSummary() {
  string product = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion", "ProductName") ?? "Windows";
  string display = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion", "DisplayVersion") ?? "";
  string build = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion", "CurrentBuildNumber") ?? Environment.OSVersion.Version.Build.ToString();
  string ubr = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion", "UBR") ?? "";
  string arch = Environment.Is64BitOperatingSystem ? "x64" : "x86";
  return String.Format("{0} {1} (Build {2}{3}, {4})", product, display, build, String.IsNullOrEmpty(ubr) ? "" : "." + ubr, arch).Trim();
 }

 static string GetDotNetRelease() {
  string rel = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full", "Release");
  return String.IsNullOrEmpty(rel) ? "unknown" : rel;
 }

 static string GetExecutionPoliciesSummary() {
  string machineGpo = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\PowerShell", "ExecutionPolicy") ?? "Undefined";
  string userGpo = ReadRegistryString(RegistryHive.CurrentUser, @"SOFTWARE\Policies\Microsoft\Windows\PowerShell", "ExecutionPolicy") ?? "Undefined";
  string currentUser = ReadRegistryString(RegistryHive.CurrentUser, @"SOFTWARE\Microsoft\PowerShell\1\ShellIds\Microsoft.PowerShell", "ExecutionPolicy") ?? "Undefined";
  string localMachine = ReadRegistryString(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\PowerShell\1\ShellIds\Microsoft.PowerShell", "ExecutionPolicy") ?? "Undefined";
  string effective = machineGpo != "Undefined" ? machineGpo : (userGpo != "Undefined" ? userGpo : (currentUser != "Undefined" ? currentUser : (localMachine != "Undefined" ? localMachine : "Restricted (Windows default)")));
  return String.Format("Effective={0}; MachinePolicy={1}; UserPolicy={2}; CurrentUser={3}; LocalMachine={4}", effective, machineGpo, userGpo, currentUser, localMachine);
 }

 static bool CheckDirectoryWritable(string dir) {
  try {
   string probe = Path.Combine(dir, ".wd-write-test-" + Guid.NewGuid().ToString("N"));
   File.WriteAllText(probe, "ok");
   File.Delete(probe);
   return true;
  } catch {
   return false;
  }
 }

 static bool CheckPortListening(int port) {
  try {
   using (TcpClient client = new TcpClient()) {
    IAsyncResult ar = client.BeginConnect("127.0.0.1", port, null, null);
    if (!ar.AsyncWaitHandle.WaitOne(500, false)) return false;
    client.EndConnect(ar);
    return true;
   }
  } catch {
   return false;
  }
 }

 static string ReadTailLines(string path, int maxLines) {
  if (!File.Exists(path)) return "(file not found)";
  try {
   List<string> lines = new List<string>();
   using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
   using (StreamReader sr = new StreamReader(fs, Encoding.UTF8, true)) {
    string line;
    while ((line = sr.ReadLine()) != null) {
     lines.Add(line);
    }
   }
   if (lines.Count == 0) return "(empty)";
   int start = Math.Max(0, lines.Count - maxLines);
   StringBuilder sb = new StringBuilder();
   for (int i = start; i < lines.Count; i++) {
    sb.AppendLine(lines[i]);
   }
   return sb.ToString().TrimEnd();
  } catch (Exception ex) {
   return "(unreadable: " + ex.GetType().Name + ")";
  }
 }

 static string RunShortCheck(string file, string args, string workDir) {
  try {
   ProcessStartInfo psi = new ProcessStartInfo(file, args);
   psi.WorkingDirectory = workDir;
   psi.UseShellExecute = false;
   psi.CreateNoWindow = true;
   psi.RedirectStandardOutput = true;
   psi.RedirectStandardError = true;
   using (Process p = Process.Start(psi)) {
    System.Threading.Tasks.Task<string> outTask = System.Threading.Tasks.Task.Run<string>(() => p.StandardOutput.ReadToEnd());
    System.Threading.Tasks.Task<string> errTask = System.Threading.Tasks.Task.Run<string>(() => p.StandardError.ReadToEnd());
    if (!p.WaitForExit(15000)) {
     try { p.Kill(); } catch { }
     return "TIMEOUT";
    }
    System.Threading.Tasks.Task.WaitAll(new System.Threading.Tasks.Task[] { outTask, errTask }, 2000);
    string stdout = outTask.IsCompleted ? outTask.Result : "";
    string stderr = errTask.IsCompleted ? errTask.Result : "";
    string summary = (stdout + " " + stderr).Replace("\r", " ").Replace("\n", " ").Trim();
    if (summary.Length > 200) summary = summary.Substring(0, 200) + "...";
    return String.Format("exit={0}{1}", p.ExitCode, summary.Length > 0 ? " (" + summary + ")" : "");
   }
  } catch (Exception ex) {
   return "ERROR (" + ex.GetType().Name + ": " + ex.Message + ")";
  }
 }

 internal static int GenerateReport(string root, bool openInExplorer, bool consoleMode, out string reportPath) {
  reportPath = "";
  try {
   string diagDir = Path.Combine(root, "diagnostics");
   Directory.CreateDirectory(diagDir);
   string fileName = "WhiteDragon-Diagnosis-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".txt";
   reportPath = Path.Combine(diagDir, fileName);

   string hostDir = Path.Combine(root, "desktop-test");
   string studioDir = Path.Combine(root, "WallpaperStudio");
   string launcherExe = Path.Combine(root, "WhiteDragon.exe");
   string dragonExe = Path.Combine(hostDir, "DragonStudio.exe");
   string defaultInstallDir = LauncherOps.GetDefaultInstallDir();
   bool isInstalled = String.Equals(
    Path.GetFullPath(root).TrimEnd('\\'),
    Path.GetFullPath(defaultInstallDir).TrimEnd('\\'),
    StringComparison.OrdinalIgnoreCase
   );

   StringBuilder sb = new StringBuilder();
   sb.AppendLine("=== WhiteDragon Sanitized Diagnostic Report ===");
   sb.AppendLine("GeneratedAt: " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss zzz"));
   sb.AppendLine("Version: " + LauncherOps.Version);
   sb.AppendLine("Mode: " + (isInstalled ? "Installed" : "Portable"));
   sb.AppendLine("RootWritable: " + CheckDirectoryWritable(root));
   sb.AppendLine("HostDirWritable: " + (Directory.Exists(hostDir) ? CheckDirectoryWritable(hostDir).ToString() : "missing"));
   sb.AppendLine();

   sb.AppendLine("[System]");
   sb.AppendLine("OS: " + GetOsSummary());
   sb.AppendLine("DotNet4Release: " + GetDotNetRelease());
   sb.AppendLine("PowerShellExecutionPolicy: " + GetExecutionPoliciesSummary());
   sb.AppendLine();

   sb.AppendLine("[Integrity]");
   sb.AppendLine("WhiteDragon.exe: " + (File.Exists(launcherExe) ? "SHA256=" + LauncherOps.Sha256File(launcherExe) : "MISSING"));
   sb.AppendLine("DragonStudio.exe: " + (File.Exists(dragonExe) ? "SHA256=" + LauncherOps.Sha256File(dragonExe) : "MISSING"));
   string manifestSummary;
   bool manifestOk = LauncherOps.VerifyManifestSummary(root, out manifestSummary);
   sb.AppendLine("ManifestCheck: " + (manifestOk ? "PASS" : "FAIL") + " - " + manifestSummary);
   sb.AppendLine();

   sb.AppendLine("[Client & Processes]");
   string pkgFullName;
   string codexExe = LauncherOps.TryFindInstalledCodex(out pkgFullName);
   sb.AppendLine("CodexPackage: " + (String.IsNullOrEmpty(pkgFullName) ? "NOT_FOUND" : pkgFullName));
   sb.AppendLine("CodexExecutableExists: " + (!String.IsNullOrEmpty(codexExe) && File.Exists(codexExe)));
   int chatGptCount = LauncherOps.CountRunningChatGpt();
   int ownDragonCount;
   int otherDragonCount;
   LauncherOps.CountRunningDragonStudio(dragonExe, out ownDragonCount, out otherDragonCount);
   sb.AppendLine("RunningChatGPT: " + chatGptCount);
   sb.AppendLine("RunningDragonStudioOwnDir: " + ownDragonCount);
   sb.AppendLine("RunningDragonStudioOtherDir: " + otherDragonCount);
   string activatorDetail;
   bool activatorOk = PackageActivator.ProbeAvailable(out activatorDetail);
   sb.AppendLine("DesktopAppXActivator: " + (activatorOk ? "OK" : "FAIL") + " (" + activatorDetail + ")");
   sb.AppendLine();

   sb.AppendLine("[Dependencies & Studio]");
   string nodeSource;
   string nodeVersion;
   string nodeExe = LauncherOps.TryFindNode(out nodeSource, out nodeVersion);
   sb.AppendLine("NodeFound: " + (!String.IsNullOrEmpty(nodeExe)));
   sb.AppendLine("NodeSource: " + (String.IsNullOrEmpty(nodeSource) ? "none" : nodeSource));
   sb.AppendLine("NodeVersion: " + (String.IsNullOrEmpty(nodeVersion) ? "none" : nodeVersion));
   if (!String.IsNullOrEmpty(nodeExe) && File.Exists(Path.Combine(studioDir, "server.cjs"))) {
    sb.AppendLine("ServerSyntaxCheck: " + RunShortCheck(nodeExe, "--check server.cjs", studioDir));
   } else {
    sb.AppendLine("ServerSyntaxCheck: SKIPPED");
   }
   if (File.Exists(dragonExe)) {
    sb.AppendLine("DragonStudioCheck: " + RunShortCheck(dragonExe, "check", hostDir));
   } else {
    sb.AppendLine("DragonStudioCheck: MISSING");
   }
   sb.AppendLine("StudioPort48766Listening: " + CheckPortListening(LauncherOps.StudioPort));
   string hbPath = Path.Combine(studioDir, "heartbeat");
   if (File.Exists(hbPath)) {
    double age = (DateTime.UtcNow - File.GetLastWriteTimeUtc(hbPath)).TotalSeconds;
    sb.AppendLine(String.Format("StudioHeartbeat: present (age={0:0.0}s, state={1})", age, File.ReadAllText(hbPath).Trim()));
   } else {
    sb.AppendLine("StudioHeartbeat: absent");
   }
   sb.AppendLine();

   sb.AppendLine("[LastLaunch]");
   sb.AppendLine(ReadTailLines(Path.Combine(hostDir, "last-launch.json"), 40));
   sb.AppendLine();

   sb.AppendLine("[Log: desktop-test/launcher.log (tail 40)]");
   sb.AppendLine(ReadTailLines(Path.Combine(hostDir, "launcher.log"), 40));
   sb.AppendLine();

   sb.AppendLine("[Log: desktop-test/status.log (tail 40)]");
   sb.AppendLine(ReadTailLines(Path.Combine(hostDir, "status.log"), 40));
   sb.AppendLine();

   sb.AppendLine("[Log: desktop-test/check.log (tail 40)]");
   sb.AppendLine(ReadTailLines(Path.Combine(hostDir, "check.log"), 40));
   sb.AppendLine();

   sb.AppendLine("[Log: WallpaperStudio/startup.log (tail 40)]");
   sb.AppendLine(ReadTailLines(Path.Combine(studioDir, "startup.log"), 40));
   sb.AppendLine();

   sb.AppendLine("[Log: WallpaperStudio/error.log (tail 40)]");
   sb.AppendLine(ReadTailLines(Path.Combine(studioDir, "error.log"), 40));

   string finalReport = Redact(sb.ToString());
   File.WriteAllText(reportPath, finalReport, new UTF8Encoding(false));

   if (consoleMode) {
    Console.WriteLine("诊断报告已生成（已完成用户名/路径/令牌脱敏）：");
    Console.WriteLine(reportPath);
   }
   if (openInExplorer) {
    try {
     string explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
     ProcessStartInfo psi = new ProcessStartInfo(explorer, "/select,\"" + reportPath + "\"");
     psi.UseShellExecute = false;
     using (Process p = Process.Start(psi)) { }
    } catch { }
   }
   return 0;
  } catch (Exception ex) {
   if (consoleMode) {
    Console.Error.WriteLine("生成诊断报告失败：" + ex.Message);
   }
   return 1;
  }
 }
}
