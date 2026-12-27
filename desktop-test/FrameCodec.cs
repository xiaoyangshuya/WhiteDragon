using System;
using System.IO;
using System.Linq;
using System.Text;
// Scene frames only. Serialize the short JSON envelope, then copy the
// encoder's Base64 alphabet directly into its single placeholder.
internal static class FrameCodec {
 static readonly System.Drawing.Imaging.ImageCodecInfo jpeg=System.Drawing.Imaging.ImageCodecInfo.GetImageEncoders().First(x=>x.MimeType=="image/jpeg");
 static readonly System.Drawing.Imaging.EncoderParameters quality=Quality(68),balanced=Quality(60),saver=Quality(52);
 static System.Drawing.Imaging.EncoderParameters Quality(long value){
  var options=new System.Drawing.Imaging.EncoderParameters(1);
  options.Param[0]=new System.Drawing.Imaging.EncoderParameter(System.Drawing.Imaging.Encoder.Quality,value);
  return options;
 }
 // One pending encode overlaps one synchronous pipe send. Rotate under the capture lock.
 internal sealed class Payload {
  internal char[] Text=new char[0];
  internal int Length;
 }
 internal static readonly Payload Empty=new Payload();
 static readonly Payload[] slots={new Payload(),new Payload()};
 static int index;
 internal static void Release(){foreach(var p in slots){p.Text=new char[0];p.Length=0;}}
 internal static Payload Encode(System.Drawing.Bitmap source,MemoryStream output,string profile="balanced"){
  output.Position=0;output.SetLength(0);
  source.Save(output,jpeg,profile=="smooth"?quality:profile=="saver"?saver:balanced);
  int size=checked((int)output.Length);
  int required=checked((size+2)/3*4);
  index^=1;
  Payload p=slots[index];
  if(p.Text.Length<required)p.Text=new char[required+4096];
  p.Length=Convert.ToBase64CharArray(output.GetBuffer(),0,size,p.Text,0);
  return p;
 }
 internal const string Marker="__WD_JPEG_PAYLOAD__";
 static byte[] packet=new byte[0];
 // Exactly one pipe request is in flight. The caller waits for its reply before reuse.
 internal static byte[] Pack(string envelope,Payload data,out int count){
  int pos=envelope.IndexOf(Marker,StringComparison.Ordinal);
  if(pos<0||pos!=envelope.LastIndexOf(Marker,StringComparison.Ordinal))throw new InvalidDataException("Frame envelope");
  int end=pos+Marker.Length;
  int capacity=checked(Encoding.UTF8.GetByteCount(envelope)-Marker.Length+data.Length+1);
  if(packet.Length<capacity)packet=new byte[checked(capacity+16384)];
  int n=Encoding.UTF8.GetBytes(envelope,0,pos,packet,0);
  n+=Encoding.UTF8.GetBytes(data.Text,0,data.Length,packet,n);
  n+=Encoding.UTF8.GetBytes(envelope,end,envelope.Length-end,packet,n);
  packet[n++]=0;count=n;
  return packet;
 }
}
