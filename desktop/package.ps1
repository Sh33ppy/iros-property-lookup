param(
    [Parameter(Mandatory=$true)][string]$NodeFolder,
    [Parameter(Mandatory=$true)][string]$Destination
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot
if (Test-Path -LiteralPath $Destination) { throw '새 배포 폴더를 지정하세요.' }
$runtime = New-Item -ItemType Directory -Path (Join-Path $Destination 'runtime')
Copy-Item -LiteralPath (Join-Path $NodeFolder 'node.exe'),(Join-Path $NodeFolder 'LICENSE') -Destination $runtime.FullName
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'dist') -Destination $Destination -Recurse
foreach ($name in 'start.cmd','README.txt','server.mjs') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $Destination
}
Copy-Item -LiteralPath (Join-Path $repo 'LICENSE') -Destination $Destination
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /codepage:65001 /target:exe "/out:$Destination\필지조회.exe" (Join-Path $PSScriptRoot 'Launcher.cs')
if ($LASTEXITCODE -ne 0) { throw '실행 파일 빌드 실패' }
$licenseDir = New-Item -ItemType Directory -Path (Join-Path $Destination 'licenses')
# Include frontend runtime dependencies and their transitive notices under npm or pnpm.
$seen = @{}
function Copy-PackageLicense([string]$dir) {
    $meta = Get-Content -LiteralPath (Join-Path $dir 'package.json') -Raw | ConvertFrom-Json
    $id = ($meta.name -replace '[/@]','_') + '-' + $meta.version
    if ($seen.ContainsKey($id)) { return }
    $seen[$id] = $true
    foreach ($file in Get-ChildItem -LiteralPath $dir -File | Where-Object Name -Match '^(licen[cs]e|notice|copyright)') {
        Copy-Item -LiteralPath $file.FullName -Destination (Join-Path $licenseDir.FullName ($id+'-'+$file.Name))
    }
    if ($meta.dependencies) {
        foreach ($dep in $meta.dependencies.PSObject.Properties.Name) {
            $sub = & node -e "const fs=require('fs'),p=require('path'),m=require('module').createRequire(p.join(fs.realpathSync(process.argv[1]),'package.json'));const d=(m.resolve.paths(process.argv[2])||[]).map(x=>p.join(x,process.argv[2])).find(x=>fs.existsSync(p.join(x,'package.json')));if(d)console.log(d)" $dir $dep
            if ($sub) { Copy-PackageLicense $sub }
        }
    }
}
foreach ($dep in 'react','react-dom','leaflet','xlsx','jszip') { Copy-PackageLicense (Join-Path $repo ('node_modules/'+$dep)) }
