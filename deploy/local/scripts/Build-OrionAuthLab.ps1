<#
.SYNOPSIS Wrapper do build do APK LAB do Android (br.com.orion.auth.lab, "Orion Auth LAB").
.DESCRIPTION
  O build e de responsabilidade da branch rodrigohcunha82-orion-android. Este script apenas:
   1) garante que a CA publica do laboratorio existe (a variante LAB confia SOMENTE nela);
   2) invoca o build da variante lab no checkout Android informado;
   3) copia o APK para lab\apk\.
  Contrato assumido (ajustar quando o Android publicar o comando definitivo):
   - <AndroidRepoDir>\android\scripts\build-lab.ps1 -CaCert <orion-lab-ca.crt>   (preferido), ou
   - <AndroidRepoDir>\android\gradlew(.bat) assembleLab com ORION_LAB_CA apontando para a CA.
  A CA privada de homologacao NUNCA deve entrar na variante de producao.
#>
[CmdletBinding()]
param([Parameter(Mandatory)][string]$AndroidRepoDir)
. "$PSScriptRoot\_Common.ps1"
if (-not (Test-Path $script:CaCert)) { & "$PSScriptRoot\New-OrionLabPki.ps1" -LabDir $script:LabDir }
$and = Join-Path $AndroidRepoDir 'android'
if (-not (Test-Path $and)) { throw "diretorio android nao encontrado em $AndroidRepoDir" }
$custom = Join-Path $and 'scripts\build-lab.ps1'
Push-Location $and
try {
  if (Test-Path $custom) { & $custom -CaCert $script:CaCert }
  else {
    $env:ORION_LAB_CA = $script:CaCert
    $gw = if (Test-Path .\gradlew.bat) { '.\gradlew.bat' } else { throw 'gradlew.bat ausente' }
    & $gw assembleLab
    if ($LASTEXITCODE) { throw 'gradle assembleLab falhou' }
  }
} finally { Pop-Location }
$out = Join-Path $script:LabDir 'apk'
New-Item -ItemType Directory -Force $out | Out-Null
$apk = Get-ChildItem $and -Recurse -Filter '*lab*.apk' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $apk) { throw 'APK LAB nao encontrado apos o build' }
Copy-Item $apk.FullName $out -Force
Write-Log "APK LAB: $(Join-Path $out $apk.Name)"
