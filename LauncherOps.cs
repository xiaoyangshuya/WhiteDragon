using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32;

internal static class LauncherOps {
 internal const string Version = "0.9.3-rc5";
 internal const string PackageFamily = "OpenAI.Codex_2p2nqsd0c76g0";
 internal const string Aumid = "OpenAI.Codex_2p2nqsd0c76g0!App";
 internal const string ShortcutName = "ChatGPT - White Dragon 0.9.3-rc5.lnk";
 internal const int StudioPort = 48766;

 [ComImport]
 [Guid("00021401-0000-0000-C000-000000000046")]
 class ShellLinkCoClass { }

 [ComImport]
 [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 [Guid("000214F9-0000-0000-C000-000000000046")]
 interface IShellLinkW {
  void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int maxPath, IntPtr findData, uint flags);
  void GetIDList(out IntPtr idList);
  void SetIDList(IntPtr idList);
  void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder name, int maxName);
  void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string name);
  void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder dir, int maxPath);
  void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string dir);
  void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder args, int maxPath);
  void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string args);
  void GetHotkey(out short hotkey);
  void SetHotkey(short hotkey);
  void GetShowCmd(out int showCmd);
  void SetShowCmd(int showCmd);
  void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder iconPath, int maxPath, out int iconIndex);
  void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string iconPath, int iconIndex);
  void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string pathRel, uint reserved);
  void Resolve(IntPtr hwnd, uint flags);
  void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
 }

 internal static string GetDefaultInstallDir() {
  return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), @"Codex\WhiteDragon\" + Version);
 }

 internal static bool HasReparsePoint(string path) {
  try {
   if (!File.Exists(path) && !Directory.Exists(path)) return false;
   return (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0;
  } catch {
   return true;
  }
 }

 internal static string Sha256File(string path) {
  using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
  using (SHA256 sha = SHA256.Create()) {
   byte[] hash = sha.ComputeHash(fs);
   StringBuilder sb = new StringBuilder(hash.Length * 2);
   for (int i = 0; i < hash.Length; i++) {
    sb.Append(hash[i].ToString("X2"));
   }
   return sb.ToString();
  }
 }

 internal static string TryFindInstalledCodex(out string packageFullName) {
  packageFullName = "";
  string regPath = @"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
  using (RegistryKey key = Registry.CurrentUser.OpenSubKey(regPath)) {
   if (key == null) return null;
   string[] names = key.GetSubKeyNames();
   Array.Sort(names, StringComparer.OrdinalIgnoreCase);
   Array.Reverse(names);
   string windowsApps = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "WindowsApps");
   string prefix = Path.Combine(windowsApps, "OpenAI.Codex_");
   for (int i = 0; i < names.Length; i++) {
    string n = names[i];
    if (!n.StartsWith("OpenAI.Codex_", StringComparison.OrdinalIgnoreCase) || !n.EndsWith("__2p2nqsd0c76g0", StringComparison.OrdinalIgnoreCase)) continue;
    using (RegistryKey sub = key.OpenSubKey(n)) {
     if (sub == null) continue;
     string folder = sub.GetValue("PackageRootFolder") as string;
     if (String.IsNullOrEmpty(folder)) continue;
     string exe = Path.GetFullPath(Path.Combine(folder, @"app\ChatGPT.exe"));
     if (exe.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) && exe.EndsWith(@"__2p2nqsd0c76g0\app\ChatGPT.exe", StringComparison.OrdinalIgnoreCase) && File.Exists(exe) && !HasReparsePoint(exe)) {
      packageFullName = n;
      return exe;
     }
    }
   }
  }
  return null;
 }

 static bool IsValidNode(string filePath, out string versionText) {
  versionText = "";
  try {
   if (!File.Exists(filePath) || HasReparsePoint(filePath)) return false;
   FileVersionInfo fvi = FileVersionInfo.GetVersionInfo(filePath);
   if (fvi.FileMajorPart < 22) return false;
   versionText = fvi.FileVersion ?? (fvi.FileMajorPart.ToString() + ".x");
   return true;
  } catch {
   return false;
  }
 }

 internal static string TryFindNode(out string sourceKind, out string versionText) {
  sourceKind = "";
  versionText = "";
  string userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
  string cacheNode = Path.Combine(userProfile, @".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe");
  if (IsValidNode(cacheNode, out versionText)) {
   sourceKind = "codex-cache";
   return cacheNode;
  }
  string pfNode = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"nodejs\node.exe");
  if (IsValidNode(pfNode, out versionText)) {
   sourceKind = "program-files";
   return pfNode;
  }
  string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
  string[] parts = pathEnv.Split(';');
  for (int i = 0; i < parts.Length; i++) {
   try {
    string dir = parts[i].Trim().Trim('"');
    if (dir.Length == 0 || !Path.IsPathRooted(dir)) continue;
    string candidate = Path.Combine(dir, "node.exe");
    if (IsValidNode(candidate, out versionText)) {
     sourceKind = "path";
     return candidate;
    }
   } catch (ArgumentException) { }
  }
  return null;
 }

 internal static int CountRunningChatGpt() {
  int count = 0;
  Process[] list = Process.GetProcessesByName("ChatGPT");
  for (int i = 0; i < list.Length; i++) {
   using (Process p = list[i]) {
    try {
     string file = p.MainModule.FileName;
     if (file.IndexOf(@"\OpenAI.Codex_", StringComparison.OrdinalIgnoreCase) >= 0 && file.EndsWith(@"__2p2nqsd0c76g0\app\ChatGPT.exe", StringComparison.OrdinalIgnoreCase)) {
      count++;
     }
    } catch { }
   }
  }
  return count;
 }

 internal static void CountRunningDragonStudio(string ownDragonExe, out int ownCount, out int otherCount) {
  ownCount = 0;
  otherCount = 0;
  string expected = Path.GetFullPath(ownDragonExe);
  Process[] list = Process.GetProcessesByName("DragonStudio");
  for (int i = 0; i < list.Length; i++) {
   using (Process p = list[i]) {
    try {
     string file = Path.GetFullPath(p.MainModule.FileName);
     if (String.Equals(file, expected, StringComparison.OrdinalIgnoreCase)) ownCount++;
     else otherCount++;
    } catch { }
   }
  }
 }

 internal static List<Process> GetOwnDragonProcesses(string ownDragonExe) {
  List<Process> matched = new List<Process>();
  string expected = Path.GetFullPath(ownDragonExe);
  Process[] list = Process.GetProcessesByName("DragonStudio");
  for (int i = 0; i < list.Length; i++) {
   Process p = list[i];
   try {
    string file = Path.GetFullPath(p.MainModule.FileName);
    if (String.Equals(file, expected, StringComparison.OrdinalIgnoreCase)) {
     matched.Add(p);
     continue;
    }
   } catch { }
   p.Dispose();
  }
  return matched;
 }

 internal static string GetLaunchResult(string logText) {
  string result = "pending";
  if (String.IsNullOrEmpty(logText)) return result;
  string[] lines = Regex.Split(logText, @"\r?\n");
  for (int i = 0; i < lines.Length; i++) {
   string line = lines[i];
   if (Regex.IsMatch(line, @"\[host [^\]]+\] (Stopped:|Already running|Invalid argument|Unexpected startup|Desktop exited|Package path check failed)")) {
    return "failed";
   }
   Match m = Regex.Match(line, @"\[host [^\]]+\] pages=\d+ local=\d+ active=([0-9]+) ");
   if (m.Success) {
    int active;
    if (int.TryParse(m.Groups[1].Value, out active) && active > 0) result = "ready";
    else result = "pending";
   }
  }
  return result;
 }

 internal static void SelfTestLaunchResult() {
  string ready = "[host 1] pages=1 local=1 active=1 applied";
  if (GetLaunchResult(ready) != "ready") throw new InvalidOperationException("Launch state test failed: ready");
  if (GetLaunchResult("[host 2] pages=1 local=0 active=0 waiting") != "pending") throw new InvalidOperationException("Launch state test failed: waiting");
  if (GetLaunchResult("[host 1] Already running.") != "failed") throw new InvalidOperationException("Launch state test failed: already running");
  if (GetLaunchResult(ready + Environment.NewLine + "[host 1] Stopped: IOError") != "failed") throw new InvalidOperationException("Launch state test failed: stopped");
  if (GetLaunchResult("") != "pending") throw new InvalidOperationException("Launch state test failed: empty");
 }

 internal static bool TestRestoreReceipt(string record, int hostId) {
  if (String.IsNullOrEmpty(record)) return false;
  return Regex.IsMatch(record, @"(?m)\[host " + hostId.ToString() + @"\] Restore complete\.\r?$");
 }

 internal static void SelfTestRestoreReceipt() {
  if (!TestRestoreReceipt("[host 42] Restore complete.", 42)) throw new InvalidOperationException("Restore receipt test failed: match");
  if (TestRestoreReceipt("[host 24] Restore complete.", 42)) throw new InvalidOperationException("Restore receipt test failed: wrong pid");
  if (TestRestoreReceipt("[host 42] Restore requested.", 42)) throw new InvalidOperationException("Restore receipt test failed: wrong state");
 }

 internal static string ReadFileSliceFromOffset(string path, long offset) {
  using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite)) {
   if (offset > fs.Length) offset = 0;
   fs.Seek(offset, SeekOrigin.Begin);
   using (StreamReader sr = new StreamReader(fs, Encoding.UTF8, true)) {
    return sr.ReadToEnd();
   }
  }
 }

 internal static string ReadTailText(string path, int maxLines) {
  List<string> lines = new List<string>();
  using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
  using (StreamReader sr = new StreamReader(fs, Encoding.UTF8, true)) {
   string line;
   while ((line = sr.ReadLine()) != null) lines.Add(line);
  }
  int start = Math.Max(0, lines.Count - maxLines);
  StringBuilder sb = new StringBuilder();
  for (int i = start; i < lines.Count; i++) sb.AppendLine(lines[i]);
  return sb.ToString();
 }

 internal sealed class ManifestEntry {
  internal string Hash;
  internal string RelativePath;
 }

 internal static List<ManifestEntry> ReadManifest(string root) {
  string manifestPath = Path.Combine(root, "manifest.sha256");
  if (!File.Exists(manifestPath) || HasReparsePoint(manifestPath)) {
   throw new FileNotFoundException("缺少完整性清单 manifest.sha256，请完整解压发行包。");
  }
  List<ManifestEntry> entries = new List<ManifestEntry>();
  string[] lines = File.ReadAllLines(manifestPath, Encoding.UTF8);
  for (int i = 0; i < lines.Length; i++) {
   string line = lines[i].Trim();
   if (line.Length == 0) continue;
   Match m = Regex.Match(line, @"^([a-fA-F0-9]{64})\s+\*?(.+)$");
   if (!m.Success) throw new InvalidDataException("manifest.sha256 格式无效。");
   string rel = m.Groups[2].Value.Trim().Replace('/', '\\');
   if (Path.IsPathRooted(rel) || rel.Contains("..")) throw new InvalidDataException("manifest.sha256 包含非法路径。");
   ManifestEntry entry = new ManifestEntry();
   entry.Hash = m.Groups[1].Value.ToUpperInvariant();
   entry.RelativePath = rel;
   entries.Add(entry);
  }
  if (entries.Count == 0) throw new InvalidDataException("manifest.sha256 为空。");
  return entries;
 }

 internal static bool VerifyManifestSummary(string root, out string summary) {
  try {
   List<ManifestEntry> entries = ReadManifest(root);
   int missing = 0;
   int mismatch = 0;
   for (int i = 0; i < entries.Count; i++) {
    string file = Path.Combine(root, entries[i].RelativePath);
    if (!File.Exists(file) || HasReparsePoint(file)) {
     missing++;
     continue;
    }
    if (!String.Equals(Sha256File(file), entries[i].Hash, StringComparison.OrdinalIgnoreCase)) {
     mismatch++;
    }
   }
   if (missing == 0 && mismatch == 0) {
    summary = String.Format("OK ({0} files verified)", entries.Count);
    return true;
   }
   summary = String.Format("FAIL (total={0}, missing={1}, mismatch={2})", entries.Count, missing, mismatch);
   return false;
  } catch (Exception ex) {
   summary = ex.Message;
   return false;
  }
 }

 static string ReadShortcutTarget(string linkPath) {
  IShellLinkW link = (IShellLinkW)new ShellLinkCoClass();
  try {
   IPersistFile pf = (IPersistFile)link;
   pf.Load(linkPath, 0);
   StringBuilder sb = new StringBuilder(1024);
   link.GetPath(sb, sb.Capacity, IntPtr.Zero, 0);
   return sb.ToString();
  } finally {
   Marshal.ReleaseComObject(link);
  }
 }

 static void CreateAndVerifyShortcut(string linkPath, string targetExe, string workDir, string iconPath, int iconIndex) {
  if (File.Exists(linkPath)) {
   string existing = ReadShortcutTarget(linkPath);
   if (!String.Equals(Path.GetFullPath(existing), Path.GetFullPath(targetExe), StringComparison.OrdinalIgnoreCase)) {
    throw new InvalidOperationException("同名快捷方式已指向其他位置：" + linkPath);
   }
  }
  string parent = Path.GetDirectoryName(linkPath);
  if (!String.IsNullOrEmpty(parent) && !Directory.Exists(parent)) Directory.CreateDirectory(parent);
  IShellLinkW link = (IShellLinkW)new ShellLinkCoClass();
  try {
   link.SetPath(targetExe);
   link.SetWorkingDirectory(workDir);
   link.SetDescription("ChatGPT with White Dragon " + Version);
   link.SetShowCmd(1);
   link.SetIconLocation(iconPath, iconIndex);
   IPersistFile pf = (IPersistFile)link;
   pf.Save(linkPath, true);
  } finally {
   Marshal.ReleaseComObject(link);
  }
  string verified = ReadShortcutTarget(linkPath);
  if (!String.Equals(Path.GetFullPath(verified), Path.GetFullPath(targetExe), StringComparison.OrdinalIgnoreCase)) {
   throw new InvalidOperationException("快捷方式校验失败：" + linkPath);
  }
 }

 internal static int RunRestore(string root, bool checkOnly, bool consoleMode) {
  if (checkOnly) {
   try {
    SelfTestRestoreReceipt();
    if (consoleMode) Console.WriteLine("PASS restore acknowledgement and host identity");
    return 0;
   } catch (Exception ex) {
    if (consoleMode) Console.Error.WriteLine("FAIL " + ex.Message);
    return 1;
   }
  }
  string hostDir = Path.Combine(root, "desktop-test");
  string dragonExe = Path.Combine(hostDir, "DragonStudio.exe");
  List<Process> running = GetOwnDragonProcesses(dragonExe);
  if (running.Count != 1) {
   for (int i = 0; i < running.Count; i++) running[i].Dispose();
   if (consoleMode) Console.Error.WriteLine("未检测到本目录唯一运行中的白龙宿主进程，请从当前启动白龙的目录执行恢复。");
   return 2;
  }
  using (Process hostProc = running[0]) {
   int hostId = hostProc.Id;
   string logPath = Path.Combine(hostDir, "status.log");
   string flagPath = Path.Combine(hostDir, "stop.flag");
   if (File.Exists(flagPath) && File.Exists(logPath)) {
    try {
     string tail = ReadTailText(logPath, 30);
     if (TestRestoreReceipt(tail, hostId)) {
      if (consoleMode) Console.WriteLine("白龙已处于恢复状态。");
      return 0;
     }
    } catch { }
   }
   long offset = 0;
   try {
    offset = File.Exists(logPath) ? new FileInfo(logPath).Length : 0;
    File.WriteAllText(flagPath, "restore", Encoding.ASCII);
   } catch (Exception ex) {
    if (consoleMode) Console.Error.WriteLine("无法读取宿主日志或写入 stop.flag，请检查目录权限：" + ex.Message);
    return 3;
   }
   if (consoleMode) Console.WriteLine("已发送恢复请求，正在等待当前宿主确认...");
   Stopwatch clock = Stopwatch.StartNew();
   while (clock.Elapsed.TotalSeconds < 15.0) {
    Thread.Sleep(300);
    try {
     if (File.Exists(logPath)) {
      string appended = ReadFileSliceFromOffset(logPath, offset);
      if (TestRestoreReceipt(appended, hostId)) {
       if (consoleMode) Console.WriteLine("宿主已确认恢复原界面，客户端保持打开状态。");
       return 0;
      }
     }
    } catch (IOException) { }
    if (hostProc.HasExited) break;
   }
   if (consoleMode) Console.Error.WriteLine("未能在 15 秒内收到宿主恢复确认，请检查 desktop-test\\status.log。");
   return 4;
  }
 }

 internal static int RunInstall(string root, bool checkOnly, string portablePath, bool createDesktopShortcut, bool consoleMode) {
  try {
   List<ManifestEntry> entries = ReadManifest(root);
   for (int i = 0; i < entries.Count; i++) {
    string src = Path.Combine(root, entries[i].RelativePath);
    if (!File.Exists(src) || HasReparsePoint(src)) {
     throw new FileNotFoundException("发行文件缺失或异常：" + entries[i].RelativePath);
    }
    if (!String.Equals(Sha256File(src), entries[i].Hash, StringComparison.OrdinalIgnoreCase)) {
     throw new InvalidDataException("发行文件哈希不匹配：" + entries[i].RelativePath);
    }
   }
   string nodeSource;
   string nodeVersion;
   string nodeExe = TryFindNode(out nodeSource, out nodeVersion);
   if (String.IsNullOrEmpty(nodeExe)) {
    throw new FileNotFoundException("未找到 Node.js 22 或更高版本，请先安装后再继续。");
   }
   if (checkOnly) {
    if (consoleMode) {
     Console.WriteLine(String.Format("PASS 完整性校验通过：{0} 个文件哈希一致，Node.js {1} ({2})。", entries.Count, nodeVersion, nodeSource));
    }
    return 0;
   }

   bool isPortable = !String.IsNullOrEmpty(portablePath);
   string dest = isPortable ? Path.GetFullPath(portablePath) : GetDefaultInstallDir();
   string normSrc = Path.GetFullPath(root).TrimEnd('\\');
   string normDest = Path.GetFullPath(dest).TrimEnd('\\');

   List<ManifestEntry> toCopy = new List<ManifestEntry>(entries);
   ManifestEntry manifestItem = new ManifestEntry();
   manifestItem.RelativePath = "manifest.sha256";
   manifestItem.Hash = Sha256File(Path.Combine(root, "manifest.sha256"));
   toCopy.Add(manifestItem);

   if (!String.Equals(normSrc, normDest, StringComparison.OrdinalIgnoreCase)) {
    for (int i = 0; i < toCopy.Count; i++) {
     string src = Path.Combine(root, toCopy[i].RelativePath);
     string dst = Path.Combine(dest, toCopy[i].RelativePath);
     if (File.Exists(dst) && !String.Equals(Sha256File(src), Sha256File(dst), StringComparison.OrdinalIgnoreCase)) {
      throw new InvalidOperationException("目标目录已存在内容不同的文件，请先备份后再安装：" + dst);
     }
    }
    for (int i = 0; i < toCopy.Count; i++) {
     string src = Path.Combine(root, toCopy[i].RelativePath);
     string dst = Path.Combine(dest, toCopy[i].RelativePath);
     string dir = Path.GetDirectoryName(dst);
     if (!String.IsNullOrEmpty(dir) && !Directory.Exists(dir)) Directory.CreateDirectory(dir);
     if (!File.Exists(dst)) File.Copy(src, dst, false);
    }
    for (int i = 0; i < toCopy.Count; i++) {
     string dst = Path.Combine(dest, toCopy[i].RelativePath);
     if (!File.Exists(dst) || !String.Equals(Sha256File(dst), toCopy[i].Hash, StringComparison.OrdinalIgnoreCase)) {
      throw new InvalidDataException("安装后校验失败：" + toCopy[i].RelativePath);
     }
    }
   }

   if (consoleMode) Console.WriteLine("文件安装并校验完成：" + dest);
   if (isPortable) return 0;

   string entryExe = Path.Combine(dest, "WhiteDragon.exe");
   string pkgFullName;
   string codexExe = TryFindInstalledCodex(out pkgFullName);
   string iconPath = !String.IsNullOrEmpty(codexExe) ? codexExe : Path.Combine(Environment.SystemDirectory, "shell32.dll");
   int iconIndex = !String.IsNullOrEmpty(codexExe) ? 0 : 14;

   string startMenuLink = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), ShortcutName);
   CreateAndVerifyShortcut(startMenuLink, entryExe, dest, iconPath, iconIndex);
   if (consoleMode) Console.WriteLine("开始菜单快捷方式已就绪：" + startMenuLink);

   if (createDesktopShortcut) {
    string desktopLink = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), ShortcutName);
    CreateAndVerifyShortcut(desktopLink, entryExe, dest, iconPath, iconIndex);
    if (consoleMode) Console.WriteLine("桌面快捷方式已就绪：" + desktopLink);
   }

   if (consoleMode) Console.WriteLine("安装完成。启动前请确保已从系统托盘完全退出官方客户端。");
   return 0;
  } catch (Exception ex) {
   if (consoleMode) Console.Error.WriteLine("安装未完成：" + ex.Message);
   return 1;
  }
 }

 internal static int RunWallpapers(string root, bool manual, bool consoleMode) {
  try {
   string nodeSource;
   string nodeVersion;
   string nodeExe = TryFindNode(out nodeSource, out nodeVersion);
   if (String.IsNullOrEmpty(nodeExe)) {
    if (consoleMode) Console.Error.WriteLine("未找到 Node.js 22 或更高版本，无法启动壁纸管理器。");
    return 8;
   }
   string studioDir = Path.Combine(root, "WallpaperStudio");
   string serverScript = Path.Combine(studioDir, "server.cjs");
   if (!File.Exists(serverScript) || HasReparsePoint(serverScript)) {
    if (consoleMode) Console.Error.WriteLine("缺少壁纸管理器脚本：" + serverScript);
    return 2;
   }
   bool ownAlive = CheckStudioSessionAlive(studioDir, StudioPort);
   if (ownAlive && IsOwnStudioStale(studioDir, StudioPort)) {
    int ownDragon;
    int otherDragon;
    CountRunningDragonStudio(Path.Combine(root, @"desktop-test\DragonStudio.exe"), out ownDragon, out otherDragon);
    if (otherDragon == 0) {
     string staleDetail;
     if (TryReclaimOwnStaleStudio(studioDir, StudioPort, out staleDetail)) {
      Stopwatch freeClock = Stopwatch.StartNew();
      while (freeClock.ElapsedMilliseconds < 1200 && FindListeningPidOnPort(StudioPort) > 0) Thread.Sleep(100);
      ownAlive = false;
     }
    }
   }
   if (!manual && ownAlive) return 0;
   if (!ownAlive && FindListeningPidOnPort(StudioPort) > 0) {
    int ownDragon;
    int otherDragon;
    CountRunningDragonStudio(Path.Combine(root, @"desktop-test\DragonStudio.exe"), out ownDragon, out otherDragon);
    if (otherDragon == 0) {
     string reclaimDetail;
     if (TryReclaimStaleWhiteDragonStudio(root, StudioPort, out reclaimDetail)) {
      Stopwatch freeClock = Stopwatch.StartNew();
      while (freeClock.ElapsedMilliseconds < 1200 && FindListeningPidOnPort(StudioPort) > 0) Thread.Sleep(100);
     }
    }
   }
   ProcessStartInfo psi = new ProcessStartInfo(nodeExe, manual ? "server.cjs --manual" : "server.cjs");
   psi.WorkingDirectory = studioDir;
   psi.UseShellExecute = false;
   psi.CreateNoWindow = true;
   using (Process p = Process.Start(psi)) {
    if (p == null) {
     if (consoleMode) Console.Error.WriteLine("壁纸管理器启动失败。");
     return 1;
    }
   }
   if (!manual) {
    Stopwatch readyClock = Stopwatch.StartNew();
    while (readyClock.ElapsedMilliseconds < 3000) {
     if (CheckStudioSessionAlive(studioDir, StudioPort)) return 0;
     Thread.Sleep(150);
    }
    if (consoleMode) Console.Error.WriteLine("壁纸服务后台启动后未能在 3 秒内就绪。");
    return 1;
   }
   if (consoleMode && manual) Console.WriteLine("已启动壁纸管理器（Node.js " + nodeVersion + "，" + nodeSource + "）。");
   return 0;
  } catch (Exception ex) {
   if (consoleMode) Console.Error.WriteLine("壁纸管理器启动失败：" + ex.Message);
   return 1;
  }
 }

 [DllImport("iphlpapi.dll", SetLastError = true)]
 static extern uint GetExtendedTcpTable(IntPtr pTcpTable, ref int dwOutBufLen, bool sort, int ipVersion, int tblClass, uint reserved);

 static bool PostStudioEndpoint(string studioDir, int port, string endpoint, int timeoutMs) {
  try {
   string sessionPath = Path.Combine(studioDir, "session");
   if (!File.Exists(sessionPath) || HasReparsePoint(sessionPath)) return false;
   string token = File.ReadAllText(sessionPath, Encoding.UTF8).Trim();
   if (!Regex.IsMatch(token, @"^[a-f0-9]{48}$")) return false;
   string origin = "http://127.0.0.1:" + port.ToString();
   HttpWebRequest req = (HttpWebRequest)WebRequest.Create(origin + endpoint);
   req.Proxy = null;
   req.AllowAutoRedirect = false;
   req.Method = "POST";
   req.ContentLength = 0;
   req.Timeout = timeoutMs;
   req.ReadWriteTimeout = timeoutMs;
   req.Headers["Origin"] = origin;
   req.Headers["X-Studio"] = token;
   using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse()) {
    return (int)resp.StatusCode == 200;
   }
  } catch {
   return false;
  }
 }

 internal static bool CheckStudioSessionAlive(string studioDir, int port) {
  return PostStudioEndpoint(studioDir, port, "/status", 700);
 }

 internal static bool TryRequestStudioShutdown(string studioDir, int port) {
  return PostStudioEndpoint(studioDir, port, "/shutdown", 700);
 }

 internal static bool IsOwnStudioStale(string studioDir, int port) {
  int pid = FindListeningPidOnPort(port);
  if (pid <= 0) return false;
  try {
   using (Process proc = Process.GetProcessById(pid)) {
    if (!String.Equals(proc.ProcessName, "node", StringComparison.OrdinalIgnoreCase)) return false;
    DateTime startUtc = proc.StartTime.ToUniversalTime();
    string[] scripts = new string[] { "server.cjs", "usage.cjs", "tokens.cjs", "library.cjs" };
    for (int i = 0; i < scripts.Length; i++) {
     string scriptPath = Path.Combine(studioDir, scripts[i]);
     if (File.Exists(scriptPath) && File.GetLastWriteTimeUtc(scriptPath) > startUtc.AddSeconds(1)) return true;
    }
    return false;
   }
  } catch {
   return false;
  }
 }

 internal static bool TryReclaimOwnStaleStudio(string studioDir, int port, out string detail) {
  detail = "";
  if (!CheckStudioSessionAlive(studioDir, port)) {
   detail = "Own studio session not active";
   return false;
  }
  int pid = FindListeningPidOnPort(port);
  if (pid <= 0) {
   detail = "No listening PID found on port " + port.ToString();
   return false;
  }
  Process targetProc = null;
  try {
   targetProc = Process.GetProcessById(pid);
   if (!String.Equals(targetProc.ProcessName, "node", StringComparison.OrdinalIgnoreCase)) {
    detail = "Port " + port.ToString() + " held by non-node process " + targetProc.ProcessName + " (PID=" + pid.ToString() + ")";
    return false;
   }
   if (TryRequestStudioShutdown(studioDir, port)) {
    if (targetProc.WaitForExit(800)) {
     detail = "Gracefully stopped stale own WallpaperStudio (PID=" + pid.ToString() + ")";
     return true;
    }
   }
   try {
    if (!targetProc.HasExited) {
     targetProc.Kill();
     targetProc.WaitForExit(2000);
    }
   } catch { }
   if (targetProc.HasExited) {
    detail = "Reclaimed stale own WallpaperStudio (PID=" + pid.ToString() + ")";
    return true;
   }
   detail = "Failed to stop stale own WallpaperStudio (PID=" + pid.ToString() + ")";
   return false;
  } catch (Exception ex) {
   detail = "Own studio reclaim error: " + ex.GetType().Name + " / " + ex.Message;
   return false;
  } finally {
   if (targetProc != null) targetProc.Dispose();
  }
 }

 internal static int FindListeningPidOnPort(int port) {
  int size = 0;
  const int afInet = 2;
  const int tcpTableOwnerPidListener = 3;
  GetExtendedTcpTable(IntPtr.Zero, ref size, true, afInet, tcpTableOwnerPidListener, 0);
  if (size <= 0) return 0;
  IntPtr buffer = Marshal.AllocHGlobal(size);
  try {
   uint ret = GetExtendedTcpTable(buffer, ref size, true, afInet, tcpTableOwnerPidListener, 0);
   if (ret != 0) return 0;
   int count = Marshal.ReadInt32(buffer);
   IntPtr rowPtr = new IntPtr(buffer.ToInt64() + 4);
   for (int i = 0; i < count; i++) {
    uint localAddr = (uint)Marshal.ReadInt32(rowPtr, 4);
    int rawPort = Marshal.ReadInt32(rowPtr, 8);
    int localPort = ((rawPort & 0xFF) << 8) | ((rawPort >> 8) & 0xFF);
    int pid = Marshal.ReadInt32(rowPtr, 20);
    // 127.0.0.1 in network byte order is 0x0100007F; 0.0.0.0 is 0
    if (localPort == port && (localAddr == 0x0100007Fu || localAddr == 0u) && pid > 0) {
     return pid;
    }
    rowPtr = new IntPtr(rowPtr.ToInt64() + 24);
   }
   return 0;
  } finally {
   Marshal.FreeHGlobal(buffer);
  }
 }

 internal static bool TryReclaimStaleWhiteDragonStudio(string currentRoot, int port, out string detail) {
  detail = "";
  int pid = FindListeningPidOnPort(port);
  if (pid <= 0) {
   detail = "No listening PID found on port " + port.ToString();
   return false;
  }
  Process targetProc = null;
  try {
   targetProc = Process.GetProcessById(pid);
   if (!String.Equals(targetProc.ProcessName, "node", StringComparison.OrdinalIgnoreCase)) {
    detail = "Port " + port.ToString() + " held by non-node process " + targetProc.ProcessName + " (PID=" + pid.ToString() + ")";
    return false;
   }
   string normCurrent = Path.GetFullPath(currentRoot).TrimEnd('\\');
   List<string> candidateRoots = new List<string>();
   try {
    DirectoryInfo parent = Directory.GetParent(normCurrent);
    if (parent != null && parent.Exists) {
     DirectoryInfo[] siblings = parent.GetDirectories();
     for (int i = 0; i < siblings.Length; i++) candidateRoots.Add(siblings[i].FullName);
    }
   } catch { }
   try {
    string installedBase = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), @"Codex\WhiteDragon");
    if (Directory.Exists(installedBase)) {
     string[] dirs = Directory.GetDirectories(installedBase);
     for (int i = 0; i < dirs.Length; i++) candidateRoots.Add(dirs[i]);
    }
   } catch { }

   HashSet<string> visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
   for (int i = 0; i < candidateRoots.Count; i++) {
    string dir;
    try { dir = Path.GetFullPath(candidateRoots[i]).TrimEnd('\\'); } catch { continue; }
    if (String.Equals(dir, normCurrent, StringComparison.OrdinalIgnoreCase)) continue;
    if (!visited.Add(dir)) continue;
    string studio = Path.Combine(dir, "WallpaperStudio");
    if (!CheckStudioSessionAlive(studio, port)) continue;

    string label = Path.GetFileName(dir);
    if (TryRequestStudioShutdown(studio, port)) {
     if (targetProc.WaitForExit(800)) {
      detail = "Gracefully stopped idle WhiteDragon studio from " + label + " (PID=" + pid.ToString() + ")";
      return true;
     }
    }
    try {
     if (!targetProc.HasExited) {
      targetProc.Kill();
      targetProc.WaitForExit(2000);
     }
    } catch { }
    if (targetProc.HasExited) {
     detail = "Reclaimed idle WhiteDragon studio from " + label + " (PID=" + pid.ToString() + ")";
     return true;
    }
    detail = "Failed to stop stale WhiteDragon studio from " + label + " (PID=" + pid.ToString() + ")";
    return false;
   }
   detail = "Port " + port.ToString() + " held by unrecognized node PID=" + pid.ToString();
   return false;
  } catch (Exception ex) {
   detail = "Port reclaim check error: " + ex.GetType().Name + " / " + ex.Message;
   return false;
  } finally {
   if (targetProc != null) targetProc.Dispose();
  }
 }
}
