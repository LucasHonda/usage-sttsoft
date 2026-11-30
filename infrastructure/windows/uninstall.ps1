param([string]$InstallDir=(Join-Path $env:LOCALAPPDATA 'STT AI Usage'))
$ErrorActionPreference='Stop'
Stop-ScheduledTask -TaskName 'STT AI Usage Collector' -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName 'STT AI Usage Collector' -Confirm:$false -ErrorAction SilentlyContinue
Write-Host "Inicialização automática removida. Dados e configuração preservados em $InstallDir. Revogue a chave pelo painel."
