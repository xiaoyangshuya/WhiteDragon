param([ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9]+)?$')][string]$Version='0.9.0-rc5')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
. (Join-Path $PSScriptRoot 'ReleaseFiles.ps1')
foreach($f in $files){
 if($f -eq 'desktop-test\DragonStudio.exe'){continue}
 $item=Get-Item -LiteralPath $f -Force
 if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or !$item.Length){throw "Invalid release file: $f"}
 if($f -match '\.c?js$'){& node.exe --check $f;if($LASTEXITCODE){throw "Invalid script: $f"}}
}
$target=Join-Path $PSScriptRoot 'dist'
[void][IO.Directory]::CreateDirectory($target)
$stem="WhiteDragon-$Version-win-x64"
$out=Join-Path $target "$stem.zip"
if(Test-Path -LiteralPath $out){$out=Join-Path $target "$stem-$(Get-Date -Format yyyyMMdd-HHmmssfff).zip"}
$csc=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$stage=Join-Path $target ([guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($stage)
$bin=Join-Path $stage 'DragonStudio.exe' 
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
try {
 & $csc /nologo /codepage:65001 /r:System.Web.Extensions.dll /r:System.Drawing.dll /win32manifest:desktop-test\physical.manifest /target:winexe "/out:$bin" desktop-test\DragonStudio.cs
 if($LASTEXITCODE){throw "Build failed"}
 $zip=[IO.Compression.ZipFile]::Open($out,[IO.Compression.ZipArchiveMode]::Create)
 try{
  foreach($f in $files){
   $src=if($f -eq 'desktop-test\DragonStudio.exe'){$bin}else{Join-Path $PSScriptRoot $f}
   [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$src,("WhiteDragon/"+$f.Replace('\','/')),[IO.Compression.CompressionLevel]::Optimal)
  }
 }finally{$zip.Dispose()}
 $hash=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash
 Set-Content -LiteralPath "$out.sha256" -Value "$hash  $([IO.Path]::GetFileName($out))" -Encoding ASCII
 Write-Host "Created: $out"
}finally{
 if(Test-Path -LiteralPath $bin){Remove-Item -LiteralPath $bin}
 if(Test-Path -LiteralPath $stage){[IO.Directory]::Delete($stage,$false)}
}