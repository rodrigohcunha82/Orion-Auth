# Funcoes comuns da homologacao local do Orion Auth. Uso: . "$PSScriptRoot\_Common.ps1"
# Todas as operacoes atuam SOMENTE em recursos "orion-lab-*". Nenhum prune/down -v global.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$script:LocalDir   = Split-Path -Parent $PSScriptRoot
$script:RepoRoot   = Split-Path -Parent (Split-Path -Parent $script:LocalDir)
$script:LabDir     = if ($env:ORION_LAB_DIR) { $env:ORION_LAB_DIR } else { 'D:\LAB\Orion-Auth\lab' }
$script:EnvFile    = Join-Path $script:LabDir '.env'
$script:Compose    = Join-Path $script:LocalDir 'compose.yaml'
$script:Hosts      = 'auth.orion.test', 'api-auth.orion.test', 's3-auth.orion.test'
$script:Containers = 'orion-lab-postgres', 'orion-lab-storage', 'orion-lab-api', 'orion-lab-web', 'orion-lab-proxy'
$script:CaCert     = Join-Path $script:LabDir 'pki\orion-lab-ca.crt'

function Write-Log($m) { Write-Host ("{0} [orion-lab] {1}" -f (Get-Date -Format s), $m) }

function New-Secret([int]$Bytes, [string]$Kind = 'b64') {
  $b = New-Object byte[] $Bytes
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  switch ($Kind) {
    'hex' { -join ($b | ForEach-Object { $_.ToString('x2') }) }
    'url' { [Convert]::ToBase64String($b).Replace('+', '-').Replace('/', '_') }
    default { [Convert]::ToBase64String($b) }
  }
}

function Read-OrionEnv {
  $h = @{}
  Get-Content $script:EnvFile | Where-Object { $_ -match '^\s*[A-Za-z_]+=' } | ForEach-Object {
    $k, $v = $_ -split '=', 2; $h[$k.Trim()] = $v.Trim()
  }
  $h
}

# Cria lab\.env (segredos aleatorios) e lab\config\museum.yaml se ainda nao existirem. Nunca sobrescreve.
function Initialize-OrionLab {
  New-Item -ItemType Directory -Force -Path (Join-Path $script:LabDir 'config'), (Join-Path $script:LabDir 'backups') | Out-Null
  if (-not (Test-Path $script:CaCert)) { & (Join-Path $PSScriptRoot 'New-OrionLabPki.ps1') -LabDir $script:LabDir }
  if (-not (Test-Path $script:EnvFile)) {
    Write-Log 'gerando lab\.env com segredos unicos (fora do git)'
    $lines = (Get-Content (Join-Path $script:LocalDir '.env.example')) | ForEach-Object {
      switch -Regex ($_) {
        '^ORION_LAB_DIR='         { 'ORION_LAB_DIR=' + $script:LabDir.Replace('\', '/') }
        '^POSTGRES_PASSWORD='     { 'POSTGRES_PASSWORD=' + (New-Secret 24 hex) }
        '^STORAGE_USER='          { 'STORAGE_USER=orion-s3-' + (New-Secret 4 hex) }
        '^STORAGE_PASSWORD='      { 'STORAGE_PASSWORD=' + (New-Secret 24 hex) }
        '^MUSEUM_KEY_ENCRYPTION=' { 'MUSEUM_KEY_ENCRYPTION=' + (New-Secret 32) }
        '^MUSEUM_KEY_HASH='       { 'MUSEUM_KEY_HASH=' + (New-Secret 64) }
        '^MUSEUM_JWT_SECRET='     { 'MUSEUM_JWT_SECRET=' + (New-Secret 32 url) }
        default { $_ }
      }
    }
    [IO.File]::WriteAllText($script:EnvFile, (($lines -join "`n") + "`n"))
  }
  $e = Read-OrionEnv
  if ($e.Values -contains 'CHANGE_ME') { throw 'lab\.env contem placeholders CHANGE_ME' }
  $museum = Join-Path $script:LabDir 'config\museum.yaml'
  if (-not (Test-Path $museum)) {
    $y = @"
# GERADO por Start-OrionAuth.ps1 (homologacao local). Contem segredos. NAO commitar.
log-level: info
db:
    host: postgres
    port: 5432
    name: $($e.POSTGRES_DB)
    user: $($e.POSTGRES_USER)
    password: $($e.POSTGRES_PASSWORD)
    sslmode: disable
s3:
    are_local_buckets: true
    b2-eu-cen:
        key: $($e.STORAGE_USER)
        secret: $($e.STORAGE_PASSWORD)
        endpoint: storage:3200
        region: eu-central-2
        bucket: b2-eu-cen
key:
    encryption: $($e.MUSEUM_KEY_ENCRYPTION)
    hash: $($e.MUSEUM_KEY_HASH)
jwt:
    secret: $($e.MUSEUM_JWT_SECRET)
internal:
    disable-registration: false
"@
    [IO.File]::WriteAllText($museum, $y.Replace("`r`n", "`n"))
  }
}

function Invoke-Dc {
  $args2 = @('compose', '--project-directory', $script:LocalDir, '-f', $script:Compose, '--env-file', $script:EnvFile) + $args
  & docker @args2
  if ($LASTEXITCODE) { throw "docker compose falhou ($LASTEXITCODE): $($args -join ' ')" }
}

function Get-ContainerHealth([string]$Name) {
  $ErrorActionPreference = 'Continue'
  $s = docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' $Name 2>$null
  if ($LASTEXITCODE) { 'ausente' } else { $s }
}

function Wait-OrionHealthy([int]$TimeoutSec = 240) {
  $end = (Get-Date).AddSeconds($TimeoutSec)
  do {
    $bad = $script:Containers | Where-Object { (Get-ContainerHealth $_) -ne 'healthy' }
    if (-not $bad) { return $true }
    Start-Sleep 3
  } while ((Get-Date) -lt $end)
  Write-Log "nao saudaveis: $($bad -join ', ')"; $false
}

# curl.exe sempre COM validacao TLS contra a CA do laboratorio (nunca -k).
function Invoke-LabCurl {
  $e = if (Test-Path $script:EnvFile) { Read-OrionEnv } else { @{} }
  $port = if ($e.ORION_HTTPS_PORT) { $e.ORION_HTTPS_PORT } else { '443' }
  $res = @()
  foreach ($h in $script:Hosts) { $res += '--resolve'; $res += "${h}:${port}:127.0.0.1" }
  # --ssl-no-revoke: a CA privada nao publica CRL/OCSP (schannel); a cadeia e o hostname continuam validados.
  & curl.exe -sS --ssl-no-revoke --cacert $script:CaCert @res @args
}
