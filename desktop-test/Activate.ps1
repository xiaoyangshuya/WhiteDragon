param([switch]$SelfTest,[switch]$Fast)
$ErrorActionPreference='Stop'
function Get-LaunchResult([string]$LogText){
 # Only inspect host records appended during this launch.
 $result='pending'
 foreach($line in ($LogText -split "\r?\n")){
  if($line -match '\[host [^\]]+\] (Stopped:|Already running|Invalid argument|Unexpected startup|Desktop exited|Package path check failed)'){return 'failed'}
  if($line -match '\[host [^\]]+\] pages=\d+ local=\d+ active=([0-9]+) '){
   $result=if([int]$Matches[1] -gt 0){'ready'}else{'pending'}
  }
 }
 return $result
}
if($SelfTest){
 $ready='[host 1] pages=1 local=1 active=1 applied'
 foreach($sample in @(
  @{line=$ready;expected='ready'},
  @{line='[host 2] pages=1 local=0 active=0 waiting';expected='pending'},
  @{line='[host 1] Already running.';expected='failed'},
  @{line=($ready+[Environment]::NewLine+'[host 1] Stopped: IOError');expected='failed'},
  @{line='';expected='pending'}
 )){
  if((Get-LaunchResult $sample.line) -ne $sample.expected){throw 'Launch state test failed'}
 }
 Write-Host 'PASS launch state checks';return
}
Set-Location -LiteralPath $PSScriptRoot
function Write-LaunchLog($message){
 Write-Host $message
 Add-Content -LiteralPath '.\status.log' -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff')+' [launcher] '+$message) -Encoding UTF8
}
try{
 if(Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Where-Object {$_.Path -like '*\OpenAI.Codex_*\app\ChatGPT.exe'}){
  Write-LaunchLog 'ChatGPT is already running. Quit from the tray first.';exit 4
 }
 if(!$Fast){
  & '..\WallpaperStudio\Launch.cmd' --background
  if($LASTEXITCODE){throw 'Wallpaper Studio launch failed'}
 }
 Write-LaunchLog 'Requesting Windows package activation'
 $log=Join-Path $PSScriptRoot 'status.log'
 $start=if(Test-Path -LiteralPath $log){(Get-Item -LiteralPath $log).Length}else{0}
 Invoke-CommandInDesktopPackage -PackageFamilyName 'OpenAI.Codex_2p2nqsd0c76g0' -AppId App -Command (Join-Path $PSScriptRoot 'DragonStudio.exe') -Args 'desktop' -ErrorAction Stop
 $clock=[Diagnostics.Stopwatch]::StartNew()
 while($clock.Elapsed.TotalSeconds -lt 35){
  Start-Sleep -Milliseconds 500
  try{
   $stream=[IO.File]::Open($log,'Open','Read','ReadWrite')
   try{
    [void]$stream.Seek($start,'Begin')
    $reader=New-Object IO.StreamReader($stream)
    try{$state=Get-LaunchResult ($reader.ReadToEnd())}finally{$reader.Dispose()}
   }finally{$stream.Dispose()}
  }catch [IO.IOException]{continue}
  if($state -eq 'ready'){Write-LaunchLog 'Theme active.';exit 0}
  if($state -eq 'failed'){Write-LaunchLog 'Host stopped. See status.log.';exit 5}
 }
 Write-LaunchLog 'No active theme confirmed in 35 seconds. Check status.log before retrying.';exit 6
}catch{Write-LaunchLog ('Package start failed: '+$_.Exception.Message);exit 1}
