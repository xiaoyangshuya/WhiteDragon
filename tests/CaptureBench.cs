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
 static MemoryStream buffer=new MemoryStream();
 static void Test(){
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
  Console.WriteLine("{0}x{1}",rect.Width,rect.Height);
  {
   foreach(bool fast in new[]{false,true,true,false}){
    using(var cap=new CaptureSource()){
     System.Threading.Thread.Sleep(400);
     var proc=Process.GetCurrentProcess();
     var cpu=proc.TotalProcessorTime;
     var total=Stopwatch.StartNew();long ticks=0;int count=0,miss=0,blank=0;
     var hashes=new System.Collections.Generic.HashSet<int>();
     for(int i=0;i<70;i++){
      long start=total.ElapsedTicks;
      bool ok=cap.Read(scene,rect.Width,rect.Height,fast);
      var target=cap.Current;
      ticks+=total.ElapsedTicks-start;
      if(ok&&target!=null){
       int sig=0;bool light=false;
       for(int x=1;x<28;x++)for(int y=1;y<18;y++){
        var col=target.GetPixel(x*rect.Width/28,y*rect.Height/18);if(col.GetBrightness()>.025)light=true;
        sig=unchecked(sig*31+col.ToArgb());
       }
       if(!light)blank++;hashes.Add(sig);count++;
       FrameCodec.Encode(target,buffer);
      }else if(!ok)miss++;
      var delay=(int)((i+1)*56-total.ElapsedMilliseconds);if(delay>0)System.Threading.Thread.Sleep(delay);
     }
     proc.Refresh();
     Console.WriteLine("{0} avgMs={1:F3} CPUms={2:F2} privateMiB={3:F1} frames={4} unique={5} misses={6} blank={7} fallback={8} unchanged={9}",fast?"WGC":"PrintWindow",ticks*1000.0/Stopwatch.Frequency/70,(proc.TotalProcessorTime-cpu).TotalMilliseconds/70,proc.PrivateMemorySize64/1048576.0,count,hashes.Count,miss,blank,cap.Fallbacks,cap.Repeats);
    }
   }
  }
 }
 static int Main(){try{Test();return 0;}catch(Exception e){Console.WriteLine(e.ToString());return 1;}}
}