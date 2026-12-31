# Generate Smart Lotus Android launcher icons, splash screens, and Google Play Store assets
# Uses built-in .NET System.Drawing (no external dependencies required on Windows)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$mobileRoot = Split-Path -Parent $PSScriptRoot
$resRoot = Join-Path $mobileRoot "android\app\src\main\res"
$storeRoot = Join-Path $mobileRoot "store-assets"

New-Item -ItemType Directory -Force -Path $storeRoot | Out-Null

function New-RoundRectPath {
  param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Draw-LotusEmblem {
  param(
    [System.Drawing.Graphics]$g,
    [float]$cx,
    [float]$cy,
    [float]$scale,
    [System.Drawing.Color]$petalLight,
    [System.Drawing.Color]$petalDark,
    [System.Drawing.Color]$coreColor
  )

  # Outer side petals
  $angles = @(-52, -26, 26, 52, 0)
  foreach ($deg in $angles) {
    $state = $g.Save()
    $g.TranslateTransform($cx, $cy + 14 * $scale)
    $g.RotateTransform($deg)

    [float]$pw = if ($deg -eq 0) { 26 * $scale } elseif ([Math]::Abs($deg) -eq 26) { 22 * $scale } else { 20 * $scale }
    [float]$ph = if ($deg -eq 0) { 58 * $scale } elseif ([Math]::Abs($deg) -eq 26) { 50 * $scale } else { 42 * $scale }

    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      (New-Object System.Drawing.PointF([float]0, [float](-$ph))),
      (New-Object System.Drawing.PointF([float]0, [float](6 * $scale))),
      $petalLight,
      $petalDark
    )
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddBezier(
      [float]0, [float]0,
      [float](-$pw * 1.15), [float](-$ph * 0.35),
      [float](-$pw * 0.72), [float](-$ph * 0.85),
      [float]0, [float](-$ph)
    )
    $path.AddBezier(
      [float]0, [float](-$ph),
      [float]($pw * 0.72), [float](-$ph * 0.85),
      [float]($pw * 1.15), [float](-$ph * 0.35),
      [float]0, [float]0
    )
    $path.CloseFigure()
    $g.FillPath($brush, $path)

    $path.Dispose()
    $brush.Dispose()
    $g.Restore($state)
  }

  # Golden center sparkle dot
  $dotBrush = New-Object System.Drawing.SolidBrush($coreColor)
  $dotSize = 11 * $scale
  $g.FillEllipse($dotBrush, $cx - $dotSize / 2, $cy - 2 * $scale, $dotSize, $dotSize)
  $dotBrush.Dispose()

  # Soft crescent base leaf
  $leafPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $leafPath.AddArc($cx - 38 * $scale, $cy + 14 * $scale, 76 * $scale, 24 * $scale, 0, 180)
  $leafPath.CloseFigure()
  $leafBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(225, 22, 163, 115))
  $g.FillPath($leafBrush, $leafPath)
  $leafBrush.Dispose()
  $leafPath.Dispose()
}

