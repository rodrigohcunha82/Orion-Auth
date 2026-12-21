<#
.SYNOPSIS Para os containers orion-lab-* (stop). NUNCA remove volumes nem usa prune.
#>
[CmdletBinding()]
param()
. "$PSScriptRoot\_Common.ps1"
Invoke-Dc --profile dns stop
Invoke-Dc --profile dns ps -a
Write-Log 'parado; volumes e dados preservados'
