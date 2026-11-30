param([string]$InstallDir=(Join-Path $env:LOCALAPPDATA 'STT AI Usage'))
$ErrorActionPreference='Stop'
$shellExe=(Get-Command pwsh -ErrorAction Stop).Source
$arguments='-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+(Join-Path $InstallDir 'start.ps1')+'" -InstallDir "'+$InstallDir+'"'
$action=New-ScheduledTaskAction -Execute $shellExe -Argument $arguments
$trigger=New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$principal=New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'STT AI Usage Collector' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName 'STT AI Usage Collector'
