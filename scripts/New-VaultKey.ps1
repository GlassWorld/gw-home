#Requires -Version 5.1
# gw-home 금고를 처음 설정할 때만 사용한다. 기존 키를 교체하지 않는다.
[CmdletBinding()]
param(
    [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot),
    [switch]$SaveLocal
)

$ErrorActionPreference = 'Stop'
$path = Join-Path $ProjectRoot '.env.local'
if (-not [string]::IsNullOrEmpty($env:VAULT_ENCRYPTION_KEY)) {
    throw '현재 PowerShell에 VAULT_ENCRYPTION_KEY가 있습니다. 새 키를 만들지 않았습니다.'
}
if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    throw '프로젝트의 .env.local 파일을 찾지 못했습니다. -ProjectRoot 경로를 확인하세요.'
}

# 생성 전에 기존 설정을 확인한다. 저장할 때는 같은 파일을 계속 잠가 중복 추가를 방지한다.
$access = if ($SaveLocal) { [IO.FileAccess]::ReadWrite } else { [IO.FileAccess]::Read }
$file = [IO.File]::Open($path, [IO.FileMode]::Open, $access, [IO.FileShare]::None)
$bytes = [byte[]]::new(64)
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$encoded = $null
$lineBytes = $null
try {
    $reader = [IO.StreamReader]::new($file, [Text.Encoding]::UTF8, $true, 4096, $true)
    try {
        while ($null -ne ($line = $reader.ReadLine())) {
            if ($line -match '^\s*(?:export\s+)?(?:VAULT_ENCRYPTION_KEY|vault\.encryption-key)(?:\s|=|:|$)') {
                throw '.env.local에 금고 키 설정이 이미 있습니다. 기존 값을 확인하세요. 변경하지 않았습니다.'
            }
        }
        $encoding = $reader.CurrentEncoding
    } finally {
        $reader.Dispose()
    }

    # A256CBC-HS512에 필요한 난수 64바이트를 줄바꿈 없는 표준 Base64로 인코딩한다.
    $rng.GetBytes($bytes)
    $encoded = [Convert]::ToBase64String($bytes)
    if ($SaveLocal) {
        $prefix = if ($file.Length -gt 0) { [Environment]::NewLine } else { '' }
        $lineBytes = $encoding.GetBytes($prefix + 'VAULT_ENCRYPTION_KEY=' + $encoded + [Environment]::NewLine)
        $file.Position = $file.Length
        $file.Write($lineBytes, 0, $lineBytes.Length)
        $file.Flush($true)
    }
    $env:VAULT_ENCRYPTION_KEY = $encoded
} finally {
    $file.Dispose()
    $rng.Dispose()
    [Array]::Clear($bytes, 0, $bytes.Length)
    if ($null -ne $lineBytes) { [Array]::Clear($lineBytes, 0, $lineBytes.Length) }
    $encoded = $null
}

if ($SaveLocal) {
    Write-Host '키 생성 완료. 프로젝트 .env.local과 현재 PowerShell에 설정했습니다.'
} else {
    Write-Host '현재 PowerShell에만 키를 설정했습니다. 창을 닫기 전에 안전하게 보관하세요.'
}
Write-Host 'SQL 전환 전에 키를 별도 보관하고, 배포 환경에도 동일한 키를 설정하세요.'
