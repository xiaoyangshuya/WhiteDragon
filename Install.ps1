param([switch]$CheckOnly,[string]$PortablePath)
$ErrorActionPreference='Stop'
function New-WhiteDragonShortcut($dest,$entry,$link){
$ws=New-Object -ComObject WScript.Shell
$tempLink=Join-Path $dest 'ChatGPT - White Dragon 0.9.1-rc5.lnk'
$s=$ws.CreateShortcut($tempLink)
$s.TargetPath=$entry
$s.WorkingDirectory=$dest
$s.WindowStyle=7
$s.Description='ChatGPT with White Dragon'
$s.IconLocation="$env:SystemRoot\System32\shell32.dll,14"
try {
 $app=Get-Process ChatGPT -ErrorAction Stop | Where-Object Path -like '*\OpenAI.Codex_*\app\ChatGPT.exe' | Select-Object -First 1
 if($app.Path){$s.IconLocation="$($app.Path),0"}
} catch {}
$s.Save()
if($ws.CreateShortcut($tempLink).TargetPath -ne $entry){throw 'Shortcut verification failed'}
if(Test-Path -LiteralPath $link){
 if($ws.CreateShortcut($link).TargetPath -ne $entry){throw "Existing shortcut points elsewhere: $link"}
}
[IO.File]::Copy($tempLink,$link,$true)
if($ws.CreateShortcut($link).TargetPath -ne $entry){throw 'Start Menu verification failed'}
}

. (Join-Path $PSScriptRoot 'ReleaseFiles.ps1')
$dest=Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Codex\WhiteDragon\0.9.1-rc5'
if($PortablePath){$dest=[IO.Path]::GetFullPath($PortablePath)}
foreach($file in $files){
 $src=Join-Path $PSScriptRoot $file
 if(!(Test-Path -LiteralPath $src -PathType Leaf)){throw "Incomplete release: $file. Extract the release ZIP first."}
}
$node=Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1
 & $node.Source -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
 if($LASTEXITCODE){throw 'Node.js 22 or later is required.'}
if($CheckOnly){
 Write-Host "Verified $($files.Count) release files present and Node.js version. No installation performed."
 return
}
$entry=Join-Path $dest '00-Start-All.cmd'
if($PSScriptRoot -ne $dest){
 foreach($file in $files){
  $src=Join-Path $PSScriptRoot $file
  $to=Join-Path $dest $file
  if((Test-Path -LiteralPath $to) -and (Get-FileHash -LiteralPath $src).Hash -ne (Get-FileHash -LiteralPath $to).Hash){throw "Existing file differs. Back up before reinstalling: $to"}
 }
 foreach($file in $files){
  $to=Join-Path $dest $file
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to))
  if(!(Test-Path -LiteralPath $to)){[IO.File]::Copy((Join-Path $PSScriptRoot $file),$to)}
 }
}
foreach($file in $files){
 if((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot $file)).Hash -ne (Get-FileHash -LiteralPath (Join-Path $dest $file)).Hash){throw "Install verification failed: $file"}
}
Write-Host "Installed files: $dest"
if($PortablePath){return}
$link=Join-Path ([Environment]::GetFolderPath('Programs')) 'ChatGPT - White Dragon 0.9.1-rc5.lnk'
New-WhiteDragonShortcut $dest $entry $link
Write-Host 'Start Menu ready: ChatGPT - White Dragon 0.9.1-rc5. Quit ChatGPT from the tray before launching.'
