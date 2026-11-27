using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;

// Export generated source sprites onto one low-resolution grid. This performs
// cropping, nearest sampling and palette conversion; it never draws artwork.
public static class PixelAssetExporter
{
    public static int[] OpaqueBounds(string path)
    {
        using (var source = new Bitmap(path))
        {
            int left = source.Width, top = source.Height, right = -1, bottom = -1;
            for (int y = 0; y < source.Height; y++) for (int x = 0; x < source.Width; x++)
                if (source.GetPixel(x, y).A >= 128)
                {
                    left = Math.Min(left, x); top = Math.Min(top, y);
                    right = Math.Max(right, x); bottom = Math.Max(bottom, y);
                }
            if (right < left) throw new ArgumentException("Sprite has no opaque pixels: " + path);
            return new[] { left, top, right - left + 1, bottom - top + 1 };
        }
    }
    public static readonly string[] PaletteHex = {
        "0b1020", "151d32", "20283e", "2d3a54", "40516d", "5a6b86", "7d8da2", "abb8c7",
        "f8edce", "d9cfae", "b6a786", "927c65", "6e584c", "4b3941",
        "163f3b", "285b4b", "3d7c58", "67a362", "9bca77", "d1df9a",
        "123b57", "1b5b76", "2e8095", "4ca6b1", "82d0cb", "c5f0e1",
        "29253f", "44324f", "66466d", "8e648b", "bc8eac", "e0b2c7",
        "742e38", "a64b45", "cd6b56", "ed9a6c", "f3c57a", "f8e2a6",
        "59352d", "8c4d32", "b47548", "d49a5d", "edd096",
        "582f32", "804b43", "a96f52", "d59b73", "f1c49a", "ffe0b8",
        "10172c", "19233b", "27364c", "354a65", "4f6682", "637c94", "80a2ae"
    };
    public static void Export(string sourcePath, string targetPath, int[] crop, int width, int height, bool fit)
    {
        Color[] palette = Array.ConvertAll(PaletteHex, hex => Color.FromArgb(255,
            Convert.ToInt32(hex.Substring(0, 2), 16), Convert.ToInt32(hex.Substring(2, 2), 16), Convert.ToInt32(hex.Substring(4, 2), 16)));
        var cache = new Dictionary<int, Color>();
        using (var source = new Bitmap(sourcePath))
        using (var output = new Bitmap(width, height, PixelFormat.Format32bppArgb))
        {
            int drawWidth = width, drawHeight = height;
            if (fit)
            {
                double scale = Math.Min((double)width / crop[2], (double)height / crop[3]);
                drawWidth = Math.Max(1, (int)Math.Round(crop[2] * scale));
                drawHeight = Math.Max(1, (int)Math.Round(crop[3] * scale));
            }
            int left = (width - drawWidth) / 2, top = height - drawHeight;
            for (int y = 0; y < drawHeight; y++) for (int x = 0; x < drawWidth; x++)
            {
                int sx = crop[0] + Math.Min(crop[2] - 1, (int)((x + .5) * crop[2] / drawWidth));
                int sy = crop[1] + Math.Min(crop[3] - 1, (int)((y + .5) * crop[3] / drawHeight));
                Color pixel = source.GetPixel(sx, sy);
                if (pixel.A < 128) continue;
                Color nearest;
                if (!cache.TryGetValue(pixel.ToArgb(), out nearest))
                {
                    int best = int.MaxValue; nearest = palette[0];
                    foreach (Color candidate in palette)
                    {
                        int dr = pixel.R - candidate.R, dg = pixel.G - candidate.G, db = pixel.B - candidate.B;
                        int distance = dr * dr * 2 + dg * dg * 3 + db * db * 2;
                        if (distance < best) { best = distance; nearest = candidate; }
                    }
                    cache[pixel.ToArgb()] = nearest;
                }
                output.SetPixel(left + x, top + y, nearest);
            }
            output.Save(targetPath, ImageFormat.Png);
        }
    }
}
