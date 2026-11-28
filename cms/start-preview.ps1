param(
    [ValidateRange(1024,65535)]
    [int]$Port = 5180,
    [string]$DataDirectory = (Join-Path $PSScriptRoot '.preview-data')
)

$ErrorActionPreference = 'Stop'
$data = [IO.Directory]::CreateDirectory($DataDirectory).FullName
$downloads = [IO.Directory]::CreateDirectory((Join-Path $data 'download')).FullName
$site = Join-Path $data 'wordpress'
$phpFolder = Join-Path $data 'php'

function Get-Archive([string]$Name, [string]$Url, [string]$ExpectedHash) {
    $file = Join-Path $downloads $Name
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        $part = $file + '.part'
        curl.exe --silent --show-error --fail --location --max-time 120 --output $part $Url
        if ($LASTEXITCODE -ne 0) { throw "Could not download $Name." }
        if ($ExpectedHash -and (Get-FileHash -LiteralPath $part).Hash -ne $ExpectedHash) { throw "Invalid checksum for $Name." }
        Move-Item -LiteralPath $part -Destination $file -Force
    }
    if ($ExpectedHash -and (Get-FileHash -LiteralPath $file).Hash -ne $ExpectedHash) { throw "Invalid checksum for $Name." }
    return $file
}

$php = Join-Path $phpFolder 'php.exe'
if (-not (Test-Path -LiteralPath $php -PathType Leaf)) {
    $archive = Get-Archive 'php.zip' 'https://downloads.php.net/~windows/releases/archives/php-8.6.0-nts-Win32-vs18-x64.zip' 'd4783fffe1f4ab072600daff1622a7a2df936957a787a338c59e3dbd4d846d98'
    Expand-Archive -LiteralPath $archive -DestinationPath $phpFolder -Force
}
if (-not (Test-Path -LiteralPath (Join-Path $site 'wp-load.php') -PathType Leaf)) {
    $archive = Get-Archive 'wordpress.zip' 'https://wordpress.org/wordpress-7.1.5.zip' ''
    tar.exe -xf $archive -C $data
    if ($LASTEXITCODE -ne 0) { throw 'Could not extract WordPress.' }
}
$content = Join-Path $site 'wp-content'
$plugins = Join-Path $content 'plugins'
$sqlite = Join-Path $plugins 'sqlite-database-integration'
if (-not (Test-Path -LiteralPath (Join-Path $sqlite 'db.copy') -PathType Leaf)) {
    $archive = Get-Archive 'sqlite.zip' 'https://downloads.wordpress.org/plugin/sqlite-database-integration.3.1.3.zip' ''
    Expand-Archive -LiteralPath $archive -DestinationPath $plugins -Force
}
Copy-Item -LiteralPath (Join-Path $sqlite 'db.copy') -Destination (Join-Path $content 'db.php') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'preview-config.php') -Destination (Join-Path $data 'wp-config.php') -Force
$muPath = [IO.Directory]::CreateDirectory((Join-Path $content 'mu-plugins')).FullName
Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'wordpress/mu-plugins') -File | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $muPath -Force
}
$oldRoot = $env:TERUS_WP_PREVIEW_ROOT
$oldDb = $env:TERUS_WP_PREVIEW_DB
$oldUrl = $env:TERUS_WP_PREVIEW_URL
$env:TERUS_WP_PREVIEW_ROOT = $site
$env:TERUS_WP_PREVIEW_DB = Join-Path $data 'terus.sqlite'
$env:TERUS_WP_PREVIEW_URL = "http://127.0.0.1:$Port"
$settings = @('-n','-d',("extension_dir=" + (Join-Path $phpFolder 'ext')), '-d','extension=pdo_sqlite',
    '-d','extension=mbstring', '-d','extension=openssl', '-d','extension=fileinfo', '-d','extension=gd',
    '-d','opcache.enable=0', '-d','opcache.enable_cli=0',
    '-d','memory_limit=256M', '-d','upload_max_filesize=16M', '-d','post_max_size=18M')
try {
    & $php @settings (Join-Path $PSScriptRoot 'preview-bootstrap.php')
    if ($LASTEXITCODE -ne 0) { throw "WordPress initialization exited with $LASTEXITCODE." }
    & $php @settings -S "127.0.0.1:$Port" -t $site (Join-Path $PSScriptRoot 'preview-router.php')
    if ($LASTEXITCODE -ne 0) { throw "WordPress preview exited with $LASTEXITCODE." }
} finally {
    $env:TERUS_WP_PREVIEW_ROOT = $oldRoot
    $env:TERUS_WP_PREVIEW_DB = $oldDb
    $env:TERUS_WP_PREVIEW_URL = $oldUrl
}
