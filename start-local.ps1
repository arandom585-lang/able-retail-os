$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (Test-Path -LiteralPath '.\pgdata\PG_VERSION') {
    & .\package\native\bin\pg_ctl.exe -D pgdata status | Out-Null
    if ($LASTEXITCODE -ne 0) {
        & .\package\native\bin\pg_ctl.exe -D pgdata -l pg.log -o "-p 55438" start
        if ($LASTEXITCODE -ne 0) { throw 'Unable to start local PostgreSQL' }
    }
}
npm.cmd start