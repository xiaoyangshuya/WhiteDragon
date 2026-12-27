param([switch]$SelfTest)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$groups=@{}
Get-Process ChatGPT,DragonStudio,wallpaper64 -ErrorAction SilentlyContinue|ForEach-Object {$groups[$_.Id]=$_.Name}
function Read-Meters{
 $cpu=@{};$ws=@{};$mem=@{};$gpu=@{}
 foreach($proc in Get-Process -Id @($groups.Keys) -ErrorAction SilentlyContinue){
 $g=$groups[$proc.Id];$cpu[$g]+=$proc.CPU;$ws[$g]+=$proc.WorkingSet64;$mem[$g]+=$proc.PrivateMemorySize64}
 $t=[DateTime]::UtcNow
 foreach($e in Get-CimInstance -Query 'SELECT Name, RunningTime FROM Win32_PerfRawData_GPUPerformanceCounters_GPUEngine'){
 if($e.Name -match '^pid_(\d+)_(.+)$' -and $groups.ContainsKey([int]$Matches[1])){$gpu[$e.Name]=[double]$e.RunningTime}}
 @{cpu=$cpu;ws=$ws;mem=$mem;gpu=$gpu;t=$t}
}

function Read-Frame($line,$phase){
 if($line -match "^(\d+×\d+) · ([\d.]+) fps · (balanced|smooth) front test-$phase (auto|compat) · (WGC(?:\+PrintWindow)?|PrintWindow) · .*?(视图 \d+×\d+)"){
  if(($phase -eq 'on') -ne ($Matches[4] -eq 'auto' -and $Matches[5] -like 'WGC*')){throw '实际捕获方式与测试不符，已停止。'}
  return @{size="$($Matches[1]) $($Matches[3]) $($Matches[6])";fps=$Matches[2];mode=$Matches[5]}
 }
 throw '前台档位或记录异常，请保持同一原生场景、平衡或流畅档。'
}
if($SelfTest){
 $null=Read-Meters
 foreach($s in 'off compat · PrintWindow','on auto · WGC','on auto · WGC+PrintWindow'){
  $null=Read-Frame "1306×871 · 16.8 fps · balanced front test-$s · 回退 1 · 视图 2400×1632" ($s.Split(' ')[0])
 }
 'OK';return
}
$exe=(Resolve-Path desktop-test/DragonStudio.exe).Path
$hostProcess=@(Get-Process DragonStudio|Where-Object Path -eq $exe)
if($hostProcess.Count -ne 1 -or @($groups.Values|Where-Object {$_ -eq 'DragonStudio'}).Count -ne 1){throw '请先只启动本目录的 0.9.1-rc5。'}
function Read-Scene {
 $file=Get-Item WallpaperStudio/heartbeat
 if(([datetime]::UtcNow-$file.LastWriteTimeUtc).TotalSeconds -gt 9 -or (Get-Content $file.FullName -Raw) -ne 'scene:playing'){throw '原生场景未播放'}
 Get-Content WallpaperStudio/active -Raw
}
Write-Host '请在 90 秒内切回客户端并保持前台约 75 秒。将先关闭再开启 Windows 图形捕获，然后恢复偏好。'
$deadline=[datetime]::UtcNow.AddSeconds(90)
$scene=$null
do{
 Start-Sleep 2
 try{
  $candidate=Read-Scene
  $latest=Get-Item WallpaperStudio/frames
  if(([datetime]::UtcNow-$latest.LastWriteTimeUtc).TotalSeconds -lt 5 -and (Get-Content $latest.FullName -Raw) -match '(balanced|smooth) front '){$scene=$candidate}
 }catch{continue}
}while(!$scene -and [datetime]::UtcNow -lt $deadline)
if(!$scene){throw '等待前台原生场景超时，未变更捕获方式。'}
$out=Join-Path $PWD ("SceneReport-$(Get-Date -Format yyyyMMdd-HHmmssfff).csv")
$flag=Join-Path $PWD 'WallpaperStudio/capture-test'
if((Test-Path $flag) -and ((Get-Item $flag).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Invalid flag'}
$lease=[IO.File]::Open(($flag+'.lock'),'OpenOrCreate','Write','None')
$size=$null
try{
 foreach($phase in 'off','on'){
  $start=[datetime]::UtcNow
  $bytes=[Text.Encoding]::ASCII.GetBytes($phase)
  [IO.File]::WriteAllBytes($flag,$bytes)
  Start-Sleep 9
  $a=Read-Meters
  do{
   Start-Sleep -Milliseconds 1500
   $b=Read-Meters;$dt=($b.t-$a.t).TotalSeconds;$peaks=@{}
   foreach($key in $b.gpu.Keys){if($a.gpu.ContainsKey($key) -and $key -match '^pid_(\d+)_(.+)$'){$g=$groups[[int]$Matches[1]];$k=$g+'|'+$Matches[2];$peaks[$k]+=($b.gpu[$key]-$a.gpu[$key])/100000/$dt}}
   if($hostProcess[0].HasExited -or (Read-Scene) -ne $scene){throw '场景已变化'}
   $file=Get-Item WallpaperStudio/frames
   if($file.LastWriteTimeUtc -lt $start -or ($b.t-$file.LastWriteTimeUtc).TotalSeconds -gt 7){throw '帧记录过期'}
   $line=Get-Content $file.FullName -Raw -Encoding UTF8
   $frame=Read-Frame $line $phase
   if($size -and $size -ne $frame.size){throw '尺寸或档位变化'}
   $size=$frame.size
   foreach($g in $b.cpu.Keys){
    $max=($peaks.GetEnumerator()|Where-Object Key -like "$g|*"|Measure-Object Value -Maximum).Maximum
    [pscustomobject]@{time=$b.t.ToString('o');phase=$phase;mode=$frame.mode;group=$g;frameTime=$file.LastWriteTimeUtc.ToString('o');fps=$frame.fps;cpu=($b.cpu[$g]-$a.cpu[$g])*100/$dt/[Environment]::ProcessorCount;gpu=$max;wsMiB=$b.ws[$g]/1MB;privateMiB=$b.mem[$g]/1MB;details=$line}|Export-Csv $out -Append -Encoding utf8
   }
   $a=$b
  }while(($b.t-$start).TotalSeconds -lt 36)
 }
}finally{try{[IO.File]::WriteAllText($flag,'')}finally{$lease.Dispose()}}
Write-Host $out
Import-Csv $out|Group-Object phase,group|ForEach-Object {
 $rows=$_.Group
 [pscustomobject]@{test=$_.Name;fps=($rows|Sort-Object frameTime -Unique|Measure-Object fps -Average).Average;cpu=($rows|Measure-Object cpu -Average).Average;gpu=($rows|Where-Object gpu|Measure-Object gpu -Average).Average;wsMiB=($rows|Measure-Object wsMiB -Average).Average}
}|Format-Table -AutoSize
