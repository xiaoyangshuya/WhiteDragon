using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Windows.Forms;
using System.Reflection;
[assembly:AssemblyTitle("WhiteDragon")]
[assembly:AssemblyDescription("WhiteDragon 启动器")]
class Launcher {
 static readonly string root=AppDomain.CurrentDomain.BaseDirectory;
 static readonly string host=Path.Combine(root,@"desktop-test");
 static readonly string studio=Path.Combine(root,@"WallpaperStudio");
 static readonly string powershell=Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe");
 static readonly string dragon=Path.Combine(host,"DragonStudio.exe");
 static void Log(string s){
  try{File.AppendAllText(Path.Combine(host,"launcher.log"),DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff")+" "+s+Environment.NewLine);}catch(IOException){}catch(UnauthorizedAccessException){}
 }
 static Process Hidden(string file,string args,string dir){
  return Process.Start(new ProcessStartInfo(file,args){WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden});
 }
 static bool Running(){
  foreach(var p in Process.GetProcessesByName("ChatGPT"))using(p){
   try{
    string path=p.MainModule.FileName;
    if(path.IndexOf(@"\OpenAI.Codex_",StringComparison.OrdinalIgnoreCase)>=0 && path.EndsWith(@"__2p2nqsd0c76g0\app\ChatGPT.exe",StringComparison.OrdinalIgnoreCase))return true;
   }catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
  }
  return false;
 }
 static int Official(string reason){
  Log(reason+" - official app activation");
  try{
   using(Process p=Process.Start(new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),@"shell:AppsFolder\OpenAI.Codex_2p2nqsd0c76g0!App"){UseShellExecute=false})){}
   return 0;
  }catch(Exception e){Log(e.Message);MessageBox.Show("无法打开 ChatGPT，请从开始菜单启动。","WhiteDragon");return 1;}
 }
 static string Node(){
  var cache=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe");
  foreach(string f in new[]{cache,Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"nodejs\node.exe")})
   if(File.Exists(f)&&FileVersionInfo.GetVersionInfo(f).FileMajorPart>=22)return f;
  foreach(string raw in (Environment.GetEnvironmentVariable("PATH")??"").Split(';')){
   try{
    string dir=raw.Trim().Trim('"');
    if(dir.Length==0||!Path.IsPathRooted(dir))continue;
    string f=Path.Combine(dir,"node.exe");
    if(File.Exists(f)&&FileVersionInfo.GetVersionInfo(f).FileMajorPart>=22)return f;
   }catch(ArgumentException){}
  }
  throw new FileNotFoundException("Node 22+ unavailable");
 }
 static int Run(string[] args){
  bool check=args.Length==1&&args[0]=="check";
  if(args.Length!=0&&!check)return 2;
  try{
   if(!check&&Running())return Official("Already running");
   var node=Node();
   if(!File.Exists(dragon)||!File.Exists(Path.Combine(studio,"server.cjs"))||!File.Exists(Path.Combine(host,"Activate.ps1")))throw new FileNotFoundException("Missing WhiteDragon files");
   Environment.SetEnvironmentVariable("PATH",Path.GetDirectoryName(node)+";"+Environment.GetEnvironmentVariable("PATH"));
   var psArgs="-NoLogo -NoProfile -NonInteractive -File \"Activate.ps1\" ";
   if(check){
    using(var self=Hidden(dragon,"check",host)){self.WaitForExit();if(self.ExitCode!=0)return 1;}
    using(var js=Hidden(node,"--check server.cjs",studio)){js.WaitForExit();if(js.ExitCode!=0)return 1;}
    using(var test=Hidden(powershell,psArgs+"-SelfTest",host)){test.WaitForExit();return test.ExitCode;}
   }
   Log("Launch");
   using(var ps=Hidden(powershell,psArgs+"-Fast",host)){
    try{using(var server=Hidden(node,"server.cjs",studio)){}}
    catch(Exception e){Log("Wallpaper: "+e.Message);}
    if(!ps.WaitForExit(41000)){Log("Activation still pending");return 6;}
    int result=ps.ExitCode;
    Log("Activation result "+result);
    if(result==0)return 0;
    if(result==4)return Official("Existing session");
    if(Running()){Log("ChatGPT open, theme unconfirmed");return result;}
    return Official("Plugin unavailable");
   }
  }catch(Exception e){Log(e.Message);return check?1:Official("Launch error");}
 }
 [STAThread] static int Main(string[] args){
  if(args.Length!=0)return Run(args);
  bool owner;
  using(var gate=new Mutex(true,@"Local\WhiteDragon.Launch",out owner)){
   if(!owner){Log("Coalesced duplicate click");return 0;}
   try{return Run(args);}finally{gate.ReleaseMutex();}
  }
 }
}
