using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.WindowsRuntime;
using Windows.Graphics.Capture;
using Windows.Graphics.DirectX;
using Windows.Graphics.DirectX.Direct3D11;
using Windows.Graphics.Imaging;

internal sealed class SceneCapture:IDisposable {
 [ComImport,Guid("3628E81B-3CAC-4C60-B7F4-23CE0E0C3356"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface IWindowCapture {
  IntPtr CreateForWindow(IntPtr hwnd,ref Guid iid);
 }
 [DllImport("d3d11.dll")] static extern int D3D11CreateDevice(IntPtr adapter,int type,IntPtr module,uint flags,IntPtr levels,uint count,uint sdk,out IntPtr device,out int level,out IntPtr context);
 [DllImport("d3d11.dll")] static extern int CreateDirect3D11DeviceFromDXGIDevice(IntPtr native,out IntPtr device);
 static IDirect3DDevice Device(){
  IntPtr d=IntPtr.Zero,c=IntPtr.Zero,x=IntPtr.Zero,w=IntPtr.Zero;int level;
  try{
   Marshal.ThrowExceptionForHR(D3D11CreateDevice(IntPtr.Zero,1,IntPtr.Zero,32,IntPtr.Zero,0,7,out d,out level,out c));
   var iid=new Guid("54ec77fa-1377-44e6-8c32-88fd5f44c84c");
   Marshal.ThrowExceptionForHR(Marshal.QueryInterface(d,ref iid,out x));
   Marshal.ThrowExceptionForHR(CreateDirect3D11DeviceFromDXGIDevice(x,out w));
   return (IDirect3DDevice)Marshal.GetObjectForIUnknown(w);
  }finally{foreach(var p in new[]{w,x,c,d})if(p!=IntPtr.Zero)Marshal.Release(p);}
 }
 IDirect3DDevice device;
 GraphicsCaptureItem item;
 Direct3D11CaptureFramePool pool;
 GraphicsCaptureSession session;
 [ComImport,Guid("905a0fef-bc53-11df-8c49-001e4fc686da"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface IBytes{ IntPtr Buffer(); }
 Bitmap view;
 internal Bitmap Current {get{return view;}}
 Windows.Storage.Streams.Buffer bytes;
 internal SceneCapture(IntPtr hwnd){
  if(!GraphicsCaptureSession.IsSupported())throw new NotSupportedException();
  var factory=(IWindowCapture)WindowsRuntimeMarshal.GetActivationFactory(typeof(GraphicsCaptureItem));
  var iid=new Guid("79c3f95b-31f7-4ec2-a464-632ef5d30760");
  var ptr=factory.CreateForWindow(hwnd,ref iid);
  try{item=(GraphicsCaptureItem)Marshal.GetObjectForIUnknown(ptr);}finally{Marshal.Release(ptr);}
  try{
   device=Device();
   pool=Direct3D11CaptureFramePool.CreateFreeThreaded(device,DirectXPixelFormat.B8G8R8A8UIntNormalized,1,item.Size);
   session=pool.CreateCaptureSession(item);
   session.StartCapture();
  }catch{Dispose();throw;}
 }
 internal bool Read(int w,int h){
  using(var frame=pool.TryGetNextFrame()){
   if(frame==null)return false;

   if(frame.ContentSize.Width!=w||frame.ContentSize.Height!=h)throw new InvalidOperationException("size");
   var op=SoftwareBitmap.CreateCopyFromSurfaceAsync(frame.Surface);
   using(var ready=new System.Threading.ManualResetEvent(false)){
    op.Completed=(operation,status)=>{try{ready.Set();}catch(ObjectDisposedException){}};
    if(!ready.WaitOne(150)){op.Cancel();throw new TimeoutException();}
   }
   try{
   using(var image=op.GetResults()){
    if(bytes==null)bytes=new Windows.Storage.Streams.Buffer(checked((uint)(w*h*4)));
    image.CopyToBuffer(bytes);
    // The native IBuffer owns the pixels. Consume synchronously before the next Read.
    if(bytes.Length!=w*h*4)throw new InvalidOperationException();
    if(view==null)view=new Bitmap(w,h,w*4,PixelFormat.Format32bppRgb,((IBytes)(object)bytes).Buffer());
   }
   }finally{op.Close();}
   return true;
  }
 }
 public void Dispose(){
  if(view!=null){view.Dispose();view=null;}
  try{if(session!=null)session.Dispose();}
  finally{try{if(pool!=null)pool.Dispose();}finally{if(device!=null)device.Dispose();}}
  session=null;pool=null;device=null;item=null;bytes=null;
 }
}