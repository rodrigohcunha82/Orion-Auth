<#
 Orion Auth - wrapper Windows: roda testes ou build no container Linux
 (Windows sem Developer Mode nao suporta os symlinks de plugins do Flutter).
 Uso:
   .\scripts\orion\build-android.ps1 -Mode test
   .\scripts\orion\build-android.ps1 -Mode build -Endpoint https://auth-api.exemplo.interno -Version 1.0.0
 Assinatura (opcional): -KeystorePath C:\caminho\fora\do\git\orion-release.jks -KeyAlias orion
   As senhas sao lidas das variaveis de ambiente ORION_STORE_PASSWORD / ORION_KEY_PASSWORD
   (nunca como parametro, para nao ir ao historico).
#>
param(
  [ValidateSet('test','build')] [string]$Mode = 'test',
  [string]$Endpoint = '',
  [string]$Version = '1.0.0',
  [string]$BuildNumber = '1',
  [string]$OutDir = 'D:\LAB\Orion-Auth\dist',
  [string]$KeystorePath = '',
  [string]$KeyAlias = 'orion'
)
$ErrorActionPreference = 'Stop'
$repo = (git rev-parse --show-toplevel).Trim()
Set-Location $repo
$commit = (git rev-parse HEAD).Trim()
$dirty = (git status --porcelain)
if ($Mode -eq 'build' -and $dirty) { throw 'Arvore git suja: commite antes de gerar o APK (commit embutido deve ser reprodutivel).' }
New-Item -ItemType Directory -Force $OutDir | Out-Null
$work = Join-Path $env:TEMP "orion-build-$commit"
New-Item -ItemType Directory -Force $work | Out-Null
git -c core.autocrlf=false -c core.eol=lf archive --format=tar -o "$work\source.tar" HEAD
if ($Mode -eq 'test' -and $dirty) {
  # inclui alteracoes locais nao commitadas apenas em modo teste
  git ls-files -co --exclude-standard | Set-Content -Encoding ascii "$work\files.txt"
  tar -cf "$work\source.tar" -T "$work\files.txt"
}
$img = 'orion-android-builder:1'
docker image inspect $img *> $null
if ($LASTEXITCODE -ne 0) { docker build -f scripts/orion/Dockerfile.android -t $img scripts/orion }
$args = @('run','--rm','-v',"${work}:/input:ro",'-v',"${OutDir}:/output",
  '-v',"$repo\scripts\orion\container-build.sh:/usr/local/bin/container-build.sh:ro",
  '-e',"MODE=$Mode",'-e',"ORION_ENDPOINT=$Endpoint",'-e',"ORION_VERSION=$Version",
  '-e',"ORION_BUILD_NUMBER=$BuildNumber",'-e',"ORION_COMMIT=$commit")
if ($KeystorePath) {
  $args += @('-v',"${KeystorePath}:/secrets/orion.jks:ro",'-e','SIGNING_KEY_PATH=/secrets/orion.jks',
    '-e',"SIGNING_KEY_ALIAS=$KeyAlias",'-e','SIGNING_STORE_PASSWORD','-e','SIGNING_KEY_PASSWORD')
  $pw = Join-Path (Split-Path $KeystorePath) 'orion-passwords.dpapi.xml'
  if (-not $env:ORION_STORE_PASSWORD -and (Test-Path $pw)) {
    $c = Import-Clixml $pw
    $b = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR(($c.StorePassword | ConvertTo-SecureString)))
    $env:ORION_STORE_PASSWORD = $b; $env:ORION_KEY_PASSWORD = $b
  }
  $env:SIGNING_STORE_PASSWORD = $env:ORION_STORE_PASSWORD
  $env:SIGNING_KEY_PASSWORD = $env:ORION_KEY_PASSWORD
}
$args += @($img,'bash','-c',"sed 's/\r$//' /usr/local/bin/container-build.sh | bash")
docker @args
if ($LASTEXITCODE -ne 0) { throw "Falha no container ($LASTEXITCODE)" }
