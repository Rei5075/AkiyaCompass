$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
$listener.Start()
$capturePort = $listener.LocalEndpoint.Port
$listener.Stop()
$taskProfile = Join-Path $env:TEMP ('akiya-official-guides-' + [Guid]::NewGuid().ToString('N'))
$edgeArgs = @('--headless','--disable-gpu','--no-first-run','--no-default-browser-check',('--user-data-dir=' + $taskProfile),('--remote-debugging-port=' + $capturePort),'--window-size=1280,1050','about:blank')
$process = Start-Process -FilePath 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' -ArgumentList $edgeArgs -WindowStyle Hidden -PassThru
$socket = [Net.WebSockets.ClientWebSocket]::new()
$script:requestId = 0
try {
    $target = $null
    for ($attempt = 0; $attempt -lt 50; $attempt++) {
        try { $targets = Invoke-RestMethod -TimeoutSec 2 ('http://127.0.0.1:' + $capturePort + '/json/list'); $target = $targets | Where-Object type -eq 'page' | Select-Object -First 1; if ($target) { break } } catch { }
        Start-Sleep -Milliseconds 100
    }
    if (!$target) { throw 'Capture browser did not start' }
    $cancel = [Threading.CancellationTokenSource]::new([TimeSpan]::FromSeconds(20))
    $socket.ConnectAsync([Uri]$target.webSocketDebuggerUrl,$cancel.Token).GetAwaiter().GetResult()
    function Send-Cdp($method,$parameters) {
        $script:requestId++
        $payload = @{id=$script:requestId;method=$method;params=$parameters} | ConvertTo-Json -Depth 20 -Compress
        $bytes = [Text.Encoding]::UTF8.GetBytes($payload)
        $token = [Threading.CancellationTokenSource]::new([TimeSpan]::FromSeconds(20))
        $socket.SendAsync([ArraySegment[byte]]::new($bytes),[Net.WebSockets.WebSocketMessageType]::Text,$true,$token.Token).GetAwaiter().GetResult()
        do {
            $builder = [Text.StringBuilder]::new(); $buffer = [byte[]]::new(1048576)
            do { $received = $socket.ReceiveAsync([ArraySegment[byte]]::new($buffer),$token.Token).GetAwaiter().GetResult(); [void]$builder.Append([Text.Encoding]::UTF8.GetString($buffer,0,$received.Count)) } while (!$received.EndOfMessage)
            $message = $builder.ToString() | ConvertFrom-Json
        } while ($message.id -ne $script:requestId)
        if ($message.error) { throw ($message.error | ConvertTo-Json -Compress) }
        return $message.result
    }
    function Evaluate($expression) {
        $result = Send-Cdp 'Runtime.evaluate' @{expression=$expression;returnByValue=$true;awaitPromise=$true}
        if ($result.exceptionDetails) { throw ($result.exceptionDetails | ConvertTo-Json -Depth 5 -Compress) }
        return $result.result.value
    }
    function Wait-Page($text) {
        for ($attempt = 0; $attempt -lt 80; $attempt++) {
            $ready = Evaluate ('document.readyState === "complete" && document.body.innerText.includes(' + ($text | ConvertTo-Json -Compress) + ')')
            if ($ready) { return }
            Start-Sleep -Milliseconds 100
        }
        throw ('Official page did not show: ' + $text)
    }
    function Save-Screenshot($name) {
        [void](Evaluate 'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        $image = Send-Cdp 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$false}
        [IO.File]::WriteAllBytes((Join-Path $root ('assets/' + $name)),[Convert]::FromBase64String($image.data))
    }
    [void](Send-Cdp 'Page.enable' @{})
    [void](Send-Cdp 'Emulation.setDeviceMetricsOverride' @{width=1280;height=1550;deviceScaleFactor=1;mobile=$false})
    [void](Send-Cdp 'Page.navigate' @{url='https://www.touki-kyoutaku-online.moj.go.jp/'})
    Wait-Page 'オンラインで申請する'
    [void](Evaluate 'document.head.appendChild(Object.assign(document.createElement("style"),{textContent:"*{scroll-behavior:auto!important;transition:none!important;animation:none!important}"})); const heading=[...document.querySelectorAll("h2")].find(el=>el.textContent.includes("オンラインで申請する")); window.scrollTo(0,heading.getBoundingClientRect().top+window.scrollY-150);')
    Save-Screenshot 'guide-online-1.png'
    [void](Send-Cdp 'Page.navigate' @{url='https://www.touki-kyoutaku-online.moj.go.jp/mtouki/'})
    Wait-Page '申請書の作成'
    [void](Evaluate '[...document.querySelectorAll("a,button")].find(el=>el.textContent.trim()==="申請書の作成").click()')
    [void](Send-Cdp 'Page.navigate' @{url='https://www.touki-kyoutaku-online.moj.go.jp/mtouki/hen010/p010'})
    [void](Evaluate 'new Promise(resolve=>setTimeout(resolve,500))')
    Wait-Page '登記事項証明書'
    [void](Evaluate '[...document.querySelectorAll("button")].find(el=>el.textContent.trim()==="閉じる")?.click()')
    [void](Evaluate 'new Promise(resolve=>setTimeout(resolve,300))')
    [void](Evaluate 'document.head.appendChild(Object.assign(document.createElement("style"),{textContent:"*{scroll-behavior:auto!important;transition:none!important;animation:none!important}"}));window.scrollTo(0,0);')
    [void](Send-Cdp 'Emulation.setDeviceMetricsOverride' @{width=1280;height=950;deviceScaleFactor=1;mobile=$false})
    Save-Screenshot 'guide-purpose-choice.png'
    Write-Output (Evaluate 'location.href')
} finally {
    try { [void](Send-Cdp 'Browser.close' @{}) } catch { }
    $socket.Dispose()
    if (!$process.HasExited) { Stop-Process -Id $process.Id }
}
