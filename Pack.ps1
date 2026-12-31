param([ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9]+)?$')][string]$Version='0.9.1-rc5')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
if($Version -ne '0.9.1-rc5'){throw 'Package version must match the host and installer.'}
foreach($file in 'Install.ps1','desktop-test\Start.cmd','desktop-test\DragonStudio.cs','README.md','docs\GUIDE.md'){
 if(!(Get-Content -LiteralPath $file -Raw -Encoding UTF8).Contains($Version)){throw "Version mismatch: $file"}
}
foreach($file in 'desktop-test\DragonStudio.cs','desktop-test\theme.js','WallpaperStudio\server.cjs','README.md','docs\GUIDE.md'){
 $text=Get-Content -LiteralPath $file -Raw -Encoding UTF8
 if(!$text.Contains('48766') -or $text.Contains('48765')){throw "Manager port mismatch: $file"}
}
& (Join-Path $PSScriptRoot 'desktop-test\Activate.ps1') -SelfTest
& (Join-Path $PSScriptRoot 'desktop-test\Restore.ps1') -SelfTest
. (Join-Path $PSScriptRoot 'ReleaseFiles.ps1')
foreach($f in $files){
 if($f -in 'desktop-test\DragonStudio.exe','WhiteDragon.exe'){continue}
 $item=Get-Item -LiteralPath $f -Force
 if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or !$item.Length){throw "Invalid release file: $f"}
 if($f -match '\.c?js$'){& node.exe --check $f;if($LASTEXITCODE){throw "Invalid script: $f"}}
}
& node.exe tests/render.cjs
if($LASTEXITCODE){throw 'Offline tests failed'}
foreach($test in Get-ChildItem tests -Filter 'quota-*.cjs'){
 & node.exe $test.FullName
 if($LASTEXITCODE){throw "Test failed: $test"}
}
$target=Join-Path $PSScriptRoot 'dist'
[void][IO.Directory]::CreateDirectory($target)
$stem="WhiteDragon-$Version-A1-win-x64"
$out=Join-Path $target "$stem.zip"
if(Test-Path -LiteralPath $out){$out=Join-Path $target "$stem-$(Get-Date -Format yyyyMMdd-HHmmssfff).zip"}
$csc=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$stage=Join-Path $target ([guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($stage)
$bin=Join-Path $stage 'DragonStudio.exe' 
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
try {
 $launcher=Join-Path $stage 'WhiteDragon.exe'
 & $csc /nologo /optimize+ /platform:x64 /codepage:65001 /target:winexe "/out:$launcher" Launcher.cs
 if($LASTEXITCODE){throw "Launcher build failed"}
 $refs=@('Foundation','Graphics','Storage','System','UI')|ForEach-Object {"/r:$env:SystemRoot\System32\WinMetadata\Windows.$_.winmd"}
 & $csc @refs /r:System.Runtime.dll /r:System.Runtime.InteropServices.dll /r:System.Runtime.WindowsRuntime.dll /r:System.Runtime.InteropServices.WindowsRuntime.dll /nologo /codepage:65001 /r:System.Web.Extensions.dll /r:System.Drawing.dll /platform:x64 /optimize+ /win32manifest:desktop-test\physical.manifest /target:winexe "/out:$bin" desktop-test\DragonStudio.cs desktop-test\FrameCodec.cs desktop-test\SceneCapture.cs desktop-test\CaptureSource.cs desktop-test\CaptureTrial.cs
 if($LASTEXITCODE){throw "Build failed"}
 $zip=[IO.Compression.ZipFile]::Open($out,[IO.Compression.ZipArchiveMode]::Create)
 try{
  foreach($f in $files){
   $src=if($f -eq 'desktop-test\DragonStudio.exe'){$bin}elseif($f -eq 'WhiteDragon.exe'){$launcher}else{Join-Path $PSScriptRoot $f}
   [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$src,("WhiteDragon/"+$f.Replace('\','/')),[IO.Compression.CompressionLevel]::Optimal)
  }
 }finally{$zip.Dispose()}
 $hash=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash
 Set-Content -LiteralPath "$out.sha256" -Value "$hash  $([IO.Path]::GetFileName($out))" -Encoding ASCII
 Write-Host "Created: $out"
}finally{
 if(Test-Path -LiteralPath $bin){Remove-Item -LiteralPath $bin}
 if($launcher -and (Test-Path -LiteralPath $launcher)){Remove-Item -LiteralPath $launcher}
 if(Test-Path -LiteralPath $stage){[IO.Directory]::Delete($stage,$false)}
}