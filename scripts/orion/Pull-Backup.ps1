# Copia o backup cifrado mais recente do servidor para este computador (copia FORA do servidor).
# O servidor nao recebe nenhuma credencial deste computador. A passphrase nao e necessaria aqui.
# Uso: .\scripts\orion\Pull-Backup.ps1 -Server usuario@servidor -Destination E:\Backups\orion
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9._-]+(@[A-Za-z0-9._-]+)?$')][string]$Server,
    [Parameter(Mandatory)][string]$Destination,
    [ValidatePattern('^/[A-Za-z0-9._/-]+$')][string]$RemoteDir = '/opt/Orion-Auth/backups',
    [ValidateRange(1, 365)][int]$Keep = 8
)
$ErrorActionPreference = 'Stop'

function Invoke-Remote([string]$Command) {
    $out = & ssh -o BatchMode=yes $Server $Command
    if ($LASTEXITCODE -ne 0) { throw "ssh falhou: $Command" }
    $out
}

$remote = "$(Invoke-Remote "ls -1t $RemoteDir/orion-backup-*.tar.enc | head -1")".Trim()
if ($remote -notmatch '/(orion-backup-[0-9]{8}T[0-9]{6}Z\.tar\.enc)$') { throw 'Nenhum backup encontrado no servidor.' }
$name = $Matches[1]
New-Item -ItemType Directory -Force $Destination | Out-Null
$file = Join-Path $Destination $name

foreach ($suffix in '', '.hmac') {
    $expected = "$(Invoke-Remote "sha256sum $remote$suffix")".Split(' ')[0]
    & scp -q -o BatchMode=yes "${Server}:$remote$suffix" "$file$suffix.partial"
    if ($LASTEXITCODE -ne 0) { throw 'scp falhou.' }
    $got = (Get-FileHash -Algorithm SHA256 -LiteralPath "$file$suffix.partial").Hash
    if ($got -ne $expected) { throw "Copia corrompida: $name$suffix" }
    Move-Item -Force -LiteralPath "$file$suffix.partial" -Destination "$file$suffix"
}

# Mantem as $Keep copias mais recentes (o nome traz a data em UTC).
Get-ChildItem -LiteralPath $Destination -Filter 'orion-backup-*.tar.enc' |
    Sort-Object Name -Descending | Select-Object -Skip $Keep |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName, "$($_.FullName).hmac" -ErrorAction SilentlyContinue }

"OK: $file"
