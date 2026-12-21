<#
.SYNOPSIS Testes da homologacao local: saude, TLS (validacao real contra a CA do lab), cabecalhos, auditoria de conexoes externas e E2E web.
.PARAMETER SkipE2E  Pula o teste de navegador (Edge + Playwright).
#>
[CmdletBinding()]
param([switch]$SkipE2E)
. "$PSScriptRoot\_Common.ps1"
$ErrorActionPreference = 'Continue'
$script:res = @()
function Rec($n, [bool]$ok, $info = '') { $script:res += [pscustomobject]@{ Teste = $n; Ok = $ok }; Write-Host ("{0}  {1} {2}" -f $(if ($ok) { 'PASS' } else { 'FAIL' }), $n, $info) }

foreach ($c in $script:Containers) { Rec "container $c saudavel" ((Get-ContainerHealth $c) -eq 'healthy') }

# TLS validado contra a CA do laboratorio (curl --cacert, sem -k)
$api = Invoke-LabCurl -o NUL -w '%{http_code}' https://api-auth.orion.test/ping
Rec 'API Museum /ping via HTTPS (TLS validado pela CA do lab)' ($api -eq '200') "http=$api"
$web = Invoke-LabCurl -o NUL -w '%{http_code}' https://auth.orion.test/
Rec 'Interface web via HTTPS' ($web -eq '200') "http=$web"
$s3 = Invoke-LabCurl -o NUL -w '%{http_code}' https://s3-auth.orion.test/minio/health/live
Rec 'Storage S3 via HTTPS' ($s3 -eq '200') "http=$s3"
$hdr = Invoke-LabCurl -sI https://auth.orion.test/ | Out-String
Rec 'CSP e HSTS presentes na web' (($hdr -match 'Content-Security-Policy') -and ($hdr -match 'Strict-Transport-Security'))
$html = Invoke-LabCurl https://auth.orion.test/login | Out-String
Rec 'web usa endpoint do lab (sem placeholder)' (($html -notmatch 'orion-api-placeholder') )
Rec 'web em pt-BR (lang/identidade Orion)' ($html -match 'Orion') 
$openssl0 = (Get-Command openssl).Source
$srvCrt = Join-Path $script:LabDir 'pki\orion-lab-server.crt'
foreach ($h in $script:Hosts) {
  $v = & $openssl0 verify -CAfile $script:CaCert -verify_hostname $h $srvCrt 2>&1 | Out-String
  Rec "certificado valido para $h pela CA do lab (openssl verify)" ($v -match 'OK')
}
$v = & $openssl0 verify -CAfile $script:CaCert -verify_hostname 'example.com' $srvCrt 2>&1 | Out-String
Rec 'certificado NAO valido para dominio externo (example.com)' ($v -notmatch ': OK')

# Conexoes externas: sockets TCP estabelecidos em cada container devem ter destino privado
function Test-PrivateIp([string]$ip) { $ip -match '^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0)' }
$ext = @()
foreach ($c in $script:Containers) {
  foreach ($f in '/proc/net/tcp') {
    $t = docker exec $c cat $f 2>$null
    if ($LASTEXITCODE) { continue }
    $t | Select-Object -Skip 1 | ForEach-Object {
      $p = ($_ -split '\s+') | Where-Object { $_ }
      if ($p.Count -gt 3 -and $p[3] -eq '01') {
        $h = ($p[2] -split ':')[0]
        $ip = (0..3 | ForEach-Object { [Convert]::ToInt32($h.Substring(6 - 2 * $_, 2), 16) }) -join '.'
        if (-not (Test-PrivateIp $ip)) { $ext += "$c -> $ip" }
      }
    }
  }
}
Rec 'nenhum container com conexao TCP estabelecida para IP publico' ($ext.Count -eq 0) ($ext -join '; ')
$net = docker network inspect orion-lab-network | ConvertFrom-Json
Rec 'rede dedicada orion-lab-network existe' ($null -ne $net)
$pub = docker ps --filter name=orion-lab- --format '{{.Names}} {{.Ports}}' | Out-String
Rec 'portas publicadas somente em 127.0.0.1/bind do lab' (($pub -notmatch '0\.0\.0\.0:'))

if (-not $SkipE2E) {
  $nodeDir = Join-Path $script:LabDir 'tests-node'
  New-Item -ItemType Directory -Force $nodeDir | Out-Null
  if (-not (Test-Path (Join-Path $nodeDir 'node_modules\playwright-core'))) {
    Push-Location $nodeDir
    if (-not (Test-Path package.json)) { '{"name":"orion-lab-tests","private":true,"type":"module"}' | Set-Content package.json }
    npm install --no-audit --no-fund playwright-core libsodium-wrappers-sumo 2>&1 | Out-Null
    Pop-Location
  }
  Copy-Item (Join-Path $script:LocalDir 'tests\web-e2e-lab.mjs') $nodeDir -Force
  $openssl = (Get-Command openssl).Source
  $spki = (& $openssl x509 -in $script:CaCert -pubkey -noout | & $openssl pkey -pubin -outform der | & $openssl dgst -sha256 -binary | ForEach-Object { $_ }) 
  $der = & cmd /c "`"$openssl`" x509 -in `"$($script:CaCert)`" -pubkey -noout | `"$openssl`" pkey -pubin -outform der | `"$openssl`" dgst -sha256 -binary | `"$openssl`" base64"
  $env:ORION_LAB_CA_SPKI = $der.Trim()
  $env:NODE_EXTRA_CA_CERTS = $script:CaCert
  Push-Location $nodeDir
  node web-e2e-lab.mjs 2>&1 | Tee-Object -Variable e2e | Out-Host
  Rec 'E2E web (navegador real, conta ficticia, Museum local)' ($LASTEXITCODE -eq 0)
  Pop-Location
}
$nfail = @($script:res | Where-Object { -not $_.Ok }).Count
Write-Log ("TOTAL pass={0} fail={1}" -f ($script:res.Count - $nfail), $nfail)
if ($nfail) { exit 1 }
