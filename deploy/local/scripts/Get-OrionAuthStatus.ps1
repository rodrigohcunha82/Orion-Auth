<#
.SYNOPSIS Mostra estado, portas e saude dos containers/volumes orion-lab-* (somente leitura).
#>
[CmdletBinding()]
param()
. "$PSScriptRoot\_Common.ps1"
$rows = ($script:Containers + 'orion-lab-dns') | ForEach-Object {
  $st = Get-ContainerHealth $_
  $ports = if ($st -ne 'ausente') { docker port $_ 2>$null | Out-String } else { '' }
  [pscustomobject]@{ Container = $_; Estado = $st; Portas = $ports.Trim() -replace "`r?`n", '; ' }
}
$rows | Format-Table -AutoSize
docker volume ls --filter name=orion-lab- --format '{{.Name}}'
docker network ls --filter name=orion-lab-network --format '{{.Name}}'
$ok = -not ($script:Containers | Where-Object { (Get-ContainerHealth $_) -ne 'healthy' })
Write-Log ("stack: " + $(if ($ok) { 'SAUDAVEL' } else { 'COM PROBLEMAS' }))
if (-not $ok) { exit 1 }
