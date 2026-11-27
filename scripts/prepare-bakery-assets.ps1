# Bake AI-generated source PNGs onto the same one-pixel world grid as the ship.
# No shapes or replacement artwork are generated here; this only crops/resamples PNGs.
Add-Type -AssemblyName System.Drawing
$assetRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../public/assets/shops/golden-crust'))
$sourceRoot = Join-Path $assetRoot 'source'
New-Item -ItemType Directory -Path $sourceRoot -Force | Out-Null
$jobs = @(
    @{ Name='wall'; Source='wall'; Crop=@(14,127,2144,495); Size=@(554,128) },
    @{ Name='wall-tail'; Source='wall'; Crop=@(14,127,1446,495); Size=@(374,128) },
    @{ Name='counter'; Source='counter'; Crop=@(38,67,1907,669); Size=@(120,42) },
    @{ Name='shelves'; Source='shelves'; Crop=@(42,52,1233,1107); Size=@(78,70) },
    @{ Name='oven'; Source='oven'; Crop=@(11,34,1091,1363); Size=@(66,82) },
    @{ Name='props'; Source='props'; Crop=@(273,8,1228,866); Size=@(48,34) }
)
foreach ($job in $jobs) {
    $sourcePath = Join-Path $sourceRoot ($job.Source + '.png')
    if (-not (Test-Path -LiteralPath $sourcePath)) {
        Copy-Item -LiteralPath (Join-Path $assetRoot ($job.Source + '.png')) -Destination $sourcePath
    }
    $source = [System.Drawing.Bitmap]::new($sourcePath)
    $bitmap = [System.Drawing.Bitmap]::new($job.Size[0], $job.Size[1], [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
        $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
        $destination = [System.Drawing.Rectangle]::new(0, 0, $job.Size[0], $job.Size[1])
        $crop = [System.Drawing.Rectangle]::new($job.Crop[0], $job.Crop[1], $job.Crop[2], $job.Crop[3])
        $graphics.DrawImage($source, $destination, $crop, [System.Drawing.GraphicsUnit]::Pixel)
        # Crisp silhouettes: remove the generator's translucent edge fringe.
        for ($y = 0; $y -lt $bitmap.Height; $y++) {
            for ($x = 0; $x -lt $bitmap.Width; $x++) {
                $color = $bitmap.GetPixel($x, $y)
                $alpha = if ($color.A -ge 128) { 255 } else { 0 }
                $bitmap.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $color.R, $color.G, $color.B))
            }
        }
        $bitmap.Save((Join-Path $assetRoot ($job.Name + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
        Write-Output ($job.Name + ': ' + $bitmap.Width + 'x' + $bitmap.Height)
    } finally { $graphics.Dispose(); $bitmap.Dispose(); $source.Dispose() }
}
