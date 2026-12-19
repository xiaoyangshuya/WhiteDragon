$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'ReleaseFiles.ps1')
if(![Environment]::Is64BitOperatingSystem){throw 'Windows x64 required.'}
if(!(Test-Path -LiteralPath (Join-Path $PSScriptRoot 'desktop-test\DragonStudio.exe') -PathType Leaf)){throw 'Extract the Windows release ZIP first. Source users must run 04-Repack.cmd.'}
if(!(Get-Command node.exe -ErrorAction SilentlyContinue)){throw 'Install Node.js 22 or newer first.'}
& node.exe -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if($LASTEXITCODE){throw 'Node.js 22 or newer required.'}
$dest=Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Codex\WhiteDragon\0.9.0-rc5'
$entry=Join-Path $dest '00-Start-All.cmd'
if($PSScriptRoot -ne $dest){
 foreach($file in $files){
  $src=Join-Path $PSScriptRoot $file
  $to=Join-Path $dest $file
  if(!(Test-Path -LiteralPath $src -PathType Leaf)){throw "Incomplete release: $file. Extract the release ZIP first."}
  if((Test-Path -LiteralPath $to) -and (Get-FileHash -LiteralPath $src).Hash -ne (Get-FileHash -LiteralPath $to).Hash){throw "Existing file differs. Back up before reinstalling: $to"}
 }
 foreach($file in $files){
  $to=Join-Path $dest $file
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to))
  if(!(Test-Path -LiteralPath $to)){[IO.File]::Copy((Join-Path $PSScriptRoot $file),$to)}
 }
}
Write-Host "Installed files: $dest"
$link=Join-Path ([Environment]::GetFolderPath('Programs')) 'ChatGPT - White Dragon RC5.lnk'
$ws=New-Object -ComObject WScript.Shell
$tempLink=Join-Path $dest 'ChatGPT - White Dragon RC5.lnk'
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
try{[IO.File]::Copy($tempLink,$link,$true)}catch{throw 'Start Menu unavailable. Files installed. Run 00-Start-All.cmd from the installed folder.'}
if($ws.CreateShortcut($link).TargetPath -ne $entry){throw 'Start Menu verification failed'}
Write-Host 'Start Menu ready: ChatGPT - White Dragon RC5. Quit ChatGPT from the tray before launching.'
