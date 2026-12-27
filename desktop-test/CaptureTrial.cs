using System;
using System.IO;

// Temporary, local switch for paired measurements only. Ignore stale or malformed trials.
internal static class CaptureTrial {
 static readonly System.Diagnostics.Stopwatch clock=System.Diagnostics.Stopwatch.StartNew();
 static long next;
 static string cached="";
 internal static string Read(string studio){
  long now=clock.ElapsedMilliseconds;
  if(now>=next){cached=ReadFile(studio);next=now+500;}
  return cached;
 }
 static string ReadFile(string studio){
  try{
   var file=new FileInfo(Path.Combine(studio,"capture-test"));
   if(!file.Exists||file.Length>8||(file.Attributes&FileAttributes.ReparsePoint)!=0)return "";
   double age=(DateTime.UtcNow-file.LastWriteTimeUtc).TotalSeconds;
   if(age<0||age>50)return "";
   string phase=File.ReadAllText(file.FullName).Trim();
   return phase=="on"||phase=="off"?phase:"";
  }catch(IOException){return "";}catch(UnauthorizedAccessException){return "";}
 }
}