function Save-IconPng {
  param(
    [string]$outPath,
    [int]$size,
    [bool]$round = $false,
    [bool]$foregroundOnly = $false,
    [bool]$fullBleed = $false
  )

  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)

  if (-not $foregroundOnly) {
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      (New-Object System.Drawing.PointF(0, 0)),
      (New-Object System.Drawing.PointF($size, $size)),
      [System.Drawing.Color]::FromArgb(255, 139, 92, 246),
      [System.Drawing.Color]::FromArgb(255, 91, 33, 182)
    )
    if ($round) {
      $g.FillEllipse($bgBrush, 0, 0, $size, $size)
    } elseif ($fullBleed) {
      $g.FillRectangle($bgBrush, 0, 0, $size, $size)
    } else {
      $pad = [float]($size * 0.0)
      $rectPath = New-RoundRectPath $pad $pad ($size - $pad * 2) ($size - $pad * 2) ($size * 0.22)
      $g.FillPath($bgBrush, $rectPath)
      $rectPath.Dispose()
    }
    $bgBrush.Dispose()

    # Subtle glow behind lotus
    $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $glowSize = [float]($size * 0.72)
    $glowPath.AddEllipse(($size - $glowSize) / 2, ($size - $glowSize) / 2, $glowSize, $glowSize)
    $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
    $glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(90, 244, 114, 182)
    $glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 244, 114, 182))
    $g.FillPath($glowBrush, $glowPath)
    $glowBrush.Dispose()
    $glowPath.Dispose()
  }

  $scaleFactor = if ($foregroundOnly) { $size / 170.0 } else { $size / 128.0 }
  Draw-LotusEmblem -g $g -cx ($size / 2.0) -cy ($size / 2.02) -scale $scaleFactor `
    -petalLight ([System.Drawing.Color]::FromArgb(255, 255, 255, 255)) `
    -petalDark ([System.Drawing.Color]::FromArgb(245, 245, 208, 254)) `
    -coreColor ([System.Drawing.Color]::FromArgb(255, 251, 191, 36))

  $parent = Split-Path -Parent $outPath
  if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

function Save-SplashPng {
  param([string]$outPath, [int]$w, [int]$h)
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.PointF(0, 0)),
    (New-Object System.Drawing.PointF($w, $h)),
    [System.Drawing.Color]::FromArgb(255, 124, 58, 237),
    [System.Drawing.Color]::FromArgb(255, 76, 29, 149)
  )
  $g.FillRectangle($bgBrush, 0, 0, $w, $h)
  $bgBrush.Dispose()

  $minDim = [Math]::Min($w, $h)
  $scale = $minDim / 340.0
  $cy = ($h / 2.0) - (18 * $scale)
  Draw-LotusEmblem -g $g -cx ($w / 2.0) -cy $cy -scale $scale `
    -petalLight ([System.Drawing.Color]::FromArgb(255, 255, 255, 255)) `
    -petalDark ([System.Drawing.Color]::FromArgb(245, 243, 232, 255)) `
    -coreColor ([System.Drawing.Color]::FromArgb(255, 251, 191, 36))

  $titleFont = New-Object System.Drawing.Font("Segoe UI", [float](28 * $scale), [System.Drawing.FontStyle]::Bold)
  $subFont = New-Object System.Drawing.Font("Segoe UI", [float](12 * $scale), [System.Drawing.FontStyle]::Regular)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $softBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 237, 233, 254))

  $subText = "To" + [char]0x00E1 + "n h" + [char]0x1ECD + "c n" + [char]0x1EDF + " hoa"
  $g.DrawString("Smart Lotus", $titleFont, $whiteBrush, [float]($w / 2.0), [float]($cy + 58 * $scale), $sf)
  $g.DrawString($subText, $subFont, $softBrush, [float]($w / 2.0), [float]($cy + 102 * $scale), $sf)

  $titleFont.Dispose(); $subFont.Dispose(); $sf.Dispose(); $whiteBrush.Dispose(); $softBrush.Dispose()

  $parent = Split-Path -Parent $outPath
  if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

# 1. Google Play Store 512x512 icon (full-bleed square, no alpha corners per Google Play spec)
Save-IconPng -outPath (Join-Path $storeRoot "play-store-icon-512.png") -size 512 -round $false -foregroundOnly $false -fullBleed $true

