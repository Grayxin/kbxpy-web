param(
    [int]$Port = 8765,
    [string]$Root = "web-game"
)

$ErrorActionPreference = "Stop"
$rootFull = (Resolve-Path $Root).Path

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".mp3"  = "audio/mpeg"
    ".wav"  = "audio/wav"
    ".ogg"  = "audio/ogg"
}

function Send-TcpResponse($stream, [int]$statusCode, [string]$statusText, [string]$contentType, [byte[]]$body) {
    $hdr = "HTTP/1.1 $statusCode $statusText`r`n" +
           "Content-Type: $contentType`r`n" +
           "Content-Length: $($body.Length)`r`n" +
           "Cache-Control: no-cache`r`n" +
           "Connection: close`r`n`r`n"
    $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($hdr)
    $stream.Write($hdrBytes, 0, $hdrBytes.Length)
    if ($body.Length -gt 0) {
        $stream.Write($body, 0, $body.Length)
    }
    $stream.Flush()
}

$endpoint = [System.Net.IPAddress]::Loopback
$tcp = New-Object System.Net.Sockets.TcpListener($endpoint, $Port)
$tcp.Start()

Write-Host "Server running at http://127.0.0.1:$Port/ (Root: $rootFull)"
Write-Host "Keep this window open while playing. Press Ctrl+C to stop."

try {
    while ($true) {
        $client = $tcp.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 5000
            $stream = $client.GetStream()
            $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
            $reqLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($reqLine)) { continue }
            # Consume remaining headers
            while ($true) {
                $line = $reader.ReadLine()
                if ($null -eq $line -or $line -eq "") { break }
            }

            $parts = $reqLine.Split(" ")
            $rawTarget = if ($parts.Length -ge 2) { $parts[1] } else { "/" }
            $qIdx = $rawTarget.IndexOf("?")
            if ($qIdx -ge 0) { $rawTarget = $rawTarget.Substring(0, $qIdx) }
            $rawPath = [System.Uri]::UnescapeDataString($rawTarget)
            if ($rawPath -eq "/" -or [string]::IsNullOrEmpty($rawPath)) {
                $rawPath = "/index.html"
            }

            $relPath = $rawPath.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
            $filePath = [System.IO.Path]::GetFullPath((Join-Path $rootFull $relPath))

            if (-not $filePath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-TcpResponse $stream 403 "Forbidden" "text/plain" ([System.Text.Encoding]::UTF8.GetBytes("403 Forbidden"))
                continue
            }

            if (Test-Path -LiteralPath $filePath -PathType Leaf) {
                $ext = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
                $ct = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-TcpResponse $stream 200 "OK" $ct $bytes
            } else {
                Send-TcpResponse $stream 404 "Not Found" "text/plain" ([System.Text.Encoding]::UTF8.GetBytes("404 Not Found"))
            }
        } catch {
            # Ignore client disconnect or timeout
        } finally {
            $client.Close()
        }
    }
} finally {
    $tcp.Stop()
}
