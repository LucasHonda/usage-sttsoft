param([string]$InstallDir=(Join-Path $env:LOCALAPPDATA 'STT AI Usage'))
$ErrorActionPreference='Stop'
$nodeExe=(Get-Command node -ErrorAction Stop).Source
# A GUI launcher owns a separate hidden console, avoiding terminal Ctrl+C signals.
# It waits for Node so Task Scheduler can track failures and restart the collector.
$nodeCommand='"'+$nodeExe+'" "'+(Join-Path $InstallDir 'collector.js')+'" "'+(Join-Path $InstallDir 'collector.json')+'" >> "'+(Join-Path $InstallDir 'collector.log')+'" 2>&1'
$command='"'+$env:ComSpec+'" /d /s /c "'+$nodeCommand+'"'
$launcher=Join-Path $InstallDir 'launcher.vbs'
@('Set shell = CreateObject("WScript.Shell")',('result = shell.Run("'+$command.Replace('"','""')+'", 0, True)'),'WScript.Quit result') | Set-Content -LiteralPath $launcher -Encoding unicode
$action=New-ScheduledTaskAction -Execute (Join-Path $env:WINDIR 'System32/wscript.exe') -Argument ('//B //Nologo "'+$launcher+'"')
$trigger=New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$principal=New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'STT AI Usage Collector' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName 'STT AI Usage Collector'
