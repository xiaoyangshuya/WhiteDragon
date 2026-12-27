param([switch]$SelfTest)
$ErrorActionPreference='Stop'
function Test-RestoreReceipt([string]$Record,[int]$HostId){
 return $Record -match ("(?m)\[host "+$HostId+"\] Restore complete\.\r?$")
}
if($SelfTest){
 if(!(Test-RestoreReceipt '[host 42] Restore complete.' 42) -or
    (Test-RestoreReceipt '[host 24] Restore complete.' 42) -or
    (Test-RestoreReceipt '[host 42] Restore requested.' 42)){throw 'Invalid restore receipt'}
 Write-Host 'PASS restore acknowledgement and host identity';return
}
Set-Location -LiteralPath $PSScriptRoot
$exe=Join-Path $PSScriptRoot 'DragonStudio.exe'
$running=@(Get-Process DragonStudio -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $exe})
if($running.Count -ne 1){
 Write-Host 'No unique running host in this folder. Use the same folder you launched from.'
 exit 2
}
$hostId=$running[0].Id
$log=Join-Path $PSScriptRoot 'status.log'
$flag=Join-Path $PSScriptRoot 'stop.flag'
if(Test-Path -LiteralPath $flag){
 $tail=(Get-Content -LiteralPath $log -Tail 30 -Encoding UTF8) -join [Environment]::NewLine
 if(Test-RestoreReceipt $tail $hostId){Write-Host 'Already restored.';exit 0}
}
try{
 $offset=(Get-Item -LiteralPath $log).Length
 [IO.File]::WriteAllText($flag,'restore')
}catch{
 Write-Host 'Cannot read host log or write stop.flag. Check folder permissions.'
 exit 3
}
Write-Host 'Restore requested. Waiting for the running host...'
$clock=[Diagnostics.Stopwatch]::StartNew()
while($clock.Elapsed.TotalSeconds -lt 15){
 Start-Sleep -Milliseconds 300
 try{
  $stream=[IO.File]::Open($log,'Open','Read','ReadWrite')
  try{
   [void]$stream.Seek($offset,'Begin')
   $reader=New-Object IO.StreamReader($stream)
   try{$ok=Test-RestoreReceipt ($reader.ReadToEnd()) $hostId}finally{$reader.Dispose()}
  }finally{$stream.Dispose()}
 }catch [IO.IOException]{continue}
 if($ok){Write-Host 'Host confirmed restore. Client stays open.';exit 0}
 if($running[0].HasExited){break}
}
Write-Host 'Restore unconfirmed. Check status.log. Save work before quitting the client.'
exit 4
