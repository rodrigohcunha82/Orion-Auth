<#
 Orion Auth LAB - gera Orion-Auth-v<versao>-lab.apk (flavor orionlab, br.com.orion.auth.lab).
 - Assina com keystore SEPARADO de laboratorio (nunca o de producao).
 - Confia na CA publica do lab como ancora adicional (network-security-config), so neste flavor.
 - Nao sobrescreve o APK de producao: relatorios vao para <OutDir>\lab\.
 - Verifica que o APK de producao existente nao contem CA do lab nem endpoint .test.
 Uso: pwsh .\scripts\orion\Build-OrionAuthLab.ps1 [-Version 1.0.0] [-Endpoint https://api-auth.orion.test]
#>
param(
  [string]$Version = '1.0.0',
  [string]$BuildNumber = '1',
  [string]$Endpoint = 'https://api-auth.orion.test',
  [string]$CaPath = 'D:\LAB\Orion-Auth\lab\pki\orion-lab-ca.crt',
  [string]$OutDir = 'D:\LAB\Orion-Auth\dist',
  [string]$KeystorePath = (Join-Path $env:USERPROFILE '.orion-lab-signing\orion-lab.jks'),
  [string]$KeyAlias = 'orionlab'
)
$ErrorActionPreference = 'Stop'
if ($Endpoint -notmatch '^https://([a-z0-9.-]+\.test|localhost)(:\d+)?/?$') { throw 'Endpoint de LAB deve ser https://*.test ou https://localhost' }
if (-not (Test-Path $CaPath)) { throw "CA publica do lab nao encontrada: $CaPath" }
$caText = Get-Content $CaPath -Raw
if ($caText -match 'PRIVATE KEY') { throw 'O arquivo da CA contem chave privada; use somente o certificado publico.' }
if (-not (Test-Path $KeystorePath)) { throw "Keystore de lab ausente: $KeystorePath (use new-keystore.ps1 -Prefix orion-lab ...)" }
if ((Resolve-Path $KeystorePath).Path -match 'orion-release') { throw 'Proibido assinar build de lab com a chave de producao.' }

$repo = (git rev-parse --show-toplevel).Trim(); Set-Location $repo
$commit = (git rev-parse HEAD).Trim()
$dirty = git status --porcelain
if ($dirty) { Write-Warning 'Arvore suja: o APK de lab inclui alteracoes nao commitadas (commit embutido = HEAD).' }
$work = Join-Path $env:TEMP "orion-lab-$commit"
Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$work\ca" | Out-Null
Copy-Item $CaPath "$work\ca\orion-lab-ca.crt"   # apenas o certificado publico
if ($dirty) {
  git ls-files -co --exclude-standard | Set-Content -Encoding ascii "$work\files.txt"
  tar -cf "$work\source.tar" -T "$work\files.txt"
} else {
  git -c core.autocrlf=false -c core.eol=lf archive --format=tar -o "$work\source.tar" HEAD
}
New-Item -ItemType Directory -Force "$OutDir\lab" | Out-Null
$img = 'orion-android-builder:1'
docker image inspect $img *> $null
if ($LASTEXITCODE -ne 0) { docker build -f scripts/orion/Dockerfile.android -t $img scripts/orion }

# Senhas do keystore de lab (DPAPI, ao lado do keystore) -> variaveis de ambiente do processo
$pwFile = Join-Path (Split-Path $KeystorePath) 'orion-lab-passwords.dpapi.xml'
$c = Import-Clixml $pwFile
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR(($c.StorePassword | ConvertTo-SecureString))
$env:SIGNING_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
$env:SIGNING_KEY_PASSWORD = $env:SIGNING_STORE_PASSWORD
try {
  $a = @('run','--rm','-v',"${work}:/input:ro",'-v',"${OutDir}:/output",
    '-v',"$repo\scripts\orion\container-build.sh:/usr/local/bin/container-build.sh:ro",
    '-v',"${KeystorePath}:/secrets/orion-lab.jks:ro",
    '-e','MODE=lab','-e',"ORION_ENDPOINT=$Endpoint",'-e',"ORION_VERSION=$Version",
    '-e',"ORION_BUILD_NUMBER=$BuildNumber",'-e',"ORION_COMMIT=$commit",
    '-e','SIGNING_KEY_PATH=/secrets/orion-lab.jks','-e',"SIGNING_KEY_ALIAS=$KeyAlias",
    '-e','SIGNING_STORE_PASSWORD','-e','SIGNING_KEY_PASSWORD',
    $img,'bash','-c',"sed 's/\r$//' /usr/local/bin/container-build.sh | bash")
  docker @a
  if ($LASTEXITCODE -ne 0) { throw "Falha no container ($LASTEXITCODE)" }
} finally {
  Remove-Item Env:SIGNING_STORE_PASSWORD, Env:SIGNING_KEY_PASSWORD -ErrorAction SilentlyContinue
}

$apk = Join-Path $OutDir "Orion-Auth-v$Version-lab.apk"
Move-Item -Force "$OutDir\lab\Orion-Auth-v$Version-lab.apk" $apk
$sha = (Get-FileHash $apk -Algorithm SHA256).Hash.ToLower()
"$sha  Orion-Auth-v$Version-lab.apk" | Set-Content -Encoding ascii "$apk.sha256"
Remove-Item "$OutDir\lab\Orion-Auth-v$Version-lab.apk.sha256" -ErrorAction SilentlyContinue

# Garantias: lab contem a CA; producao nao.
$prod = Join-Path $OutDir "Orion-Auth-v$Version-release.apk"
if (Test-Path $prod) {
  python scripts\orion\verify_release_clean.py $prod --ca $CaPath
  if ($LASTEXITCODE -ne 0) { throw 'APK de producao contem material de laboratorio!' }
}
Write-Host "LAB APK: $apk"
Write-Host "SHA256 : $sha"
