param([Parameter(Mandatory = $true)][string]$File)
$ErrorActionPreference = 'Stop'
if (-not $env:WINDOWS_CERT_PASSWORD) { throw 'Missing Windows certificate password' }
if (-not (Test-Path -LiteralPath $File -PathType Leaf)) { throw 'Signing target does not exist' }
$tool = Get-Command signtool.exe -ErrorAction SilentlyContinue
if ($tool) {
  $signTool = $tool.Source
} else {
  $signTool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\signtool.exe" |
    Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $signTool) { throw 'Windows SDK signtool.exe was not found' }
$cert = Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString() + '.pfx')
try {
  python scripts/signing/decode_secret.py WINDOWS_CERT_PFX_BASE64 $cert
  if ($LASTEXITCODE -ne 0) { throw 'Could not decode Windows signing certificate' }
  & $signTool sign /f $cert /p $env:WINDOWS_CERT_PASSWORD /fd SHA256 /tr https://timestamp.digicert.com /td SHA256 $File
  if ($LASTEXITCODE -ne 0) { throw 'Windows signing failed' }
  & $signTool verify /pa /all $File
  if ($LASTEXITCODE -ne 0) { throw 'Windows signature verification failed' }
} finally {
  if (Test-Path -LiteralPath $cert) { Remove-Item -LiteralPath $cert -Force }
}
