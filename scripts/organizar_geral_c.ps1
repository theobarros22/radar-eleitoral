[CmdletBinding()]
param(
    [string]$DriveE = "E:\"
)

$ErrorActionPreference = "Stop"

Set-StrictMode -Version Latest

# Modo seguro: altere manualmente para $false antes de executar qualquer movimentacao real.
$DryRun = $true

$videoExtensions = @(".mp4", ".mov", ".avi", ".mkv", ".wmv", ".flv", ".webm", ".m4v", ".mpeg", ".mpg")
$imageExtensions = @(".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".webp", ".heic", ".raw", ".cr2", ".nef", ".arw", ".dng")
$documentExtensions = @(".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".rtf", ".csv", ".odt", ".ods", ".odp")

$excludedDirectoryNames = @(
    "AppData",
    "Application Data",
    "Program Files",
    "Program Files (x86)",
    "Windows",
    "System Volume Information",
    "`$Recycle.Bin",
    "PerfLogs"
)

function Ensure-Directory {
    param([Parameter(Mandatory = $true)][string]$Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        New-Item -ItemType Directory -Path $Path | Out-Null
    }
}

function Get-Category {
    param([Parameter(Mandatory = $true)][string]$Path)

    $extension = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
    if ($videoExtensions -contains $extension) { return "VIDEO" }
    if ($imageExtensions -contains $extension) { return "IMAGEM" }
    if ($documentExtensions -contains $extension) { return "DOCUMENTOS" }
    return $null
}

function Get-FriendlySize {
    param([long]$Bytes)

    if ($Bytes -ge 1TB) { return "{0:N2} TB" -f ($Bytes / 1TB) }
    if ($Bytes -ge 1GB) { return "{0:N2} GB" -f ($Bytes / 1GB) }
    if ($Bytes -ge 1MB) { return "{0:N2} MB" -f ($Bytes / 1MB) }
    if ($Bytes -ge 1KB) { return "{0:N2} KB" -f ($Bytes / 1KB) }
    return "$Bytes B"
}

function Get-UniquePath {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [switch]$IsFolder
    )

    if (-not (Test-Path -LiteralPath $Path)) {
        return $Path
    }

    $directory = Split-Path -Parent $Path
    $leaf = Split-Path -Leaf $Path
    $baseName = $leaf
    $extension = ""

    if (-not $IsFolder) {
        $baseName = [System.IO.Path]::GetFileNameWithoutExtension($leaf)
        $extension = [System.IO.Path]::GetExtension($leaf)
    }

    for ($index = 1; $index -lt 10000; $index++) {
        $candidateLeaf = if ($IsFolder) { "$baseName ($index)" } else { "$baseName ($index)$extension" }
        $candidatePath = Join-Path $directory $candidateLeaf
        if (-not (Test-Path -LiteralPath $candidatePath)) {
            return $candidatePath
        }
    }

    throw "Nao foi possivel criar um nome unico para: $Path"
}

function Test-SkipDirectory {
    param([Parameter(Mandatory = $true)][string]$Path)

    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item) { return $true }

    if (($item.Attributes -band [System.IO.FileAttributes]::Hidden) -or
        ($item.Attributes -band [System.IO.FileAttributes]::System) -or
        ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        return $true
    }

    $leaf = Split-Path -Leaf $Path
    if ($excludedDirectoryNames -contains $leaf) {
        return $true
    }

    return $false
}

function Add-FileCandidate {
    param(
        [Parameter(Mandatory = $true)][object]$Inventory,
        [Parameter(Mandatory = $true)][string]$SourcePath,
        [Parameter(Mandatory = $true)][string]$DestinationRoot,
        [Parameter(Mandatory = $true)][string]$Category,
        [Parameter(Mandatory = $true)][long]$SizeBytes,
        [Parameter(Mandatory = $true)][string]$OriginRoot
    )

    $fileName = Split-Path -Leaf $SourcePath
    $destinationPath = Join-Path $DestinationRoot $fileName

    $Inventory.Add([pscustomobject]@{
            ItemType      = "File"
            Category      = $Category
            SourcePath    = $SourcePath
            Destination   = $destinationPath
            SizeBytes     = $SizeBytes
            OriginRoot    = $OriginRoot
            Reason        = "Arquivo individual com extensao categorizada"
        }) | Out-Null
}

