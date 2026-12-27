using System;
using System.Drawing;
using System.Runtime.InteropServices;

// Called only under the scene worker's capture lock. No page or CDP knowledge.
internal sealed class CaptureSource:IDisposable {
 [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
 SceneCapture stream;
 IntPtr owner;
 int misses,goodFrames;
 Bitmap legacy;
 int width,height;
 internal int Repeats {get;private set;}
 internal Bitmap Current {get;private set;}
 bool unavailable;
 internal string Mode {get;private set;}
 internal int Fallbacks {get;private set;}
 static bool HasPixels(Bitmap image){
  int peaks=0;
  for(int y=10;y<image.Height;y+=30)for(int x=10;x<image.Width;x+=30)
   if(image.GetPixel(x,y).GetBrightness()>.025&&++peaks==4)return true;
  return false;
 }
 void Drop(){
  var old=stream;stream=null;misses=0;
  if(old!=null)try{old.Dispose();}catch(Exception){}
 }
 internal bool Read(IntPtr h,int w,int hgt,bool fast){
  Current=null;
  if(owner!=h||w!=width||hgt!=height){Dispose();owner=h;width=w;height=hgt;}
  if(!fast)Drop();
  if(fast&&!unavailable){
   try{
    if(stream==null)stream=new SceneCapture(h);
    if(stream.Read(w,hgt)){
     if(HasPixels(stream.Current)){
      if(legacy!=null&&++goodFrames>=8){legacy.Dispose();legacy=null;}
      misses=0;Current=stream.Current;Mode="WGC";return true;}
    }else if(stream.Current!=null&&misses<3){
     // No new surface yet. Keep the last presented frame, skip JPEG and IPC.
     misses++;Repeats++;Mode="WGC";return true;
    }
    if(++misses>=6){unavailable=true;Drop();}
   }catch(Exception){unavailable=true;Drop();}
   Fallbacks++;
  }
  goodFrames=0;
  Mode=stream==null?"PrintWindow":"WGC+PrintWindow";
  if(legacy==null)legacy=new Bitmap(w,hgt,System.Drawing.Imaging.PixelFormat.Format32bppRgb);
  Current=legacy;
  using(var g=Graphics.FromImage(legacy)){
   var dc=g.GetHdc();
   try{if(!PrintWindow(h,dc,3))return false;}finally{g.ReleaseHdc(dc);}
  }
  return HasPixels(legacy);
 }
 public void Dispose(){Drop();Current=null;if(legacy!=null){legacy.Dispose();legacy=null;}Repeats=0;owner=IntPtr.Zero;unavailable=false;Fallbacks=0;Mode="off";}
}