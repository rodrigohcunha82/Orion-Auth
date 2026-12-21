<#
.SYNOPSIS
  Gera a PKI EXCLUSIVA de homologacao local do Orion Auth (CA raiz + certificado de servidor).
.DESCRIPTION
  Usa openssl (Git for Windows). Chaves privadas ficam somente em <LabDir>\pki (fora do git).
  Somente o certificado publico da CA (orion-lab-ca.crt) deve ser distribuido.
  Idempotente: nao regenera sem -Force.
#>
[CmdletBinding()]
param(
  [string]$LabDir = 'D:\LAB\Orion-Auth\lab',
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
$pki = Join-Path $LabDir 'pki'
New-Item -ItemType Directory -Force -Path $pki | Out-Null
$openssl = (Get-Command openssl -ErrorAction SilentlyContinue).Source
if (-not $openssl) { $openssl = 'C:\Program Files\Git\mingw64\bin\openssl.exe' }
if (-not (Test-Path $openssl)) { throw 'openssl nao encontrado.' }

$caKey = Join-Path $pki 'orion-lab-ca.key'
$caCrt = Join-Path $pki 'orion-lab-ca.crt'
$srvKey = Join-Path $pki 'orion-lab-server.key'
$srvCrt = Join-Path $pki 'orion-lab-server.crt'
if ((Test-Path $caCrt) -and (Test-Path $srvCrt) -and -not $Force) {
  Write-Host "PKI ja existe em $pki (use -Force para regenerar)."; return
}

$names = 'auth.orion.test', 'api-auth.orion.test', 's3-auth.orion.test'
$san = ($names | ForEach-Object { "DNS:$_" }) -join ','

& $openssl ecparam -genkey -name prime256v1 -noout -out $caKey
& $openssl req -x509 -new -key $caKey -sha256 -days 1825 -out $caCrt `
  -subj '/O=Orion Auth LAB/CN=Orion Auth LAB Root CA (homologacao)' `
  -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' `
  -addext 'keyUsage=critical,keyCertSign,cRLSign' `
  -addext 'nameConstraints=critical,permitted;DNS:orion.test'
if ($LASTEXITCODE) { throw 'falha ao gerar CA' }

$csr = Join-Path $pki 'server.csr'
$ext = Join-Path $pki 'server.ext'
& $openssl ecparam -genkey -name prime256v1 -noout -out $srvKey
& $openssl req -new -key $srvKey -out $csr -subj '/O=Orion Auth LAB/CN=auth.orion.test'
Set-Content -Path $ext -Encoding ascii -Value @(
  'basicConstraints=CA:FALSE',
  'keyUsage=critical,digitalSignature',
  'extendedKeyUsage=serverAuth',
  "subjectAltName=$san")
& $openssl x509 -req -in $csr -CA $caCrt -CAkey $caKey -CAcreateserial -out $srvCrt -days 397 -sha256 -extfile $ext
if ($LASTEXITCODE) { throw 'falha ao gerar certificado de servidor' }
Remove-Item $csr, $ext -Force

# Cadeia completa (servidor + CA) para que clientes recebam a cadeia.
Get-Content $srvCrt, $caCrt | Set-Content (Join-Path $pki 'orion-lab-fullchain.crt') -Encoding ascii
& $openssl x509 -in $caCrt -noout -subject -fingerprint -sha256
& $openssl x509 -in $srvCrt -noout -subject -ext subjectAltName -enddate
Write-Host "CA publica: $caCrt  (NAO distribua nenhum arquivo .key)"
