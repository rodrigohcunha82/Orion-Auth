<#
 Orion Auth - gera um NOVO keystore de release FORA do git.
 - Senhas aleatorias geradas localmente, guardadas cifradas com DPAPI (somente este usuario Windows
   neste computador consegue ler): <dir>\orion-passwords.dpapi.xml
 - Nunca imprime senhas. Nunca usa keystore de debug.
 - Backup cifrado: use -BackupPassphrase interativo (Read-Host) e guarde a copia em midia offline.
 Uso: .\scripts\orion\new-keystore.ps1 [-Dir $env:USERPROFILE\.orion-signing]
#>
param([string]$Dir = (Join-Path $env:USERPROFILE '.orion-signing'), [string]$Alias = 'orion',
      [string]$Prefix = 'orion-release', [string]$Cn = 'Orion Auth', [string]$PwName = 'orion-passwords')
$ErrorActionPreference = 'Stop'
$jks = Join-Path $Dir "$Prefix.jks"
if (Test-Path $jks) { throw "Keystore ja existe em $jks (nao sobrescrevo)." }
New-Item -ItemType Directory -Force $Dir | Out-Null
# ACL restrita ao usuario atual
icacls $Dir /inheritance:r /grant:r "$($env:USERNAME):(OI)(CI)F" | Out-Null

function New-RandomPassword([int]$n = 32) {
  $chars = (48..57) + (65..90) + (97..122)
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $b = New-Object byte[] $n
  $rng.GetBytes($b)
  -join ($b | ForEach-Object { [char]$chars[$_ % $chars.Count] })
}
$store = New-RandomPassword
$key = $store   # PKCS12: senha da chave = senha do store
$env:ORION_TMP_STORE = $store
try {
  keytool -genkeypair -v -storetype PKCS12 -keystore $jks -alias $Alias -keyalg RSA -keysize 4096 `
    -validity 10000 -dname "CN=$Cn, O=Orion, C=BR" `
    -storepass:env ORION_TMP_STORE -keypass:env ORION_TMP_STORE | Out-Null
} finally { Remove-Item Env:ORION_TMP_STORE }

[pscustomobject]@{
  Alias = $Alias
  StorePassword = (ConvertTo-SecureString $store -AsPlainText -Force | ConvertFrom-SecureString)
  KeyPassword   = (ConvertTo-SecureString $key -AsPlainText -Force | ConvertFrom-SecureString)
} | Export-Clixml (Join-Path $Dir "$PwName.dpapi.xml")
icacls $jks /inheritance:r /grant:r "$($env:USERNAME):F" | Out-Null
Write-Host "Keystore criado: $jks"
Write-Host "Senhas (DPAPI): $(Join-Path $Dir "$PwName.dpapi.xml")"
Write-Host 'PENDENTE (dono): faca backup cifrado offline do .jks + senhas (ver docs/ANDROID-BUILD.md).'
