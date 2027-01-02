param([ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9]+)?$')][string]$Version='0.9.3-rc5')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
if($Version -ne '0.9.3-rc5'){throw 'Package version must match the host and launcher.'}
foreach($file in 'Launcher.cs','LauncherOps.cs','desktop-test\DragonStudio.cs','README.md','docs\GUIDE.md','CHANGELOG.md','Measure-Scene.ps1'){
 if(!(Get-Content -LiteralPath $file -Raw -Encoding UTF8).Contains($Version)){throw "Version mismatch: $file"}
}
foreach($file in 'desktop-test\DragonStudio.cs','desktop-test\theme.js','WallpaperStudio\server.cjs','README.md','docs\GUIDE.md'){
 $text=Get-Content -LiteralPath $file -Raw -Encoding UTF8
 if(!$text.Contains('48766') -or $text.Contains('48765')){throw "Manager port mismatch: $file"}
}
. (Join-Path $PSScriptRoot 'ReleaseFiles.ps1')
foreach($f in $files){
 if($f -in 'desktop-test\DragonStudio.exe','WhiteDragon.exe','manifest.sha256'){continue}
 $item=Get-Item -LiteralPath $f -Force
 if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or !$item.Length){throw "Invalid release file: $f"}
 if($f -match '\.c?js$'){& node.exe --check $f;if($LASTEXITCODE){throw "Invalid script: $f"}}
 if($f -match '\.cmd$'){
  $cmdText=[IO.File]::ReadAllText((Join-Path $PSScriptRoot $f),[Text.Encoding]::UTF8)
  if(($cmdText -replace "`r`n","").Contains("`n")){throw "CMD script must use CRLF line endings: $f"}
 }
}
& node.exe tests/render.cjs
if($LASTEXITCODE){throw 'Offline tests failed'}
& node.exe tests/quota-stability.cjs
if($LASTEXITCODE){throw 'Quota stability tests failed'}
$target=Join-Path $PSScriptRoot 'dist'
[void][IO.Directory]::CreateDirectory($target)
$stem="WhiteDragon-$Version-win-x64"
$out=Join-Path $target "$stem.zip"
if(Test-Path -LiteralPath $out){$out=Join-Path $target "$stem-$(Get-Date -Format yyyyMMdd-HHmmssfff).zip"}
$csc=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$stage=Join-Path $target ([guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($stage)
$stageBin=Join-Path $stage 'desktop-test\DragonStudio.exe'
$stageLauncher=Join-Path $stage 'WhiteDragon.exe'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
try {
 foreach($f in $files){
  if($f -in 'desktop-test\DragonStudio.exe','WhiteDragon.exe','manifest.sha256'){continue}
  $dst=Join-Path $stage $f
  $dir=[IO.Path]::GetDirectoryName($dst)
  if(!(Test-Path -LiteralPath $dir)){[void][IO.Directory]::CreateDirectory($dir)}
  [IO.File]::Copy((Join-Path $PSScriptRoot $f),$dst,$true)
 }
 & $csc /nologo /optimize+ /platform:x64 /codepage:65001 /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /win32manifest:launcher.manifest /target:winexe "/out:$stageLauncher" Launcher.cs LauncherOps.cs Diagnostics.cs
 if($LASTEXITCODE){throw "Launcher build failed"}
 $refs=@('Foundation','Graphics','Storage','System','UI')|ForEach-Object {"/r:$env:SystemRoot\System32\WinMetadata\Windows.$_.winmd"}
 & $csc @refs /r:System.Runtime.dll /r:System.Runtime.InteropServices.dll /r:System.Runtime.WindowsRuntime.dll /r:System.Runtime.InteropServices.WindowsRuntime.dll /nologo /codepage:65001 /r:System.Web.Extensions.dll /r:System.Drawing.dll /platform:x64 /optimize+ /win32manifest:desktop-test\physical.manifest /target:winexe "/out:$stageBin" desktop-test\DragonStudio.cs desktop-test\FrameCodec.cs desktop-test\SceneCapture.cs desktop-test\CaptureSource.cs desktop-test\CaptureTrial.cs
 if($LASTEXITCODE){throw "Host build failed"}
 $manifestLines=New-Object System.Collections.Generic.List[string]
 foreach($f in ($files | Where-Object { $_ -ne 'manifest.sha256' } | Sort-Object)){
  $h=(Get-FileHash -LiteralPath (Join-Path $stage $f) -Algorithm SHA256).Hash
  $manifestLines.Add("$h  $($f.Replace('\','/'))")
 }
 $manifestPath=Join-Path $stage 'manifest.sha256'
 [IO.File]::WriteAllLines($manifestPath,$manifestLines.ToArray(),(New-Object System.Text.UTF8Encoding($false)))
 $checkProc=Start-Process -FilePath $stageLauncher -ArgumentList 'check' -WorkingDirectory $stage -Wait -PassThru
 if($checkProc.ExitCode -ne 0){throw "Staged launcher self-test failed (exit=$($checkProc.ExitCode))"}
 $installCheckProc=Start-Process -FilePath $stageLauncher -ArgumentList 'install','--check' -WorkingDirectory $stage -Wait -PassThru
 if($installCheckProc.ExitCode -ne 0){throw "Staged install check failed (exit=$($installCheckProc.ExitCode))"}
 $zip=[IO.Compression.ZipFile]::Open($out,[IO.Compression.ZipArchiveMode]::Create)
 try{
  foreach($f in $files){
   $src=Join-Path $stage $f
   [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$src,("WhiteDragon/"+$f.Replace('\','/')),[IO.Compression.CompressionLevel]::Optimal)
  }
 }finally{$zip.Dispose()}
 $launcherHash=(Get-FileHash -LiteralPath $stageLauncher -Algorithm SHA256).Hash
 $hostHash=(Get-FileHash -LiteralPath $stageBin -Algorithm SHA256).Hash
 $zipHash=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash
 Set-Content -LiteralPath "$out.sha256" -Value "$zipHash  $([IO.Path]::GetFileName($out))" -Encoding ASCII
 Write-Host "WhiteDragon.exe  SHA256: $launcherHash"
 Write-Host "DragonStudio.exe SHA256: $hostHash"
 Write-Host "ZIP              SHA256: $zipHash"
 Write-Host "Created: $out"
}finally{
 if(Test-Path -LiteralPath $stage){Remove-Item -LiteralPath $stage -Recurse -Force}
}
