param([string]$InstallDir=(Join-Path $env:LOCALAPPDATA 'STT AI Usage'),[string]$ServerUrl,[switch]$ReplaceKey)
$ErrorActionPreference='Stop'
$path=Join-Path $InstallDir 'collector.json'
$config=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
if($ServerUrl){$config.url=$ServerUrl}
if($ReplaceKey){$secret=Read-Host 'Nova chave do agente' -AsSecureString;$config.key=[System.Net.NetworkCredential]::new('',$secret).Password}
$config | ConvertTo-Json | Set-Content -LiteralPath $path -Encoding utf8NoBOM
Write-Host 'Configuração atualizada; reinicie a tarefa STT AI Usage Collector para aplicá-la.'
