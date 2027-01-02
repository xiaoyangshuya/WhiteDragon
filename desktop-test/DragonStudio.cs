using System;
using System.Linq;
using System.Collections.Generic;
using System.IO;
using System.IO.Pipes;
using System.Threading;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Text;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using D=System.Collections.Generic.Dictionary<string,object>;

[assembly: AssemblyTitle("DragonStudio")]
[assembly: AssemblyDescription("WhiteDragon 桌面主题宿主")]
[assembly: AssemblyProduct("WhiteDragon")]
[assembly: AssemblyCompany("WhiteDragon Community")]
[assembly: AssemblyCopyright("Copyright (c) WhiteDragon contributors")]
[assembly: AssemblyVersion("0.9.3.5")]
[assembly: AssemblyFileVersion("0.9.3.5")]
[assembly: AssemblyInformationalVersion("0.9.3-rc5")]

class DragonDesktop {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
 struct SI {public int cb; public string reserved,desktop,title; public int x,y,w,h,xchars,ychars,attr,flags; public short show,cb2; public IntPtr extra,input,output,error;}
 [StructLayout(LayoutKind.Sequential)]
 struct PI {public IntPtr process,thread;public int pid,tid;}
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern bool CreateProcess(string exe,StringBuilder command,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string dir,ref SI si,out PI pi);
 [DllImport("kernel32.dll")]static extern bool CloseHandle(IntPtr handle);
 static JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=64000000};
 static string root=AppDomain.CurrentDomain.BaseDirectory;
 static string home=Path.GetFullPath(Path.Combine(root,".."));
 static AnonymousPipeServerStream tx,rx;
 static int id;
 static bool checkOnly;
 static string tag=Process.GetCurrentProcess().Id.ToString();
 static string Installed(){
  var path=@"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
  using(var key=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(path)){
   if(key==null)throw new InvalidOperationException("Package registry unavailable");
   foreach(string n in key.GetSubKeyNames().Where(k=>k.StartsWith("OpenAI.Codex_")&&k.EndsWith("__2p2nqsd0c76g0")).OrderByDescending(k=>k)){
    using(var k=key.OpenSubKey(n)){
     string folder=k.GetValue("PackageRootFolder") as string;
     if(String.IsNullOrEmpty(folder))continue;
     string file=Path.GetFullPath(Path.Combine(folder,@"app\ChatGPT.exe"));
     if(File.Exists(file))return file;
    }
   }
  }
  throw new FileNotFoundException("ChatGPT desktop not registered");
 }
 static void Log(string msg){
  try{Console.WriteLine(msg);}catch{}
  try{File.AppendAllText(Path.Combine(root,checkOnly?"check.log":"status.log"),DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff")+" [host "+tag+"] "+msg+Environment.NewLine);}catch(Exception e){try{Console.Error.WriteLine("Log error: "+e.Message);}catch{}}
 }
 static Process Start(string exe) {
  tx=new AnonymousPipeServerStream(PipeDirection.Out,HandleInheritability.Inheritable);
  rx=new AnonymousPipeServerStream(PipeDirection.In,HandleInheritability.Inheritable);
  string args=" --remote-debugging-pipe --remote-debugging-io-pipes="+tx.GetClientHandleAsString()+","+rx.GetClientHandleAsString();
  var si=new SI();si.cb=Marshal.SizeOf(si);PI pi;
  if(!CreateProcess(exe,new StringBuilder("\""+exe+"\""+args),IntPtr.Zero,IntPtr.Zero,true,0,IntPtr.Zero,Path.GetDirectoryName(exe),ref si,out pi))
   throw new System.ComponentModel.Win32Exception();
  CloseHandle(pi.thread);CloseHandle(pi.process);
  tx.DisposeLocalCopyOfClientHandle();rx.DisposeLocalCopyOfClientHandle();
  return Process.GetProcessById(pi.pid);
 }
 static D Call(string method,object parameters,string session=null,FrameCodec.Payload frameData=null){
  D request=new D{{"id",++id},{"method",method},{"params",parameters}};
  if(session!=null)request["sessionId"]=session;
  int count;byte[] msg;
  string envelope=json.Serialize(request);
  if(frameData==null){msg=Encoding.UTF8.GetBytes(envelope+"\0");count=msg.Length;}
  else msg=FrameCodec.Pack(envelope,frameData,out count);
  var task=Task.Run<D>(()=>{
   tx.Write(msg,0,count);tx.Flush();
   using(var buf=new MemoryStream()){
    for(;;){
      int ch=rx.ReadByte();if(ch<0)throw new EndOfStreamException();
      if(ch!=0){buf.WriteByte((byte)ch);continue;}
      D packet=json.Deserialize<D>(Encoding.UTF8.GetString(buf.ToArray()));buf.SetLength(0);
      if(!packet.ContainsKey("id")||Convert.ToInt32(packet["id"])!=id)continue;
      if(packet.ContainsKey("error"))return null;
      return (D)packet["result"];
    }
   }
  });
  if(!task.Wait(18000))throw new TimeoutException(method);
  return task.Result;
 }
 static string Run(D page,string code){return WithPage(page,send=>send(code));}
 static string WithPage(D page,Func<Func<string,string>,string> work){
  string tid=(string)page["targetId"];
  D a=Call("Target.attachToTarget",new {targetId=tid,flatten=true});if(a==null)return "not-attached";
  string session=(string)a["sessionId"];
  try{
   D tree=Call("Page.getFrameTree",new {},session);if(tree==null)return "no-frame";
   var frame=(D)((D)tree["frameTree"])["frame"];
   if(!((string)frame["url"]).StartsWith("app://-/",StringComparison.Ordinal))return "skip";
   D world=Call("Page.createIsolatedWorld",new {frameId=frame["id"],worldName="WhiteDragonTheme"},session);
   if(world==null)return "no-world";
   return work(code=>{
   D res=Call("Runtime.evaluate",new {expression=code,contextId=world["executionContextId"],returnByValue=true},session);
   if(res==null||res.ContainsKey("exceptionDetails"))return "style-error";
   D answer=(D)res["result"];
   return answer.ContainsKey("value")?Convert.ToString(answer["value"]):"pending";
   });
  }finally{Call("Target.detachFromTarget",new {sessionId=session});}
 }
 // Each non-final block is divisible by three, so image Base64 can be joined.
 const int Block=786432;
 static string ReadBlock(string choice,long offset,out long total,bool fragments){
  total=0;
  var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:48766/m/"+choice.Substring(6));
  req.Proxy=null;req.AllowAutoRedirect=false;req.Timeout=4000;req.ReadWriteTimeout=4000;
  if(fragments)req.Headers["X-Dragon-Fragments"]="1";
  req.AddRange(offset,offset+Block-1);
  using(var resp=(System.Net.HttpWebResponse)req.GetResponse()){
   string mime=resp.ContentType;
   bool video=choice.StartsWith("video ");
   if(!System.Text.RegularExpressions.Regex.IsMatch(mime,video?@"^video/(mp4|webm)$":@"^image/(jpeg|png|webp|gif)$"))throw new InvalidDataException();
   var m=System.Text.RegularExpressions.Regex.Match(resp.Headers["Content-Range"]??"",@"^bytes (\d+)-(\d+)/(\d+)$");
   if(!m.Success||long.Parse(m.Groups[1].Value)!=offset)throw new InvalidDataException();
   total=long.Parse(m.Groups[3].Value);
   string codecs=resp.Headers["X-Dragon-Codecs"]??"";
   if(codecs!=""&&!System.Text.RegularExpressions.Regex.IsMatch(codecs,@"^avc1[.][0-9a-f]{6}(,mp4a[.]40[.]2)?$"))throw new InvalidDataException();
   if(video&&offset==0)Log((codecs!=""?"Video progressive "+codecs:"Video compatibility")+" bytes="+total);
   long length=Math.Min(total-offset,Block);
   if(total>(video?4294967296L:67108864L)||length<=0||resp.ContentLength!=length||long.Parse(m.Groups[2].Value)!=offset+length-1)throw new InvalidDataException();
   byte[] bytes=new byte[(int)length];
   using(Stream s=resp.GetResponseStream()){
    for(int pos=0;pos<bytes.Length;){
     int n=s.Read(bytes,pos,bytes.Length-pos);if(n<=0)throw new EndOfStreamException();pos+=n;
    }
   }
   return "globalThis.__wdChunk?.('"+choice+"',"+offset+","+total+",'"+mime+"','"+Convert.ToBase64String(bytes)+"',"+json.Serialize(codecs)+")";
  }
 }
 static string Relay(D page,string choice,string state,string studio){
  if(choice.Length==0||!(state.StartsWith("pull:")||state.StartsWith("frag:")))return state;
  return WithPage(page,send=>{
  var time=Stopwatch.StartNew();
  long offset=0,total=0;
  while(choice.Length>0&&(state.StartsWith("pull:")||state.StartsWith("frag:"))&&long.TryParse(state.Substring(5),out offset)&&offset>=0&&offset<4294967296L){
   if(time.ElapsedMilliseconds>=260)return "progress:"+(total>0?offset*100/total:0);
   string code;
   try{
    if(File.ReadAllText(Path.Combine(studio,"active")).Trim()!=choice)return "loading";
    for(int attempt=0;;attempt++){
     try{code=ReadBlock(choice,offset,out total,state.StartsWith("frag:"));break;}
     catch(System.Net.WebException ex){
      var resp=ex.Response as System.Net.HttpWebResponse;
      Log("Media retry "+(attempt+1)+" "+ex.Status+" http="+(resp==null?0:(int)resp.StatusCode)+" offset="+offset);
      if(resp!=null)resp.Close();
      if(attempt==0 && !IsOwnStudioAlive(studio) && EnsureStudio(studio))return "loading";
      if(attempt>=2)throw;
      Thread.Sleep(250*(attempt+1));
      if(File.ReadAllText(Path.Combine(studio,"active")).Trim()!=choice)return "loading";
     }
    }
   }catch(Exception e){
    Log("Media read failed: "+e.GetType().Name);
    return send("globalThis.__wdChunk?.('"+choice+"',"+offset+",0,'','')");
   }
   state=send(code);
  }
  return state;
  });
 }

 static readonly object studioLock = new object();
 static readonly Stopwatch studioRecoveryClock = new Stopwatch();
 static bool IsOwnStudioAlive(string studio){
  try{
   string sessionPath=Path.Combine(studio,"session");
   if(!File.Exists(sessionPath))return false;
   string token=File.ReadAllText(sessionPath).Trim();
   const string origin="http://127.0.0.1:48766";
   var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create(origin+"/status");
   req.Proxy=null;req.AllowAutoRedirect=false;req.Method="POST";req.ContentLength=0;
   req.Headers["Origin"]=origin;req.Headers["X-Studio"]=token;req.Timeout=700;req.ReadWriteTimeout=700;
   using(var response=(System.Net.HttpWebResponse)req.GetResponse())return (int)response.StatusCode==200;
  }catch{return false;}
 }
 static bool EnsureStudio(string studio){
  if(IsOwnStudioAlive(studio))return true;
  lock(studioLock){
   if(IsOwnStudioAlive(studio))return true;
   if(studioRecoveryClock.IsRunning && studioRecoveryClock.ElapsedMilliseconds<8000)return false;
   studioRecoveryClock.Restart();
   string launcher=Path.Combine(home,"WhiteDragon.exe");
   try{
    if(!File.Exists(launcher)||(File.GetAttributes(launcher)&FileAttributes.ReparsePoint)!=0)return false;
    Log("WallpaperStudio unreachable; attempting auto-recovery");
    var psi=new ProcessStartInfo(launcher,"wallpapers --background"){WorkingDirectory=home,UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden};
    using(Process p=Process.Start(psi)){if(p!=null)p.WaitForExit(6000);}
    bool ok=IsOwnStudioAlive(studio);
    Log(ok?"WallpaperStudio recovered":"WallpaperStudio recovery failed");
    return ok;
   }catch(Exception ex){Log("WallpaperStudio recovery error: "+ex.GetType().Name+" / "+ex.Message);return false;}
  }
 }
 static readonly Dictionary<string, Task<string>> usageJobs = new Dictionary<string, Task<string>>();
 // Keep pipe access and serialization on the host thread.
 static string FetchUsage(string studio){
  for(int attempt=0;attempt<2;attempt++){
   try{
    string token=File.ReadAllText(Path.Combine(studio,"session")).Trim();
    const string origin="http://127.0.0.1:48766";
    var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create(origin+"/panel/usage");
    req.Proxy=null;req.AllowAutoRedirect=false;req.Method="POST";req.ContentLength=0;
    req.Headers["Origin"]=origin;req.Headers["X-Studio"]=token;req.Timeout=15500;req.ReadWriteTimeout=15500;
    using(var response=req.GetResponse())using(var reader=new StreamReader(response.GetResponseStream())){
     string data=reader.ReadToEnd();
     return data.Length<2000000?data:null;
    }
   }catch(Exception e){
    if(attempt==0 && (e is FileNotFoundException || e is System.Net.WebException) && EnsureStudio(studio))continue;
    Log("Usage request failed: "+e.GetType().Name+" / "+e.Message);return null;
   }
  }
  return null;
 }
 static void ShutdownStudio(string studio){
  try{
   string sessionPath=Path.Combine(studio,"session");
   if(!File.Exists(sessionPath))return;
   string token=File.ReadAllText(sessionPath).Trim();
   const string origin="http://127.0.0.1:48766";
   var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create(origin+"/shutdown");
   req.Proxy=null;req.AllowAutoRedirect=false;req.Method="POST";req.ContentLength=0;
   req.Headers["Origin"]=origin;req.Headers["X-Studio"]=token;req.Timeout=800;req.ReadWriteTimeout=800;
   using(var response=req.GetResponse()){}
  }catch(Exception){}
 }
 static bool PollUsage(D page,string studio,string tid){
  Task<string> job;
  if(!usageJobs.TryGetValue(tid,out job)){
   usageJobs[tid]=Task.Run(()=>FetchUsage(studio));
   return false;
  }
  if(!job.IsCompleted)return false;
  usageJobs.Remove(tid);
  string data=job.Result;
  string payload=data==null?"null":"JSON.parse("+json.Serialize(data)+")";
  Run(page,"globalThis.__wdReply?.(0,"+payload+");'done'");
  return true;
 }
 static void Panel(D page,string studio,string op){
  var split=op.IndexOf('/');
  int n;
  if(split<1||!int.TryParse(op.Substring(0,split),out n))return;
  string cmd=op.Substring(split+1),payload="null";
  try{
   if(System.Text.RegularExpressions.Regex.IsMatch(cmd,@"\Amix/(read|mute|unmute|100|[0-9]{1,2})\z")){
     var mix=EngineMixer.Run(cmd.Substring(4),Path.Combine(Steam,@"common\wallpaper_engine"));
     Log("Mixer "+cmd+" "+json.Serialize(mix));
     Run(page,"globalThis.__wdReply?.("+n+","+json.Serialize(mix)+");'done'");
     return;
    }
    if(cmd=="engine/mute"||cmd=="engine/unmute"){
     Scene.Sound(cmd.Substring(7));cmd="list";
    }
    if(cmd.Length>2600||!System.Text.RegularExpressions.Regex.IsMatch(cmd,@"\A(list|scan|apply/([0-9a-f]{24})?|native/[0-9a-f]{24}|view/(cover|contain|fill)/(1[0-4][0-9]|150)|side/([a-zA-Z0-9_.!~*'()-]|%[0-9A-F]{2})*)\z"))throw new InvalidDataException();
   for(int attempt=0;attempt<2;attempt++){
    try{
     string token=File.ReadAllText(Path.Combine(studio,"session")).Trim();
     const string origin="http://127.0.0.1:48766";
     var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create(origin+"/panel/"+cmd);
     req.Proxy=null;req.AllowAutoRedirect=false;req.Method="POST";req.ContentLength=0;
     req.Headers["Origin"]=origin;req.Headers["X-Studio"]=token;req.Timeout=5000;req.ReadWriteTimeout=5000;
     using(var response=req.GetResponse())using(var reader=new StreamReader(response.GetResponseStream())){
      string data=reader.ReadToEnd();
      if(data.Length<2000000)payload="JSON.parse("+json.Serialize(data)+")";
     }
     break;
    }catch(Exception ex){
     if(attempt==0 && (ex is FileNotFoundException || ex is System.Net.WebException) && EnsureStudio(studio))continue;
     throw;
    }
   }
  }catch(Exception e){Log("Panel request failed: "+e.GetType().Name);}
  Run(page,"globalThis.__wdReply?.("+n+","+payload+");'done'");
 }


 static string Steam {
  get {
   foreach(var name in new[]{"wallpaper64","wallpaper32"})
    foreach(var p in Process.GetProcessesByName(name))using(p){
     try {
      string file=p.MainModule.FileName;
      if(!file.EndsWith(@"\steamapps\common\wallpaper_engine\"+name+".exe",StringComparison.OrdinalIgnoreCase))continue;
      return Path.GetFullPath(Path.Combine(Path.GetDirectoryName(file),"..",".."))+Path.DirectorySeparatorChar;
     }catch(System.ComponentModel.Win32Exception){}catch(InvalidOperationException){}
    }
   throw new FileNotFoundException("Wallpaper Engine is not running");
  }
 }
 static class Scene {
  [DllImport("user32.dll",EntryPoint="GetWindowLongW")]static extern int ExStyle(IntPtr h,int index);
  [DllImport("user32.dll",EntryPoint="SetWindowLongW",SetLastError=true)]static extern int WriteStyle(IntPtr h,int index,int style);
  static void Park(IntPtr h){
   const int tool=0x80,app=0x40000,noActivate=0x8000000;
   int old=ExStyle(h,-20),next=(old&~app)|tool|noActivate;
   // Only the uniquely named, verified Scene preview may be changed.
   if(old!=next){
    bool visible=IsWindowVisible(h);
    if(visible)SetWindowPos(h,IntPtr.Zero,-12000,-12000,0,0,0x95);
    try{WriteStyle(h,-20,next);}
    finally{SetWindowPos(h,IntPtr.Zero,-12000,-12000,0,0,visible?0x75u:0x35u);}
   }else SetWindowPos(h,IntPtr.Zero,-12000,-12000,0,0,21);
   Log("Scene tool window="+((ExStyle(h,-20)&(tool|app))==tool));
  }

  [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr FindWindow(string cls,string title);
  [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
  [DllImport("user32.dll")]static extern bool PostMessage(IntPtr h,uint msg,IntPtr w,IntPtr l);
  [DllImport("user32.dll")]static extern bool GetClientRect(IntPtr h,out Rect r);
  [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
  [StructLayout(LayoutKind.Sequential)]struct Rect{public int x,y,w,h;}

  public static void Sound(string action){
   if(action!="mute"&&action!="unmute")throw new InvalidDataException();
   foreach(var name in new[]{"wallpaper64","wallpaper32"}){
    var path=Steam+@"common\wallpaper_engine\"+name+".exe";
    foreach(var proc in Process.GetProcessesByName(name))using(proc){
     if(!String.Equals(proc.MainModule.FileName,path,StringComparison.OrdinalIgnoreCase))continue;
     using(Process command=Process.Start(new ProcessStartInfo(path,"-control "+action){
      UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,WorkingDirectory=Path.GetDirectoryName(path)})){}
     return;
    }
   }
   throw new FileNotFoundException();
  }
  static string title="",key="",engine="",fault="";
  static IntPtr win;
  static DateTime started;
  static int empty;
  static bool retried;
  static readonly Stopwatch frameWait=new Stopwatch(),blankWait=new Stopwatch();
  static string Recover(string reason){
   string wanted=key;
   Log("Scene capture "+reason+" empty="+empty+" frameMs="+frameWait.ElapsedMilliseconds+" blankMs="+blankWait.ElapsedMilliseconds+(retried?" fallback":" retry once"));
   Close();
   if(retried){key=wanted;fault="capture";return "scene:capture";}
   Sync(wanted);
   retried=true;
   return "scene:starting";
  }
  static Task<FrameCodec.Payload> pending;
  static bool Own(IntPtr h,string label,string exe){
   if(h==IntPtr.Zero||FindWindow(null,label)!=h)return false;
   int pid;GetWindowThreadProcessId(h,out pid);
   try{using(var proc=Process.GetProcessById(pid))return String.Equals(proc.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase);}catch{return false;}
  }
  public static void Close(){
   if(title!=""){
    IntPtr h=FindWindow(null,title);
    if(Own(h,title,engine))PostMessage(h,16,IntPtr.Zero,IntPtr.Zero);
   }
   samples.Clear();accelerated=false;serial++;lastSize="";ReleaseBuffer();meter.Restart();baseline=-1;captureTicks=sendTicks=0;captured=sent=0;
   win=IntPtr.Zero;key=title=fault=engine="";empty=0;pending=null;
  }
  public static void Sync(string wanted){
   if(wanted==key)return;
   Close();retried=false;blankWait.Reset();if(wanted=="")return;
   key=wanted;
   try{
    string steamRoot=Steam;
    string pkg=steamRoot+@"workshop\content\431960\"+wanted.Split(' ')[1]+@"\scene.pkg";
    if(!File.Exists(pkg)||(File.GetAttributes(pkg)&FileAttributes.ReparsePoint)!=0){fault="file";return;}
    foreach(var name in new[]{"wallpaper64","wallpaper32"}){
     string path=steamRoot+@"common\wallpaper_engine\"+name+".exe";
     foreach(var proc in Process.GetProcessesByName(name))using(proc){
      try{if(String.Equals(proc.MainModule.FileName,path,StringComparison.OrdinalIgnoreCase))engine=path;}catch{}
     }
    }
    if(engine==""){fault="engine";return;}
    title="DragonStudio-"+Guid.NewGuid().ToString("N");
    var pi=new ProcessStartInfo(engine,"-control openWallpaper -file \""+pkg+"\" -playInWindow \""+title+"\" -width 1280 -height 800 -x -12000 -y -12000 -borderless");
    pi.UseShellExecute=false;pi.WorkingDirectory=Path.GetDirectoryName(engine);
    pi.CreateNoWindow=true;pi.WindowStyle=ProcessWindowStyle.Hidden;
    using(Process command=Process.Start(pi)){}
    WatchPreview(title,engine,serial);
    started=DateTime.UtcNow;
   }catch(FileNotFoundException){fault="engine";}catch{fault="start";}
  }
  [DllImport("user32.dll")]static extern IntPtr SetThreadDpiAwarenessContext(IntPtr mode);
  [DllImport("user32.dll")]static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr h,out Rect rect);
  static volatile int serial;
  static readonly object parkLock=new object();
  [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
  static void WatchPreview(string label,string exe,int generation){
   Task.Run(()=>{
    var timer=Stopwatch.StartNew();
    try{
     while(generation==serial && timer.ElapsedMilliseconds<14000){
      var h=FindWindow(null,label);
      if(h!=IntPtr.Zero && Own(h,label,exe)){
       lock(parkLock){
        if(generation!=serial||!Own(h,label,exe))return;
        Park(h);
        Log("Preview parked after "+timer.ElapsedMilliseconds+" ms");
       }
       return;
      }
      Thread.Sleep(timer.ElapsedMilliseconds<1500?12:60);
     }
    }catch(Exception ex){Log("Preview fallback: "+ex.GetType().Name);}
   });
  }
  static volatile string lastSize="";
  static long captureTicks,sendTicks;
  static int captured,sent;
  static readonly object scratch=new object();

  static readonly CaptureSource capture=new CaptureSource();
  static volatile bool accelerated;
  static volatile int pauseGeneration;
  static volatile string captureMode="warming";
  static readonly MemoryStream encoded=new MemoryStream();
  static void ReleaseBuffer(){
   if(!Monitor.TryEnter(scratch))return;
   try{
    capture.Dispose();
    encoded.SetLength(0);encoded.Capacity=0;FrameCodec.Release();
   }finally{Monitor.Exit(scratch);}
  }
  static volatile string profile="balanced";
  static FrameCodec.Payload Frame(IntPtr h,string label,string exe,int owner,int generation){
   // A worker thread can inherit a different DPI context. Measure and paint in
   // physical pixels in the SAME scope, then restore the pool thread's context.
   IntPtr prior=SetThreadDpiAwarenessContext(new IntPtr(-4));
   try{
    Rect r;
    if(prior==IntPtr.Zero||!Own(h,label,exe)||!GetClientRect(h,out r)||r.w<100||r.h<100||r.w>4096||r.h>2400)return FrameCodec.Empty;
    string size=r.w+"×"+r.h;
    if(lastSize!=size){
     Rect bounds;GetWindowRect(h,out bounds);
     Log("Scene physical client="+size+" outer="+(bounds.w-bounds.x)+"x"+(bounds.h-bounds.y)+" dpi="+GetDpiForWindow(h));
     lastSize=size;
    }
    resolution=size;
    lock(scratch){
     if(owner!=serial||generation!=pauseGeneration)return FrameCodec.Empty;
     try{
      if(!capture.Read(h,r.w,r.h,accelerated))return FrameCodec.Empty;
      captureMode=capture.Mode+" · 回退 "+capture.Fallbacks+" · 无新帧 "+capture.Repeats;
      if(capture.Current==null)return null;
      return FrameCodec.Encode(capture.Current,encoded,profile);
     }finally{if(owner!=serial||generation!=pauseGeneration)capture.Dispose();}
    }
   }finally{if(prior!=IntPtr.Zero)SetThreadDpiAwarenessContext(prior);}
  }

static Stopwatch meter=Stopwatch.StartNew();
  static int baseline=-1;
  static string sampleMode="";
  static Queue<string> samples=new Queue<string>();
  static void QueueFrame(){
   var h=win;var name=title;var exe=engine;
   int owner=serial,generation=pauseGeneration;
   frameWait.Restart();pending=Task.Run(()=>{
    var sw=Stopwatch.StartNew();
    var data=Frame(h,name,exe,owner,generation);
    if(data!=null&&owner==serial&&generation==pauseGeneration){Interlocked.Add(ref captureTicks,sw.ElapsedMilliseconds);Interlocked.Increment(ref captured);}
    return data;
   });
  }
  // The page sends a profile name, never an arbitrary delay.
  internal static int FramePeriod(string[] view){
   bool idle=view.Length>2 && view[2]=="idle";
   string mode=view.Length>3?view[3]:"balanced";
   if(mode=="smooth")return idle?125:42;
   if(mode=="saver")return idle?250:100;
   return idle?167:56;
  }
  public static string Burst(D page,string report,string studio){
   if(report=="scene:paused"||key==""||fault!="")return Tick(page,report,null);
   string view="cover 100";
   try{string f=Path.Combine(studio,"view");if(File.Exists(f))view=File.ReadAllText(f).Trim();}catch(IOException){}
   if(!System.Text.RegularExpressions.Regex.IsMatch(view,@"^(cover|contain|fill) (1[0-4][0-9]|150)$"))view="cover 100";
   var parts=view.Split(' ');
   string tid=(string)page["targetId"];
   D a=Call("Target.attachToTarget",new {targetId=tid,flatten=true});
   if(a==null)return "scene:starting";
   string session=(string)a["sessionId"];
   try{
    D tree=Call("Page.getFrameTree",new {},session);if(tree==null)return "scene:starting";
    D frame=(D)((D)tree["frameTree"])["frame"];
    if(!((string)frame["url"]).StartsWith("app://-/",StringComparison.Ordinal))return "skip";
    D world=Call("Page.createIsolatedWorld",new {frameId=frame["id"],worldName="WhiteDragonTheme"},session);
    if(world==null)return "scene:starting";
    Func<string,FrameCodec.Payload,string> send=(code,jpeg)=>{
     D result=Call("Runtime.evaluate",new {expression=code,contextId=world["executionContextId"],returnByValue=true},session,jpeg);
     if(result==null||result.ContainsKey("exceptionDetails"))return "scene:starting";
     var answer=(D)result["result"];
     return answer.ContainsKey("value")?Convert.ToString(answer["value"]):"scene:starting";
    };
    int shown;
    string[] info=(send("globalThis.__wdView?.('"+parts[0]+"',"+parts[1]+",true)",null)??"").Split('|');
    if(info[0]=="paused"){PauseCapture();return "scene:paused";}
    if(info[0]=="busy"){Thread.Sleep(12);return "scene:playing";}
    if(int.TryParse(info[0],out shown)){
     profile=info.Length>3?info[3]:"balanced";
     bool front=info.Length>4&&info[2]=="front"&&(info[3]=="balanced"||info[3]=="smooth");
     string trial=front?CaptureTrial.Read(studio):"";
     accelerated=front&&(trial==""?info[4]=="auto":trial=="on");
     string mode=info.Length>3?info[3]+" "+info[2]+(trial==""?"":" test-"+trial)+(accelerated?" auto":" compat"):"warming";
     if(baseline<0||shown<baseline||sampleMode!=mode){
      baseline=shown;sampleMode=mode;meter.Restart();
      Interlocked.Exchange(ref captureTicks,0);Interlocked.Exchange(ref captured,0);
      sendTicks=sent=0;
     }
     if(meter.ElapsedMilliseconds>4000){
      double fps=Math.Max(0,shown-baseline)/meter.Elapsed.TotalSeconds;
      baseline=shown;meter.Restart();
      string stats=String.Format(System.Globalization.CultureInfo.InvariantCulture,"{0} · {1:0.0} fps",resolution,fps);
      long captureMs=Interlocked.Exchange(ref captureTicks,0)/Math.Max(1,Interlocked.Exchange(ref captured,0));
      long sendMs=sendTicks/Math.Max(1,sent);sendTicks=sent=0;
      stats+=" · "+mode+" · "+captureMode+" · 取帧 "+captureMs+" ms · 传输 "+sendMs+" ms";
      if(info.Length>=2 && info[1].Length<80)stats+=" · "+info[1];
      if(info.Length>=6 && info[5].Length>0 && info[5].Length<80)stats+=" · "+info[5];
      samples.Enqueue(DateTime.Now.ToString("HH:mm:ss")+"  "+view+"  "+stats);
      if(samples.Count>15)samples.Dequeue();
      try{
       File.WriteAllText(Path.Combine(studio,"frames"),stats);
       File.WriteAllLines(Path.Combine(studio,"scene-stats.log"),samples.ToArray(),System.Text.Encoding.UTF8);
      }catch(IOException){}
     }
    }
    // Reuse one session across more frames and compensate for sleep drift.
    var clock=Stopwatch.StartNew();
    int period=FramePeriod(info);
    long due=0;
    do{
     report=Tick(page,report,send);
     if(report=="scene:busy"){
      Thread.Sleep(12);report="scene:playing";due=clock.ElapsedMilliseconds;
      continue;
     }
     if(report!="scene:playing")break;
     due=Math.Max(due+period,clock.ElapsedMilliseconds);
     int delay=(int)(due-clock.ElapsedMilliseconds);
     if(delay>0)Thread.Sleep(delay);
    }while(clock.ElapsedMilliseconds<(period<=100?360:220));
    return report;
   }finally{Call("Target.detachFromTarget",new {sessionId=session});}
  }
  static volatile string resolution="…";


  public static void PauseCapture(){
   accelerated=false;pauseGeneration++;ReleaseBuffer();
   empty=0;blankWait.Reset();baseline=-1;captureTicks=sendTicks=0;captured=sent=0;
   if(pending!=null){
    pending.ContinueWith(t=>GC.KeepAlive(t.Exception),TaskContinuationOptions.OnlyOnFaulted);
    pending=null;
   }
  }
  static string Tick(D page,string report,Func<string,FrameCodec.Payload,string> send){
   if(key=="")return report;
   if(fault!="")return "scene:"+fault;
   if(win==IntPtr.Zero){
    win=FindWindow(null,title);
    if(!Own(win,title,engine)){
     win=IntPtr.Zero;
     if((DateTime.UtcNow-started).TotalSeconds>14){var old=key;Close();key=old;fault="window";}
     return "scene:starting";
    }
    lock(parkLock){if((ExStyle(win,-20)&0x40080)!=0x80)Park(win);}
   }
   if(report=="scene:paused"){empty=0;blankWait.Reset();baseline=-1;captureTicks=sendTicks=0;captured=sent=0;return report;}
   if(pending==null)QueueFrame();
   var data=FrameCodec.Empty;
   try{
    if(!pending.Wait(95)){
     if(frameWait.ElapsedMilliseconds>=3000)return Recover("timeout");
     return "scene:starting";
    }
    data=pending.Result;
   }catch{}
   pending=null;
   if(data==null){QueueFrame();return "scene:playing";}
   if(data==FrameCodec.Empty){
    if(++empty==1)blankWait.Restart();
    if(empty>=6&&blankWait.ElapsedMilliseconds>=1800)return Recover("empty");
    return "scene:starting";
   }
   if(empty>=3)Log("Scene resumed after "+empty+" empty frames");
   empty=0;blankWait.Reset();
   QueueFrame();
   var timing=Stopwatch.StartNew();
   string answer=send("globalThis.__wdFrame?.('"+FrameCodec.Marker+"')",data);
   sendTicks+=timing.ElapsedMilliseconds;sent++;
   return answer;
  }
 }

 static Dictionary<string,string> sides=new Dictionary<string,string>();
 static void Side(D page,string studio,bool force){
  try{
   string path=Path.Combine(studio,"sidebar");
   string name=File.Exists(path)?File.ReadAllText(path).Trim():"";
   string tid=(string)page["targetId"],last,stamp="",src="";
   string file=Path.Combine(home,"侧边栏",name);
   if(name!=""&&Path.GetFileName(name)==name&&name.IndexOf(':')<0&&System.Text.RegularExpressions.Regex.IsMatch(name,@"\.(png|jpe?g|webp|gif)$",System.Text.RegularExpressions.RegexOptions.IgnoreCase)&&File.Exists(file)){
    FileInfo info=new FileInfo(file);
    if(info.Length<=16000000&&(info.Attributes&FileAttributes.ReparsePoint)==0)
     stamp=info.LastWriteTimeUtc.Ticks.ToString()+"-"+info.Length+"-"+name.GetHashCode();
   }
   if(name=="follow")stamp="follow";
   if(!force&&sides.TryGetValue(tid,out last)&&last==stamp)return;
   if(name!=""&&stamp==""){Log("Sidebar file unavailable.");return;}
   if(stamp!=""&&stamp!="follow"){
    string mime=Path.GetExtension(name).Substring(1).ToLowerInvariant();
    src="data:image/"+(mime=="jpg"?"jpeg":mime)+";base64,"+Convert.ToBase64String(File.ReadAllBytes(file));
   }
   string result=Run(page,"globalThis.__wdSide?.('"+stamp+"','"+src+"')");
   if(result==stamp){sides[tid]=stamp;Log("Sidebar verified: "+(stamp==""?"default":"custom")+" length="+src.Length);}
   else Log("Sidebar pending: "+result);
  }catch(IOException){Log("Sidebar file busy");}catch(UnauthorizedAccessException){Log("Sidebar access denied");}
 }

 static string Image(string path){
  var raw=File.ReadAllBytes(Path.Combine(home,"assets",path+".png"));
  return "data:image/png;base64,"+Convert.ToBase64String(raw);
 }
 static string Bundle(){
  string js=File.ReadAllText(Path.Combine(root,"theme.js"));
  foreach(string name in new[]{"styles","pet","media"}){
   string token="___"+name.ToUpperInvariant()+"_MODULE___;";
   if(!js.Contains(token))throw new InvalidDataException("Missing theme module: "+name);
   js=js.Replace(token,File.ReadAllText(Path.Combine(root,"theme-"+name+".js")));
  }
  return js.Replace("___VIDEO_CACHE_MODULE___",File.ReadAllText(Path.Combine(root,"theme-video-cache.js"))).Replace("___SCENE_LAYER_MODULE___",File.ReadAllText(Path.Combine(root,"theme-scene.js"))).Replace("___POWER_MODULE___",File.ReadAllText(Path.Combine(root,"theme-power.js"))).Replace("___PET_LAYOUT_MODULE___",File.ReadAllText(Path.Combine(root,"theme-pet-layout.js"))).Replace("___SCENE_SETTINGS_MODULE___",File.ReadAllText(Path.Combine(root,"theme-scene-settings.js"))).Replace("___MIRRORS_MODULE___",File.ReadAllText(Path.Combine(root,"theme-mirrors.js"))).Replace("___PAINTER_MODULE___",File.ReadAllText(Path.Combine(root,"theme-painter.js"))).Replace("___SPRITES_MODULE___",File.ReadAllText(Path.Combine(root,"theme-sprites.js"))).Replace("___USAGE_MODULE___",File.ReadAllText(Path.Combine(root,"theme-usage.js"))).Replace("___QUOTA_MODULE___",File.ReadAllText(Path.Combine(root,"theme-quota.js"))).Replace("___ASSETS___",json.Serialize(new []{
   Image("night"),Image("day"),
   Image("side-night"),Image("side-day"),
    Image("pet-sleep"),Image("pet-happy"),Image("pet-think"),Image("pet-work"),Image("pet-celebrate"),Image("pet-sad"),Image("pet-puzzle"),Image("pet-shy"),Image("pet-angry"),Image("pet-nap"),Image("pet-base")}));
 }
 static int Main(string[] args){
  try{
   checkOnly=args.Length==1&&(args[0]=="check"||args[0]=="probe");
   Log("White Dragon 0.9.3-rc5; mode="+(checkOnly?"check":"desktop")+" argc="+args.Length);
   if(!checkOnly&&args.Length!=1){Log("Invalid argument count");return 2;}
   if(!checkOnly&&args[0]!="desktop"){Log("Unexpected startup parameter");return 2;}
   string exe=Installed();
   Log("Package: "+new DirectoryInfo(Path.GetDirectoryName(exe)).Parent.Name);
   var prepare=Task.Factory.StartNew(()=>Bundle());
   if(checkOnly){prepare.Wait();Log("OK: theme modules and 15 images loaded.");return 0;}
   if(args.Length!=1)return 2;
   if(!exe.StartsWith(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"WindowsApps","OpenAI.Codex_"),StringComparison.OrdinalIgnoreCase)||!exe.EndsWith(@"__2p2nqsd0c76g0\app\ChatGPT.exe",StringComparison.OrdinalIgnoreCase)||!File.Exists(exe)){Log("Package path check failed");return 3;}
   if(Process.GetProcessesByName("ChatGPT").Any(p=>{try{return p.MainModule.FileName.Equals(exe,StringComparison.OrdinalIgnoreCase);}catch{return false;}})){Log("Already running. Exit ChatGPT from the tray first.");return 4;}
   string stop=Path.Combine(root,"stop.flag");
   if(File.Exists(stop))File.Delete(stop);
   Log("Starting ChatGPT from package");using(Process proc=Start(exe)){
    Log("Started PID="+proc.Id+"; waiting for pipe");
    string script=prepare.Result;Log("Assets ready");
    var initial=Stopwatch.StartNew();bool warned=false;
    var applied=new HashSet<string>();bool off=false,restoreConfirmed=false;
    string studio=Path.Combine(root,"..","WallpaperStudio");
    string heartbeat=Path.Combine(studio,"heartbeat");
    int rounds=0;string prev="";
    string lastHeartbeat=null;
    var keepAlive=Stopwatch.StartNew();
    while(!proc.HasExited){
     if(!off&&File.Exists(stop)){off=true;Log("Restore requested.");}
     var pages=Call("Target.getTargets",new {});
     if(pages==null)throw new IOException();
     if(rounds==0)Log("Pipe connected");int active=0,windows=0,local=0;string lastState="";
     string choice="",report="builtin",scene="";
     try{
      string raw=File.ReadAllText(Path.Combine(studio,"active")).Trim();
      if(System.Text.RegularExpressions.Regex.IsMatch(raw,@"^(image|video) [a-f0-9]{48}$"))choice=raw;
     string nativeFile=Path.Combine(studio,"native");
      string spec=File.Exists(nativeFile)?File.ReadAllText(nativeFile).Trim():"";
      if(choice.StartsWith("image ")&&spec.StartsWith(choice.Substring(6)+" ")&&System.Text.RegularExpressions.Regex.IsMatch(spec,@"^[a-f0-9]{48} [0-9]{1,18}$"))scene=spec;
     }catch(FileNotFoundException){}catch(IOException){Thread.Sleep(150);continue;}
     if(off||scene=="")Scene.Sync("");
     bool changed=false,menu=false;
     var openTargets=new HashSet<string>();
     foreach(D page in (System.Collections.IEnumerable)pages["targetInfos"]){
      string tid=(string)page["targetId"];
      if((string)page["type"]!="page")continue; windows++;if(!((string)page["url"]).StartsWith("app://-/",StringComparison.Ordinal))continue;
      openTargets.Add(tid);local++;if(off){
       if(applied.Contains(tid)&&Run(page,"globalThis.__wdOff?.();(globalThis.__wdStatus||document.querySelector('#wd-settings,#wd-quota,#wd-local-style,[data-wd-layer],[data-wd-opaque]'))?'pending':'restored'")=="restored"){applied.Remove(tid);Log("Restored native styles.");}
       continue;
      }
      string update="globalThis.__wdLibrary?.("+json.Serialize(choice)+","+(scene!=""?"true":"false")+")";
      var state=Run(page,"globalThis.__wdStatus ? globalThis.__wdStatus()+'#desk#'+(globalThis.__wdRequest?.()||'')+'|'+("+update+") : (document.querySelector('[data-app-shell-frame],#app-shell-sidebar,[data-app-shell-main-surface]') ? 'ready' : 'waiting')");
      bool fresh=state=="ready";if(fresh){state=Run(page,script);Log("Theme: "+state);}
      int separator=state.LastIndexOf('|');
      if(separator>=0){report=state.Substring(separator+1);state=state.Substring(0,separator);}
      else if(state.StartsWith("applied"))report=Run(page,update);
      if(state.StartsWith("applied")){
       int pos=state.IndexOf("#desk#",StringComparison.Ordinal);
       if(pos>=0){
        string op=state.Substring(pos+6);state=state.Substring(0,pos);
        if(op=="0/usage"){menu=true;if(PollUsage(page,studio,tid))changed=true;}
        else if(op=="menu")menu=true;
        else if(op=="")usageJobs.Remove(tid);
        else if(op!=""){
         Panel(page,studio,op);
         changed=true;
        }
       }
       Side(page,studio,fresh);
       if(!changed){
       if(scene!=""&&report!="scene:paused")Scene.Sync(scene);
       if(report=="stream-start"){Log("Video range streaming requested");report="loading";}
       if(report=="cache-hit"){Log("Video cache hit; no transfer");report="loading";}
       report=Relay(page,choice,report,studio);
       if(scene!=""&&report=="loaded")report=Scene.Burst(page,report,studio);
       else if(scene!=""&&report=="scene:paused")Scene.PauseCapture();
       }
      }
      lastState=state;if(state.StartsWith("applied")){active++;applied.Add(tid);}
     }
     foreach(string target in usageJobs.Keys.Where(k=>!openTargets.Contains(k)).ToArray())usageJobs.Remove(target);
     try{if(active>0&&!off){
       if(lastHeartbeat!=report||keepAlive.ElapsedMilliseconds>=5000){
        File.WriteAllText(heartbeat,report);lastHeartbeat=report;keepAlive.Restart();
       }
      }else{lastHeartbeat=null;if(File.Exists(heartbeat))File.Delete(heartbeat);}}catch(IOException){}
     if(off&&!restoreConfirmed){
      applied.IntersectWith(openTargets);
      if(applied.Count==0){Log("Restore complete.");restoreConfirmed=true;}
     }
     string summary="pages="+windows+" local="+local+" active="+active+" "+lastState+" media="+(report.StartsWith("progress:")?"transfer":report);
     if(summary!=prev){Log(summary);prev=summary;}
     rounds++;if(active>0)initial.Stop();if(!warned&&initial.IsRunning&&initial.ElapsedMilliseconds>=15000&&!off){warned=true;Log("No matching shell yet. Check desktop version.");}
     Thread.Sleep(changed?1:report=="scene:playing"?1:report.StartsWith("progress:")?5:report=="buffering"?40:menu?130:report=="scene:busy"?55:report=="scene:starting"?25:report=="scene:paused"?850:report=="loading"?120:active>0&&!off?850:!off&&initial.IsRunning&&initial.ElapsedMilliseconds<15000?180:1250);
    }
   }
   Log("Desktop exited.");return 0;
  }catch(Exception e){Log("Stopped: "+e.GetBaseException().GetType().Name+" / "+e.GetBaseException().Message);return 1;}finally{
   Scene.Close();
   if(!checkOnly){
    try{string hb=Path.Combine(home,"WallpaperStudio","heartbeat");if(File.Exists(hb))File.Delete(hb);}catch(IOException){}catch(UnauthorizedAccessException){}
    ShutdownStudio(Path.Combine(home,"WallpaperStudio"));
   }
  }
 }
}



// Windows Core Audio. Only sessions owned by a verified Wallpaper Engine executable.
internal static class EngineMixer {
 [ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Devices {}
 [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Enumerator { void EnumAudioEndpoints(int flow,int mask,out Collection list); }
 [ComImport,Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Collection { void GetCount(out int n);void Item(int i,out Device d); }
 [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Device { void Activate(ref Guid id,int context,IntPtr args,[MarshalAs(UnmanagedType.IUnknown)]out object manager); }
 [ComImport,Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Manager {void Skip1();void Skip2();void GetSessionEnumerator(out Sessions s);}
 [ComImport,Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Sessions {void GetCount(out int n);void GetSession(int i,[MarshalAs(UnmanagedType.IUnknown)]out object control);}
 [ComImport,Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Control { void GetState(out int state);void Skip2();void Skip3();void Skip4();void Skip5();void Skip6();void Skip7();void Skip8();void Skip9();void Skip10();void Skip11();[PreserveSig]int GetProcessId(out int pid);}
 [ComImport,Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Volume {void SetMasterVolume(float v,IntPtr id);void GetMasterVolume(out float v);void SetMute(int mute,IntPtr id);void GetMute(out int muted);}
 static void Release(object value){if(value!=null)Marshal.ReleaseComObject(value);}
 internal static object Run(string command,string folder){
   int target=-1;
   if(command!="read"&&command!="mute"&&command!="unmute"&&(!int.TryParse(command,out target)||target<0||target>100))throw new InvalidDataException();
   int count=0,gain=-1,errors=0;bool muted=false,mixed=false;
   Enumerator en=null;Collection list=null;
   try{
    en=(Enumerator)new Devices();en.EnumAudioEndpoints(0,1,out list);
    int n;list.GetCount(out n);
    for(int i=0;i<n;i++){
     Device device=null;object manager=null;Sessions sessions=null;
     try{
      list.Item(i,out device);Guid id=typeof(Manager).GUID;
      device.Activate(ref id,23,IntPtr.Zero,out manager);
      ((Manager)manager).GetSessionEnumerator(out sessions);
      int size;sessions.GetCount(out size);
      for(int j=0;j<size;j++){
       object raw=null;
       try{
        sessions.GetSession(j,out raw);
        Control c=(Control)raw;int pid,state;c.GetState(out state);
        if(state==2||c.GetProcessId(out pid)!=0||pid<=0)continue;
        using(var p=Process.GetProcessById(pid)){
         string name=p.ProcessName.ToLowerInvariant();
         if(name!="wallpaper32"&&name!="wallpaper64")continue;
         if(!String.Equals(p.MainModule.FileName,Path.Combine(folder,name+".exe"),StringComparison.OrdinalIgnoreCase))continue;
        }
        Volume v=(Volume)raw;
        if(target>=0)v.SetMasterVolume(target/100f,IntPtr.Zero);
        if(command!="read")v.SetMute(command=="mute"||target==0?1:0,IntPtr.Zero);
        float level;int off;v.GetMasterVolume(out level);v.GetMute(out off);
        int actual=(int)Math.Round(level*100);
        if(count>0&&(actual!=gain||muted!=(off!=0)))mixed=true;
        count++;gain=actual;muted=off!=0;
        if((target>=0&&gain!=target)||(command!="read"&&muted!=(command=="mute"||target==0)))errors++;
       }catch(COMException){errors++;}catch(ArgumentException){}catch(System.ComponentModel.Win32Exception){errors++;}
       finally{Release(raw);}
      }
     }catch(COMException){errors++;}
     finally{Release(sessions);Release(manager);Release(device);}
    }
   }finally{Release(list);Release(en);}
   return new {count,gain,muted,mixed,errors};
 }
}
