<#
.SYNOPSIS Sobe a stack de homologacao local do Orion Auth (somente containers orion-lab-*).
.PARAMETER WithDns   Sobe tambem o DNS privado (CoreDNS) para o emulador Android.
.PARAMETER Rebuild   Reconstroi a imagem web (orion-auth-web:lab).
#>
[CmdletBinding()]
param([switch]$WithDns, [switch]$Rebuild)
. "$PSScriptRoot\_Common.ps1"
Initialize-OrionLab
$e = Read-OrionEnv
if (-not (docker info 2>$null)) { throw 'Docker nao esta em execucao (inicie o Docker Desktop).' }

if ((Get-ContainerHealth 'orion-lab-proxy') -eq 'ausente') {
  $p = [int]$e.ORION_HTTPS_PORT
  $busy = Get-NetTCPConnection -State Listen -LocalPort $p -ErrorAction SilentlyContinue
  if ($busy) { throw "Porta $p ja em uso (PID $($busy[0].OwningProcess)). Ajuste ORION_HTTPS_PORT em $script:EnvFile." }
}
Invoke-Dc config -q
$img = docker images -q orion-auth-web:lab
if ($Rebuild -or -not $img) { Write-Log 'construindo imagem web (demorado na primeira vez)'; Invoke-Dc build web }
$prof = @(); if ($WithDns) { $prof = @('--profile', 'dns') }
Invoke-Dc @prof up -d
if (-not (Wait-OrionHealthy 300)) { Invoke-Dc ps; throw 'stack nao ficou saudavel' }
Invoke-Dc ps
Write-Log "pronto: https://auth.orion.test  https://api-auth.orion.test  (hosts: veja docs/HOMOLOGACAO-LOCAL.md)"
