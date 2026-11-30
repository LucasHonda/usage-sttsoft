param([string]$InstallDir=(Join-Path $env:LOCALAPPDATA 'STT AI Usage'))
$ErrorActionPreference='Stop'
$nodeExe=(Get-Command node -ErrorAction Stop).Source
# The Node collector uses a PID lock to prevent simultaneous readers.
& $nodeExe (Join-Path $InstallDir 'collector.js') (Join-Path $InstallDir 'collector.json') >> (Join-Path $InstallDir 'collector.log') 2>&1
