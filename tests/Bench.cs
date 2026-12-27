using System;
using System.Linq;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Text.RegularExpressions;
class Bench {
 delegate bool EnumCb(IntPtr h,IntPtr param);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumCb cb,IntPtr arg);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int max);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int p);
 [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
 [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h,out Rectangle rect);
 [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr mode);
 static JavaScriptSerializer json=new JavaScriptSerializer();
 static MemoryStream buffer=new MemoryStream();
 static string Envelope(string data){
  return json.Serialize(new {id=1234,method="Runtime.evaluate",@params=new {expression="globalThis.__wdFrame?.('"+data+"')",contextId=123,returnByValue=true},sessionId="offline"});
 }
 static byte[] Encode(Bitmap b,bool fast,out int size){
  if(fast){
   var j=FrameCodec.Encode(b,buffer);
   return FrameCodec.Pack(Envelope(FrameCodec.Marker),j,out size);
  }
  buffer.Position=0;buffer.SetLength(0);b.Save(buffer,ImageFormat.Jpeg);
  var bytes=Encoding.UTF8.GetBytes(Envelope(Convert.ToBase64String(buffer.GetBuffer(),0,(int)buffer.Length))+"\0");
  size=bytes.Length;return bytes;
 }
 static void Run(Bitmap[] frames,bool fast,int cycles){
  string name="WDtest-"+Guid.NewGuid().ToString("N");
  using(var tx=new NamedPipeServerStream(name,PipeDirection.Out,1,PipeTransmissionMode.Byte,PipeOptions.None,65536,65536))
  using(var rx=new NamedPipeClientStream(".",name,PipeDirection.In)){
   var reader=Task.Run<long>(()=>{
    rx.Connect(5000);byte[] b=new byte[65536];long n=0;int count=0;
    while(count<cycles*frames.Length){
     int got=rx.Read(b,0,b.Length);if(got==0)throw new IOException();
     n+=got;for(int i=0;i<got;i++)if(b[i]==0)count++;
    }return n;
   });
   tx.WaitForConnection();
   GC.Collect();GC.WaitForPendingFinalizers();GC.Collect();
   var proc=Process.GetCurrentProcess();var before=proc.TotalProcessorTime;
   var sw=Stopwatch.StartNew();long bytes=0,peak=0;int gc=GC.CollectionCount(2);
   for(int i=0;i<cycles;i++){
    foreach(var f in frames){
     int n;byte[] packet=Encode(f,fast,out n);
     tx.Write(packet,0,n);bytes+=n;
    }
    proc.Refresh();peak=Math.Max(peak,proc.PrivateMemorySize64);
   }
   if(reader.Result!=bytes)throw new IOException();
   sw.Stop();proc.Refresh();double cpu=(proc.TotalProcessorTime-before).TotalMilliseconds;
   int num=cycles*frames.Length;
   Console.WriteLine("{0} frames={1} fps={2:F2} cpuMsPerFrame={3:F3} bytesPerFrame={4} peakPrivateMiB={5:F2} gen2={6}",fast?"RC12":"RC7",num,num/sw.Elapsed.TotalSeconds,cpu/num,bytes/num,peak/1048576.0,GC.CollectionCount(2)-gc);
  }
 }
 static void Live(IntPtr h,Bitmap source,bool fast){
  using(var target=new Bitmap(source.Width,source.Height))
  using(var draw=Graphics.FromImage(target))
  using(var g=Graphics.FromImage(source)){
   int n=0;long bytes=0;int frames=0;
   var proc=Process.GetCurrentProcess();
   var before=proc.TotalProcessorTime;var clock=Stopwatch.StartNew();
   while(clock.ElapsedMilliseconds<6000){
    var dc=g.GetHdc();
    try{if(!PrintWindow(h,dc,3))throw new IOException();}finally{g.ReleaseHdc(dc);}
    var packet=Encode(source,fast,out n);
    bytes+=n;
    // Decode the exact bytes supplied to the receiver, not the source bitmap.
    string wire=Encoding.UTF8.GetString(packet,0,n-1);
    int start=wire.IndexOf("\\u0027",StringComparison.Ordinal);
    int end=wire.LastIndexOf("\\u0027",StringComparison.Ordinal);
    if(start<0||end<=start)throw new Exception("invalid packet");
    using(var ms=new MemoryStream(Convert.FromBase64String(wire.Substring(start+6,end-start-6))))
    using(var img=Image.FromStream(ms))draw.DrawImageUnscaled(img,0,0);
    frames++;
   }
   clock.Stop();proc.Refresh();
   Console.WriteLine("Live {0} frames={1} fps={2:F2} cpuMsPerFrame={3:F3} bytesPerFrame={4} privateMiB={5:F2}",fast?"RC12":"RC7",frames,frames/clock.Elapsed.TotalSeconds,(proc.TotalProcessorTime-before).TotalMilliseconds/frames,bytes/frames,proc.PrivateMemorySize64/1048576.0);
  }
 }
 static void Main(){
  SetThreadDpiAwarenessContext(new IntPtr(-4));
  IntPtr scene=IntPtr.Zero;
  EnumWindows((h,a)=>{
   var s=new StringBuilder(80);GetWindowText(h,s,80);
   if(!Regex.IsMatch(s.ToString(),@"^DragonStudio-[0-9a-f]{32}$"))return true;
   int pid;GetWindowThreadProcessId(h,out pid);
   using(var proc=Process.GetProcessById(pid)){
    if(!Regex.IsMatch(proc.ProcessName,"^wallpaper(32|64)$"))return true;
   }
   scene=h;return false;
  },IntPtr.Zero);
  Rectangle rect;
  if(scene==IntPtr.Zero||!GetClientRect(scene,out rect)||rect.Width<100||rect.Width>4096||rect.Height<100||rect.Height>2400)throw new Exception("No active DragonStudio scene");
  var frames=new Bitmap[12];var time=Stopwatch.StartNew();
  for(int i=0;i<frames.Length;i++){
   frames[i]=new Bitmap(rect.Width,rect.Height,PixelFormat.Format32bppRgb);
   using(var g=Graphics.FromImage(frames[i])){
    var dc=g.GetHdc();try{if(!PrintWindow(scene,dc,3))throw new IOException();}finally{g.ReleaseHdc(dc);}
   }
  }
  Console.WriteLine("{0}x{1} captureMs={2:F2}",rect.Width,rect.Height,time.Elapsed.TotalMilliseconds/frames.Length);
  int size;byte[] test=Encode(frames[0],true,out size);
  string payload=Convert.ToBase64String(buffer.ToArray());
  if(Encoding.UTF8.GetString(test,0,size)!=Envelope(payload)+"\0")throw new Exception("packet mismatch");
  buffer.Position=0;using(var im=new Bitmap(buffer)){
   if(im.Width!=rect.Width||im.Height!=rect.Height||!Enumerable.Range(1,50).Any(i=>im.GetPixel(i*rect.Width/51,rect.Height/2).GetBrightness()>.025))throw new Exception("blank");
  }
  foreach(var profile in new[]{"saver","balanced","smooth"}){
   var first=FrameCodec.Encode(frames[0],buffer,profile);
   var expected=Envelope(Convert.ToBase64String(buffer.ToArray()))+"\0";
   var second=FrameCodec.Encode(frames[1],buffer,profile);
   if(first==second)throw new Exception("overlapping payloads");
   var packet=FrameCodec.Pack(Envelope(FrameCodec.Marker),first,out size);
   if(Encoding.UTF8.GetString(packet,0,size)!=expected)throw new Exception("stale payload");
  }
  Run(frames,false,1);Run(frames,true,1);
  foreach(var fast in new[]{false,true,true,false})Run(frames,fast,20);
  foreach(var fast in new[]{false,true,true,false})Live(scene,frames[0],fast);
  foreach(var f in frames)f.Dispose();
 }
}