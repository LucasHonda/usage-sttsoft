param([Parameter(Mandatory=$true)][string]$ServerUrl,[string]$Name=$env:COMPUTERNAME,[string]$InstallDir=(Join-Path $env:LOCALAPPDATA 'STT AI Usage'))
$ErrorActionPreference='Stop'
$sourceRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$nodeExe=(Get-Command node -ErrorAction Stop).Source
if ([int](& $nodeExe -p 'process.versions.node.split(".")[0]') -lt 22) {throw 'Node.js 22.19+ necessário'}
if (!(Test-Path (Join-Path $sourceRoot 'dist/collector.js'))) {throw 'Execute npm ci e npm run build no projeto antes da instalação'}
$apiKey=Read-Host 'Chave do agente (gerada no painel)' -AsSecureString
$keyPlain=[System.Net.NetworkCredential]::new('',$apiKey).Password
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Copy-Item -LiteralPath (Join-Path $sourceRoot 'dist/collector.js') -Destination (Join-Path $InstallDir 'collector.js')
'{"type":"module","private":true}' | Set-Content -LiteralPath (Join-Path $InstallDir 'package.json') -Encoding utf8NoBOM
@{url=$ServerUrl;key=$keyPlain;name=$Name;stateDir=$InstallDir;intervalSeconds=15} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $InstallDir 'collector.json') -Encoding utf8NoBOM
$keyPlain=$null
# Restrict local telemetry configuration to this Windows user and SYSTEM.
& icacls.exe $InstallDir /inheritance:r /grant:r "$($env:USERDOMAIN)\$($env:USERNAME):(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
# The bundle keeps external zod; copy only its runtime, no provider credentials.
$moduleDir=Join-Path $InstallDir 'node_modules'
New-Item -ItemType Directory -Force -Path $moduleDir | Out-Null
Copy-Item -LiteralPath (Join-Path $sourceRoot 'node_modules/zod') -Destination $moduleDir -Recurse -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'start.ps1') -Destination (Join-Path $InstallDir 'start.ps1') -Force
& (Join-Path $PSScriptRoot 'autostart.ps1') -InstallDir $InstallDir
Write-Host 'Instalação concluída. O coletor inicia agora e após o login.'
