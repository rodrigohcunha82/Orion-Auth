<#
.SYNOPSIS Backup consistente da stack de homologacao: pg_dump + copia do volume MinIO + config. Sem parar a stack.
.OUTPUTS lab\backups\orion-lab-<timestamp>\ (db.dump, minio.tar.gz, museum.yaml.copy, SHA256SUMS, counts.txt)
.NOTES Contem dados criptografados E segredos do laboratorio; mantenha em local privado.
#>
[CmdletBinding()]
param([string]$OutDir)
. "$PSScriptRoot\_Common.ps1"
$e = Read-OrionEnv
if ((Get-ContainerHealth 'orion-lab-postgres') -ne 'healthy') { throw 'postgres nao esta saudavel' }
if (-not $OutDir) { $OutDir = Join-Path $script:LabDir ("backups\orion-lab-" + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

docker exec orion-lab-postgres sh -c "pg_dump -U $($e.POSTGRES_USER) -Fc -f /tmp/db.dump $($e.POSTGRES_DB)"
if ($LASTEXITCODE) { throw 'pg_dump falhou' }
docker cp orion-lab-postgres:/tmp/db.dump (Join-Path $OutDir 'db.dump') | Out-Null
docker exec orion-lab-postgres rm -f /tmp/db.dump

# Contagens para comparacao de integridade no restore
$q = "select 'users',count(*) from users union all select 'key_attributes',count(*) from key_attributes union all select 'authenticator_key',count(*) from authenticator_key union all select 'authenticator_entity',count(*) from authenticator_entity;"
docker exec orion-lab-postgres psql -U $e.POSTGRES_USER -d $e.POSTGRES_DB -At -c $q | Set-Content (Join-Path $OutDir 'counts.txt') -Encoding ascii

$outFwd = $OutDir.Replace('\', '/')
docker run --rm --network none -v orion-lab-minio:/data:ro -v "${outFwd}:/out" $e.PROXY_IMAGE tar czf /out/minio.tar.gz -C /data .
if ($LASTEXITCODE) { throw 'backup do volume minio falhou' }
Copy-Item (Join-Path $script:LabDir 'config\museum.yaml') (Join-Path $OutDir 'museum.yaml.copy')

Get-ChildItem $OutDir -File | Where-Object Name -ne 'SHA256SUMS' | ForEach-Object {
  "{0}  {1}" -f (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower(), $_.Name
} | Set-Content (Join-Path $OutDir 'SHA256SUMS') -Encoding ascii
Write-Log "backup concluido: $OutDir"
Write-Output $OutDir
