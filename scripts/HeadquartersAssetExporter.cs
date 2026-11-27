using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

// Packaging only: trim transparent margins and resample generated PNGs for the
// high-DPI game. No palette conversion, pixel grid or replacement drawing.
public static class HeadquartersAssetExporter
{
    public static void Export(string sourcePath, string targetPath, int width, int height)
    {
        using (var source = new Bitmap(sourcePath))
        {
            int left = source.Width, top = source.Height, right = 0, bottom = 0;
            for (int y = 0; y < source.Height; y++) for (int x = 0; x < source.Width; x++)
                if (source.GetPixel(x, y).A > 16) {
                    left = Math.Min(left, x); top = Math.Min(top, y);
                    right = Math.Max(right, x); bottom = Math.Max(bottom, y);
                }
            using (var output = new Bitmap(width, height, PixelFormat.Format32bppArgb))
            using (var graphics = Graphics.FromImage(output))
            {
                graphics.CompositingMode = CompositingMode.SourceCopy;
                graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
                graphics.DrawImage(source, new Rectangle(0, 0, width, height),
                    new Rectangle(left, top, right - left + 1, bottom - top + 1), GraphicsUnit.Pixel);
                output.Save(targetPath, ImageFormat.Png);
            }
        }
    }
}