# 2. Google Play Feature Graphic 1024x500
$fgBmp = New-Object System.Drawing.Bitmap(1024, 500, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$fgG = [System.Drawing.Graphics]::FromImage($fgBmp)
$fgG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$fgG.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$fgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.PointF(0, 0)),
  (New-Object System.Drawing.PointF(1024, 500)),
  [System.Drawing.Color]::FromArgb(255, 124, 58, 237),
  [System.Drawing.Color]::FromArgb(255, 236, 72, 153)
)
$fgG.FillRectangle($fgBrush, 0, 0, 1024, 500)
$fgBrush.Dispose()
Draw-LotusEmblem -g $fgG -cx 215 -cy 250 -scale 2.3 `
  -petalLight ([System.Drawing.Color]::FromArgb(255, 255, 255, 255)) `
  -petalDark ([System.Drawing.Color]::FromArgb(245, 245, 208, 254)) `
  -coreColor ([System.Drawing.Color]::FromArgb(255, 251, 191, 36))
$fgTitle = New-Object System.Drawing.Font("Segoe UI", 62, [System.Drawing.FontStyle]::Bold)
$fgSub = New-Object System.Drawing.Font("Segoe UI", 23, [System.Drawing.FontStyle]::Regular)
$fgWhite = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$fgSoft = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(235, 250, 245, 255))
$fgSubText = "To" + [char]0x00E1 + "n h" + [char]0x1ECD + "c n" + [char]0x1EDF + " hoa - H" + [char]0x1ECD + "c th" + [char]0x00ED + "ch " + [char]0x1EE9 + "ng l" + [char]0x1EDB + "p 1"
$fgG.DrawString("Smart Lotus", $fgTitle, $fgWhite, 365, 168)
$fgG.DrawString($fgSubText, $fgSub, $fgSoft, 370, 276)
$fgTitle.Dispose(); $fgSub.Dispose(); $fgWhite.Dispose(); $fgSoft.Dispose()
$fgBmp.Save((Join-Path $storeRoot "feature-graphic-1024x500.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$fgG.Dispose(); $fgBmp.Dispose()

# 3. Android launcher mipmaps & splash screens (when android project exists)
if (Test-Path $resRoot) {
  $densities = @(
    @{ name = "mdpi";    icon = 48;  fg = 108 },
    @{ name = "hdpi";    icon = 72;  fg = 162 },
    @{ name = "xhdpi";   icon = 96;  fg = 216 },
    @{ name = "xxhdpi";  icon = 144; fg = 324 },
    @{ name = "xxxhdpi"; icon = 192; fg = 432 }
  )

  foreach ($d in $densities) {
    $dir = Join-Path $resRoot "mipmap-$($d.name)"
    Save-IconPng -outPath (Join-Path $dir "ic_launcher.png") -size $d.icon -round $false -foregroundOnly $false
    Save-IconPng -outPath (Join-Path $dir "ic_launcher_round.png") -size $d.icon -round $true -foregroundOnly $false
    Save-IconPng -outPath (Join-Path $dir "ic_launcher_foreground.png") -size $d.fg -round $false -foregroundOnly $true
  }

  $splashes = @(
    @{ dir = "drawable";           w = 480;  h = 800 },
    @{ dir = "drawable-port-mdpi"; w = 320;  h = 480 },
    @{ dir = "drawable-port-hdpi"; w = 480;  h = 800 },
    @{ dir = "drawable-port-xhdpi"; w = 720; h = 1280 },
    @{ dir = "drawable-port-xxhdpi"; w = 960; h = 1600 },
    @{ dir = "drawable-port-xxxhdpi"; w = 1280; h = 1920 },
    @{ dir = "drawable-land-mdpi"; w = 480;  h = 320 },
    @{ dir = "drawable-land-hdpi"; w = 800;  h = 480 },
    @{ dir = "drawable-land-xhdpi"; w = 1280; h = 720 },
    @{ dir = "drawable-land-xxhdpi"; w = 1600; h = 960 },
    @{ dir = "drawable-land-xxxhdpi"; w = 1920; h = 1280 }
  )
  foreach ($s in $splashes) {
    Save-SplashPng -outPath (Join-Path $resRoot "$($s.dir)\splash.png") -w $s.w -h $s.h
  }

  # Set adaptive icon background color to Smart Lotus purple (#7c3aed)
  $bgXmlPath = Join-Path $resRoot "values\ic_launcher_background.xml"
  $bgXml = @"
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#7C3AED</color>
</resources>
"@
  Set-Content -Path $bgXmlPath -Value $bgXml -Encoding UTF8

  Write-Output "Generated Android icons, splash screens, and Play Store assets."
} else {
  Write-Output "Generated Play Store assets in store-assets/. Run 'npx cap add android' first to generate Android mipmaps."
}

