<#
.SYNOPSIS Restaura um backup. Padrao: ambiente ISOLADO e descartavel (nao toca a stack em uso) + comparacao de integridade.
.PARAMETER InPlace  Restaura SOBRE a stack ativa (destrutivo para os dados atuais; exige -Confirmar).
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$BackupDir,
  [switch]$InPlace,
  [switch]$Confirmar
)
. "$PSScriptRoot\_Common.ps1"
$e = Read-OrionEnv
$BackupDir = (Resolve-Path $BackupDir).Path
foreach ($f in 'db.dump', 'minio.tar.gz', 'SHA256SUMS', 'counts.txt') { if (-not (Test-Path (Join-Path $BackupDir $f))) { throw "arquivo ausente: $f" } }

Write-Log 'verificando SHA256SUMS'
foreach ($l in Get-Content (Join-Path $BackupDir 'SHA256SUMS')) {
  $h, $n = $l -split '\s+', 2
  if ((Get-FileHash (Join-Path $BackupDir $n) -Algorithm SHA256).Hash.ToLower() -ne $h) { throw "checksum invalido: $n" }
}
$fwd = $BackupDir.Replace('\', '/')
$expected = Get-Content (Join-Path $BackupDir 'counts.txt')
$q = "select 'users',count(*) from users union all select 'key_attributes',count(*) from key_attributes union all select 'authenticator_key',count(*) from authenticator_key union all select 'authenticator_entity',count(*) from authenticator_entity;"

if ($InPlace) {
  if (-not $Confirmar) { throw 'Restore in-place substitui os dados atuais; repita com -Confirmar.' }
  Write-Log 'parando api/proxy/web e restaurando sobre a stack'
  docker stop orion-lab-proxy orion-lab-web orion-lab-api | Out-Null
  docker cp (Join-Path $BackupDir 'db.dump') orion-lab-postgres:/tmp/db.dump
  docker exec orion-lab-postgres pg_restore -U $e.POSTGRES_USER -d $e.POSTGRES_DB --clean --if-exists --no-owner /tmp/db.dump
  docker exec orion-lab-postgres rm -f /tmp/db.dump
  docker stop orion-lab-storage | Out-Null
  docker run --rm --network none -v orion-lab-minio:/data -v "${fwd}:/in:ro" $e.PROXY_IMAGE sh -c 'find /data -mindepth 1 -delete; tar xzf /in/minio.tar.gz -C /data'
  & "$PSScriptRoot\Start-OrionAuth.ps1"
  return
}

# --- Restore isolado: rede/volumes/containers temporarios "orion-lab-restore-*", sem portas publicadas ---
$tag = 'orion-lab-restore-' + (Get-Date -Format 'HHmmss')
$net = "$tag-net"; $pgc = "$tag-pg"; $vol = "$tag-pgdata"; $mvol = "$tag-minio"
$ok = $false
try {
  docker network create --internal $net | Out-Null
  docker volume create $vol | Out-Null
  docker volume create $mvol | Out-Null
  docker run -d --name $pgc --network $net -v "${vol}:/var/lib/postgresql/data" -e POSTGRES_USER=$($e.POSTGRES_USER) -e POSTGRES_PASSWORD=restore-temp -e POSTGRES_DB=$($e.POSTGRES_DB) $e.POSTGRES_IMAGE | Out-Null
  for ($i = 0; $i -lt 60; $i++) { docker exec $pgc pg_isready -q -U $e.POSTGRES_USER -d $e.POSTGRES_DB 2>$null; if (-not $LASTEXITCODE) { break }; Start-Sleep 2 }
  Start-Sleep 3
  docker cp (Join-Path $BackupDir 'db.dump') "${pgc}:/tmp/db.dump"
  docker exec $pgc pg_restore -U $e.POSTGRES_USER -d $e.POSTGRES_DB --no-owner /tmp/db.dump
  if ($LASTEXITCODE) { throw 'pg_restore falhou' }
  $got = docker exec $pgc psql -U $e.POSTGRES_USER -d $e.POSTGRES_DB -At -c $q
  docker run --rm --network none -v "${mvol}:/data" -v "${fwd}:/in:ro" $e.PROXY_IMAGE tar xzf /in/minio.tar.gz -C /data
  if ($LASTEXITCODE) { throw 'extracao minio falhou' }
  $n1 = (docker run --rm --network none -v "${mvol}:/data:ro" $e.PROXY_IMAGE sh -c 'find /data -type f | wc -l').Trim()
  Write-Log "contagens esperadas : $($expected -join ' ')"
  Write-Log "contagens restauradas: $($got -join ' ')"
  Write-Log "arquivos de objeto restaurados no volume isolado: $n1"
  if (($expected -join ',') -ne ($got -join ',')) { throw 'INTEGRIDADE: contagens divergentes' }
  $ok = $true
  Write-Log 'RESTORE ISOLADO OK (integridade confere)'
} finally {
  docker rm -f $pgc 2>$null | Out-Null
  docker volume rm $vol $mvol 2>$null | Out-Null
  docker network rm $net 2>$null | Out-Null
}
if (-not $ok) { exit 1 }
