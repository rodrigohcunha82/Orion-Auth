<#
.SYNOPSIS Reinicia a stack de homologacao (stop + up). Preserva volumes.
#>
[CmdletBinding()]
param([switch]$WithDns)
& "$PSScriptRoot\Stop-OrionAuth.ps1"
& "$PSScriptRoot\Start-OrionAuth.ps1" -WithDns:$WithDns