function Scan-FolderTree {
    param(
        [Parameter(Mandatory = $true)][object]$Inventory,
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$DestinationByVideo,
        [Parameter(Mandatory = $true)][string]$DestinationByImage,
        [Parameter(Mandatory = $true)][string]$DestinationByDocument,
        [Parameter(Mandatory = $true)][string]$OriginRoot
    )

    $children = @()
    try {
        $children = Get-ChildItem -LiteralPath $Path -Force -ErrorAction Stop
    }
    catch {
        return
    }

    foreach ($child in $children) {
        if ($child.PSIsContainer) {
            if (Test-SkipDirectory -Path $child.FullName) {
                continue
            }

            Scan-FolderTree -Inventory $Inventory -Path $child.FullName -DestinationByVideo $DestinationByVideo -DestinationByImage $DestinationByImage -DestinationByDocument $DestinationByDocument -OriginRoot $OriginRoot
            continue
        }

        if (($child.Attributes -band [System.IO.FileAttributes]::Hidden) -or
            ($child.Attributes -band [System.IO.FileAttributes]::System) -or
            ($child.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
            continue
        }

        $category = Get-Category -Path $child.FullName
        if (-not $category) {
            continue
        }

        switch ($category) {
            "VIDEO" { Add-FileCandidate -Inventory $Inventory -SourcePath $child.FullName -DestinationRoot $DestinationByVideo -Category "VIDEO" -SizeBytes ([long]$child.Length) -OriginRoot $OriginRoot }
            "IMAGEM" { Add-FileCandidate -Inventory $Inventory -SourcePath $child.FullName -DestinationRoot $DestinationByImage -Category "IMAGEM" -SizeBytes ([long]$child.Length) -OriginRoot $OriginRoot }
            "DOCUMENTOS" { Add-FileCandidate -Inventory $Inventory -SourcePath $child.FullName -DestinationRoot $DestinationByDocument -Category "DOCUMENTOS" -SizeBytes ([long]$child.Length) -OriginRoot $OriginRoot }
        }
    }
}

function Save-Reports {
    param(
        [Parameter(Mandatory = $true)]$ReportObject,
        [Parameter(Mandatory = $true)][string]$ReportBasePath
    )

    $jsonPath = "$ReportBasePath.json"
    $txtPath = "$ReportBasePath.txt"

    $ReportObject | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding utf8

    $lines = New-Object System.Collections.Generic.List[string]
    $lines.Add("RELATORIO DE ORGANIZACAO") | Out-Null
    $lines.Add("Data: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')") | Out-Null
    $lines.Add("") | Out-Null
    $lines.Add("Resumo") | Out-Null
    $lines.Add("Arquivos movidos: $($ReportObject.summary.filesMoved)") | Out-Null
    $lines.Add("Pastas movidas: $($ReportObject.summary.foldersMoved)") | Out-Null
    $lines.Add("Espaco liberado estimado: $(Get-FriendlySize -Bytes ([long]$ReportObject.summary.bytesFreed))") | Out-Null
    $lines.Add("Erros: $($ReportObject.summary.errors)") | Out-Null
    $lines.Add("") | Out-Null
    $lines.Add("Itens") | Out-Null

    foreach ($item in $ReportObject.items) {
        $lines.Add(("{0} | {1} | {2} | {3} | {4} | {5}" -f $item.itemType, $item.category, $item.sourcePath, $item.destinationPath, (Get-FriendlySize -Bytes ([long]$item.sizeBytes)), $item.reason)) | Out-Null
    }

    $lines.Add("") | Out-Null
    $lines.Add("Nao movidos") | Out-Null
    foreach ($item in $ReportObject.skipped) {
        $lines.Add(("{0} | {1}" -f $item.path, $item.reason)) | Out-Null
    }

    if ($ReportObject.errors.Count -gt 0) {
        $lines.Add("") | Out-Null
        $lines.Add("Erros detalhados") | Out-Null
        foreach ($errorItem in $ReportObject.errors) {
            $lines.Add(("{0} | {1}" -f $errorItem.path, $errorItem.error)) | Out-Null
        }
    }

    $lines | Set-Content -LiteralPath $txtPath -Encoding utf8

    return [pscustomobject]@{
        JsonPath = $jsonPath
        TxtPath  = $txtPath
    }
}

function Invoke-MovePlan {
    param(
        [Parameter(Mandatory = $true)]$Plan,
        [Parameter(Mandatory = $true)][string]$DestinationRootVideo,
        [Parameter(Mandatory = $true)][string]$DestinationRootImage,
        [Parameter(Mandatory = $true)][string]$DestinationRootDocument
    )

    $movedItems = New-Object System.Collections.Generic.List[object]
    $errors = New-Object System.Collections.Generic.List[object]
    $filesMoved = 0
    $foldersMoved = 0
    [long]$bytesFreed = 0

    foreach ($item in $Plan) {
        $destinationRoot = switch ($item.Category) {
            "VIDEO" { $DestinationRootVideo }
            "IMAGEM" { $DestinationRootImage }
            "DOCUMENTOS" { $DestinationRootDocument }
        }

        try {
            if ($item.ItemType -eq "Folder") {
                $uniqueDestination = Get-UniquePath -Path $item.Destination -IsFolder
                Move-Item -LiteralPath $item.SourcePath -Destination $uniqueDestination
                $foldersMoved++
                $filesMoved += [int]$item.FileCount
                $bytesFreed += [long]$item.SizeBytes
                $movedItems.Add([pscustomobject]@{
                        itemType      = "Folder"
                        category      = $item.Category
                        sourcePath    = $item.SourcePath
                        destinationPath = $uniqueDestination
                        sizeBytes     = [long]$item.SizeBytes
                        reason        = $item.Reason
                    }) | Out-Null
            }
            else {
                $destinationDirectory = $destinationRoot
                Ensure-Directory -Path $destinationDirectory
                $fileName = Split-Path -Leaf $item.SourcePath
                $candidatePath = Join-Path $destinationDirectory $fileName
                $uniqueDestination = Get-UniquePath -Path $candidatePath
                Move-Item -LiteralPath $item.SourcePath -Destination $uniqueDestination
                $filesMoved++
                $bytesFreed += [long]$item.SizeBytes
                $movedItems.Add([pscustomobject]@{
                        itemType      = "File"
                        category      = $item.Category
                        sourcePath    = $item.SourcePath
                        destinationPath = $uniqueDestination
                        sizeBytes     = [long]$item.SizeBytes
                        reason        = $item.Reason
                    }) | Out-Null
            }
        }
        catch {
            $errors.Add([pscustomobject]@{
                    path  = $item.SourcePath
                    error = $_.Exception.Message
                }) | Out-Null
        }
    }

    return [pscustomobject]@{
        Items       = $movedItems
        Errors      = $errors
        FilesMoved  = $filesMoved
        FoldersMoved = $foldersMoved
        BytesFreed  = $bytesFreed
    }
}

$userProfile = $env:USERPROFILE
$SourceRoots = @(
    (Join-Path $userProfile "Desktop"),
    (Join-Path $userProfile "Downloads"),
    (Join-Path $userProfile "Documents"),
    (Join-Path $userProfile "Pictures"),
    (Join-Path $userProfile "Videos")
)

$destinationRoot = Join-Path $DriveE "GERAL"
$destinationVideo = Join-Path $destinationRoot "VIDEO"
$destinationImage = Join-Path $destinationRoot "IMAGEM"
$destinationDocument = Join-Path $destinationRoot "DOCUMENTOS"

Ensure-Directory -Path $destinationRoot
Ensure-Directory -Path $destinationVideo
Ensure-Directory -Path $destinationImage
Ensure-Directory -Path $destinationDocument

$scanTime = Get-Date -Format "yyyyMMdd_HHmmss"
$reportBasePath = Join-Path $destinationRoot "relatorio_organizacao_$scanTime"

$inventory = New-Object System.Collections.ArrayList
$skipped = New-Object System.Collections.ArrayList

foreach ($root in $SourceRoots) {
    if (-not (Test-Path -LiteralPath $root)) {
        $skipped.Add([pscustomobject]@{
                path   = $root
                reason = "Pasta de origem nao encontrada"
            }) | Out-Null
        continue
    }

    Scan-FolderTree -Inventory $inventory -Path $root -DestinationByVideo $destinationVideo -DestinationByImage $destinationImage -DestinationByDocument $destinationDocument -OriginRoot $root
}

$preview = $inventory | Sort-Object Category, ItemType, SourcePath
[long]$totalBytes = 0
foreach ($item in $preview) {
    $totalBytes += [long]$item.SizeBytes
}

$simulationReport = [pscustomobject]@{
    generatedAt = (Get-Date).ToString("o")
    mode = "SIMULACAO"
    sourceRoots = $SourceRoots
    destinations = [pscustomobject]@{
        root = $destinationRoot
        video = $destinationVideo
        image = $destinationImage
        documents = $destinationDocument
    }
    thresholds = [pscustomobject]@{
        wholeFolderMode = $false
    }
    summary = [pscustomobject]@{
        items = $preview.Count
        bytesFreed = $totalBytes
        folders = @($preview | Where-Object { $_.ItemType -eq "Folder" }).Count
        files = @($preview | Where-Object { $_.ItemType -eq "File" }).Count
        filesMoved = @($preview | Where-Object { $_.ItemType -eq "File" }).Count
        foldersMoved = @($preview | Where-Object { $_.ItemType -eq "Folder" }).Count
        errors = 0
    }
    items = $preview | ForEach-Object {
        [pscustomobject]@{
            itemType = $_.ItemType
            category = $_.Category
            sourcePath = $_.SourcePath
            destinationPath = $_.Destination
            sizeBytes = $_.SizeBytes
            reason = $_.Reason
        }
    }
    skipped = @($skipped)
    errors = @()
}

$savedSimulation = Save-Reports -ReportObject $simulationReport -ReportBasePath ($reportBasePath + "_simulacao")

Write-Host ""
Write-Host "SIMULACAO PRONTA" -ForegroundColor Cyan
Write-Host "Origem: $($SourceRoots -join '; ')" -ForegroundColor DarkGray
Write-Host "Destino: $destinationRoot" -ForegroundColor DarkGray
Write-Host "Itens encontrados: $($simulationReport.summary.items)" -ForegroundColor Cyan
Write-Host "Arquivos estimados: $($simulationReport.summary.files)" -ForegroundColor Cyan
Write-Host "Pastas estimadas: $($simulationReport.summary.folders)" -ForegroundColor Cyan
Write-Host "Espaco estimado: $(Get-FriendlySize -Bytes ([long]$simulationReport.summary.bytesFreed))" -ForegroundColor Cyan
Write-Host "Relatorio JSON: $($savedSimulation.JsonPath)" -ForegroundColor DarkGray
Write-Host "Relatorio TXT:  $($savedSimulation.TxtPath)" -ForegroundColor DarkGray

if ($DryRun) {
    Write-Host ""
    Write-Host "DryRun = `$true. Nenhum arquivo foi movido." -ForegroundColor Yellow
    Write-Host 'Para executar de verdade, altere manualmente $DryRun = $false no script.' -ForegroundColor Yellow
    return
}

$moveResult = Invoke-MovePlan -Plan $preview -DestinationRootVideo $destinationVideo -DestinationRootImage $destinationImage -DestinationRootDocument $destinationDocument

$finalReport = [pscustomobject]@{
    generatedAt = (Get-Date).ToString("o")
    mode = "EXECUCAO"
    sourceRoots = $SourceRoots
    destinations = [pscustomobject]@{
        root = $destinationRoot
        video = $destinationVideo
        image = $destinationImage
        documents = $destinationDocument
    }
    summary = [pscustomobject]@{
        filesMoved = $moveResult.FilesMoved
        foldersMoved = $moveResult.FoldersMoved
        bytesFreed = $moveResult.BytesFreed
        errors = $moveResult.Errors.Count
    }
    items = @($moveResult.Items | ForEach-Object { $_ })
    skipped = @($skipped | ForEach-Object { $_ })
    errors = @($moveResult.Errors | ForEach-Object { $_ })
}

$savedFinal = Save-Reports -ReportObject $finalReport -ReportBasePath ($reportBasePath + "_final")

Write-Host ""
Write-Host "OPERACAO CONCLUIDA" -ForegroundColor Green
Write-Host "Arquivos movidos: $($finalReport.summary.filesMoved)" -ForegroundColor Green
Write-Host "Pastas movidas:   $($finalReport.summary.foldersMoved)" -ForegroundColor Green
Write-Host "Espaco liberado:   $(Get-FriendlySize -Bytes ([long]$finalReport.summary.bytesFreed))" -ForegroundColor Green
Write-Host "Erros:            $($finalReport.summary.errors)" -ForegroundColor Green
Write-Host "Relatorio final JSON: $($savedFinal.JsonPath)" -ForegroundColor DarkGray
Write-Host "Relatorio final TXT:  $($savedFinal.TxtPath)" -ForegroundColor DarkGray
