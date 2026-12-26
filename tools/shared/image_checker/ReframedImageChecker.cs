using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

namespace ReframedImageChecker
{
    internal sealed class ProvenanceRecord
    {
        public int Version;
        public int Format;
        public int Scale;
        public int LayerCount;
        public int Width;
        public int Height;
        public int FrameCount;
        public int Flags;
        public int ToolId;
        public uint TimestampMinutes;

        public string FormatName
        {
            get
            {
                switch (Format)
                {
                    case 1: return "GIF";
                    case 2: return "PNG";
                    case 3: return "JPEG XL";
                    default: return "Unknown (" + Format + ")";
                }
            }
        }

        public string ToolName
        {
            get
            {
                switch (ToolId)
                {
                    case 1: return "Petz Image Maker";
                    case 2: return "Reframed Image Maker";
                    default: return "Reframed Tool #" + ToolId;
                }
            }
        }

        public string DescribeFlags()
        {
            var items = new List<string>();
            if ((Flags & 1) != 0) items.Add("Transparent");
            if ((Flags & 2) != 0) items.Add("Playscene");
            if ((Flags & 4) != 0) items.Add("Wallpaper");
            if ((Flags & 8) != 0) items.Add("Custom background");
            if ((Flags & 16) != 0) items.Add("Ground shadow");
            if ((Flags & 32) != 0) items.Add("Clothes");
            if ((Flags & 64) != 0) items.Add("Pixel watermark");
            return items.Count > 0 ? string.Join(", ", items.ToArray()) : "None";
        }

        public string FormatUtcTime()
        {
            if (TimestampMinutes == 0) return "Not recorded";
            DateTime epoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            return epoch.AddMinutes(TimestampMinutes).ToString("yyyy-MM-dd HH:mm 'UTC'", CultureInfo.InvariantCulture);
        }
    }

    internal sealed class WatermarkResult
    {
        public bool Scanned;
        public bool Detected;
        public double ZPixel;
        public double ZTile;
        public int Score;
        public int DiffPairs;
        public int ActiveBins;
        public int OffsetX;
        public int OffsetY;
        public int Scale = 1;
        public int FrameIndex;
        public string Note = string.Empty;
    }

    internal sealed class InspectionReport
    {
        public string FilePath = string.Empty;
        public string FileName = string.Empty;
        public string FileFormat = "Unknown";
        public long FileSize;
        public ProvenanceRecord Metadata;
        public WatermarkResult Watermark = new WatermarkResult();
        public string Error;

        public bool IsDetected
        {
            get { return Metadata != null || Watermark.Detected; }
        }

        public string VerdictLabel
        {
            get
            {
                if (!string.IsNullOrEmpty(Error)) return "Error";
                if (Metadata != null && Watermark.Detected) return "MADE WITH TOOL (Both layers)";
                if (Metadata != null) return "MADE WITH TOOL (Metadata)";
                if (Watermark.Detected) return "MADE WITH TOOL (Pixel watermark)";
                return "Not detected";
            }
        }

        public string MethodSummary
        {
            get
            {
                if (!string.IsNullOrEmpty(Error)) return Error;
                if (Metadata != null && Watermark.Detected) return "Container record + Pixel pattern";
                if (Metadata != null) return "Hidden container record";
                if (Watermark.Detected) return "Invisible pixel pattern (stripped/edited)";
                return "None";
            }
        }

        public string ShortSummary
        {
            get
            {
                if (!string.IsNullOrEmpty(Error)) return Error;
                var parts = new List<string>();
                if (Metadata != null)
                {
                    parts.Add(string.Format(
                        CultureInfo.InvariantCulture,
                        "{0} {1}x{2} ({3}f, {4}x, {5} layer{6})",
                        Metadata.FormatName,
                        Metadata.Width,
                        Metadata.Height,
                        Metadata.FrameCount,
                        Metadata.Scale,
                        Metadata.LayerCount,
                        Metadata.LayerCount == 1 ? "" : "s"));
                }
                if (Watermark.Detected)
                {
                    parts.Add(string.Format(
                        CultureInfo.InvariantCulture,
                        "z={0:F1}/{1:F1} offset=({2},{3}) scale={4}x",
                        Watermark.ZPixel,
                        Watermark.ZTile,
                        Watermark.OffsetX,
                        Watermark.OffsetY,
                        Watermark.Scale));
                }
                else if (!string.IsNullOrEmpty(Watermark.Note))
                {
                    parts.Add(Watermark.Note);
                }
                else if (Watermark.Scanned)
                {
                    parts.Add(string.Format(
                        CultureInfo.InvariantCulture,
                        "peak z={0:F1}/{1:F1}",
                        Watermark.ZPixel,
                        Watermark.ZTile));
                }
                return string.Join(" | ", parts.ToArray());
            }
        }

        public string BuildDetailedText()
        {
            var sb = new StringBuilder();
            sb.AppendLine("File: " + FilePath);
            sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "Format: {0} ({1:N0} bytes)", FileFormat, FileSize));
            sb.AppendLine("Verdict: " + VerdictLabel);
            if (!string.IsNullOrEmpty(Error))
            {
                sb.AppendLine("Error: " + Error);
                return sb.ToString();
            }

            sb.AppendLine();
            sb.AppendLine("[Layer 1 - Hidden Binary Container Metadata]");
            if (Metadata != null)
            {
                sb.AppendLine("  Status: MATCHED");
                sb.AppendLine("  Tool: " + Metadata.ToolName);
                sb.AppendLine("  Original export format: " + Metadata.FormatName);
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  Original size: {0} x {1} px (export scale {2}x)", Metadata.Width, Metadata.Height, Metadata.Scale));
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  Frames: {0} | Layers/pets: {1}", Metadata.FrameCount, Metadata.LayerCount));
                sb.AppendLine("  Scene flags: " + Metadata.DescribeFlags());
                sb.AppendLine("  Created: " + Metadata.FormatUtcTime());
            }
            else
            {
                sb.AppendLine("  Status: Not present (original file from another tool, or metadata was stripped/re-saved)");
            }

            sb.AppendLine();
            sb.AppendLine("[Layer 2 - Invisible 32x32 Blue-LSB Pixel Pattern]");
            if (!Watermark.Scanned)
            {
                sb.AppendLine("  Status: Not scanned (" + (string.IsNullOrEmpty(Watermark.Note) ? "unsupported raster decoder" : Watermark.Note) + ")");
            }
            else if (Watermark.Detected)
            {
                sb.AppendLine("  Status: MATCHED");
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  Confidence: z_pixel = {0:F2} (>= 8.0), z_tile = {1:F2} (>= 7.5)", Watermark.ZPixel, Watermark.ZTile));
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  Alignment: crop offset ({0}, {1}) mod 32, scale {2}x, frame #{3}", Watermark.OffsetX, Watermark.OffsetY, Watermark.Scale, Watermark.FrameIndex + 1));
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  Evidence: score {0} across {1} differing pairs in {2}/512 tile bins", Watermark.Score, Watermark.DiffPairs, Watermark.ActiveBins));
            }
            else
            {
                sb.AppendLine("  Status: Not detected");
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  Peak response: z_pixel = {0:F2}, z_tile = {1:F2} (thresholds: 8.0 / 7.5)", Watermark.ZPixel, Watermark.ZTile));
                if (!string.IsNullOrEmpty(Watermark.Note))
                {
                    sb.AppendLine("  Note: " + Watermark.Note);
                }
            }
            return sb.ToString();
        }
    }

    internal static class ProvenanceDetector
    {
        private const int RecordBytes = 32;
        private const string GifAppId = "C8F2A91E001";
        private const string PngChunkType = "pxDa";

        private static readonly byte[] RecordMagic = { 0x93, 0x5a, 0xc1, 0x4e };
        private static readonly uint[] MaskKey =
        {
            0x4f71c3a9u, 0x82e61d5bu, 0xd4097b2eu, 0x19a4f863u,
            0x7c3e950du, 0xb6284a71u, 0x5e8d0f4cu, 0xa1936c82u,
        };
        private static readonly uint[] ChaChaConst = { 0x61707865u, 0x3320646eu, 0x79622d32u, 0x6b206574u };
        private static readonly byte[] PngSig = { 137, 80, 78, 71, 13, 10, 26, 10 };
        private static readonly byte[] JxlContainerSig = { 0, 0, 0, 12, 0x4a, 0x58, 0x4c, 0x20, 13, 10, 0x87, 10 };
        private static readonly byte[] JxlUuid =
        {
            0x8a, 0x4c, 0x29, 0xf1, 0x73, 0xb6, 0x4e, 0x1d,
            0x9b, 0x52, 0x0e, 0xc4, 0x67, 0x3a, 0xd8, 0x15,
        };
        private static readonly ushort[] PairRows =
        {
            0xdb0a, 0x8973, 0xb722, 0x5ad1, 0x2e53, 0xa574, 0xd561, 0x6656,
            0x78d2, 0x472e, 0xee06, 0x88be, 0x41f9, 0xc35c, 0x59b4, 0xc539,
            0x8aab, 0xbc54, 0x61ab, 0x59cc, 0x364d, 0x8ccb, 0x926d, 0x26f4,
            0x93d1, 0xa58b, 0x1c3e, 0x6e8c, 0x7323, 0x789a, 0x3d85, 0xb2a5,
        };

        private static readonly uint[] CrcTable = BuildCrcTable();

        private static uint[] BuildCrcTable()
        {
            uint[] table = new uint[256];
            for (uint n = 0; n < 256; n++)
            {
                uint c = n;
                for (int i = 0; i < 8; i++)
                {
                    c = (c & 1) != 0 ? (0xedb88320u ^ (c >> 1)) : (c >> 1);
                }
                table[n] = c;
            }
            return table;
        }

        private static uint Crc32(byte[] data, int start, int length)
        {
            uint c = 0xffffffffu;
            int end = start + length;
            for (int i = start; i < end; i++)
            {
                c = CrcTable[(c ^ data[i]) & 255] ^ (c >> 8);
            }
            return c ^ 0xffffffffu;
        }

        private static uint Rotl32(uint v, int n)
        {
            return (v << n) | (v >> (32 - n));
        }

        private static void QuarterRound(uint[] s, int a, int b, int c, int d)
        {
            s[a] += s[b]; s[d] = Rotl32(s[d] ^ s[a], 16);
            s[c] += s[d]; s[b] = Rotl32(s[b] ^ s[c], 12);
            s[a] += s[b]; s[d] = Rotl32(s[d] ^ s[a], 8);
            s[c] += s[d]; s[b] = Rotl32(s[b] ^ s[c], 7);
        }

        private static byte[] Keystream24(byte[] bytes, int offset)
        {
            uint n0 = (uint)(bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24));
            uint n1 = (uint)(bytes[offset + 4] | (bytes[offset + 5] << 8) | (bytes[offset + 6] << 16) | (bytes[offset + 7] << 24));
            uint[] init =
            {
                ChaChaConst[0], ChaChaConst[1], ChaChaConst[2], ChaChaConst[3],
                MaskKey[0], MaskKey[1], MaskKey[2], MaskKey[3],
                MaskKey[4], MaskKey[5], MaskKey[6], MaskKey[7],
                1u, 0u, n0, n1,
            };
            uint[] state = (uint[])init.Clone();
            for (int i = 0; i < 10; i++)
            {
                QuarterRound(state, 0, 4, 8, 12);
                QuarterRound(state, 1, 5, 9, 13);
                QuarterRound(state, 2, 6, 10, 14);
                QuarterRound(state, 3, 7, 11, 15);
                QuarterRound(state, 0, 5, 10, 15);
                QuarterRound(state, 1, 6, 11, 12);
                QuarterRound(state, 2, 7, 8, 13);
                QuarterRound(state, 3, 4, 9, 14);
            }
            byte[] outBytes = new byte[24];
            for (int i = 0; i < 6; i++)
            {
                uint word = state[i] + init[i];
                outBytes[i * 4] = (byte)(word & 255);
                outBytes[i * 4 + 1] = (byte)((word >> 8) & 255);
                outBytes[i * 4 + 2] = (byte)((word >> 16) & 255);
                outBytes[i * 4 + 3] = (byte)((word >> 24) & 255);
            }
            return outBytes;
        }

        private static uint ReadUInt32BE(byte[] b, int at)
        {
            return ((uint)b[at] << 24) | ((uint)b[at + 1] << 16) | ((uint)b[at + 2] << 8) | b[at + 3];
        }

        private static uint ReadUInt32LE(byte[] b, int at)
        {
            return b[at] | ((uint)b[at + 1] << 8) | ((uint)b[at + 2] << 16) | ((uint)b[at + 3] << 24);
        }

        private static ushort ReadUInt16LE(byte[] b, int at)
        {
            return (ushort)(b[at] | (b[at + 1] << 8));
        }

        public static ProvenanceRecord DecodeRecord(byte[] bytes, int offset, int length)
        {
            if (bytes == null || length != RecordBytes || offset < 0 || offset + RecordBytes > bytes.Length) return null;
            byte[] mask = Keystream24(bytes, offset);
            byte[] body = new byte[24];
            for (int i = 0; i < 24; i++) body[i] = (byte)(bytes[offset + 8 + i] ^ mask[i]);
            for (int i = 0; i < 4; i++) if (body[i] != RecordMagic[i]) return null;
            if (body[4] != 1) return null;
            int format = body[5];
            if (format < 1 || format > 3) return null;
            if (ReadUInt32LE(body, 20) != Crc32(body, 0, 20)) return null;
            return new ProvenanceRecord
            {
                Version = body[4],
                Format = format,
                Scale = body[6],
                LayerCount = body[7],
                Width = ReadUInt16LE(body, 8),
                Height = ReadUInt16LE(body, 10),
                FrameCount = ReadUInt16LE(body, 12),
                Flags = body[14],
                ToolId = body[15],
                TimestampMinutes = ReadUInt32LE(body, 16),
            };
        }

        private static bool StartsWith(byte[] data, byte[] prefix)
        {
            if (data.Length < prefix.Length) return false;
            for (int i = 0; i < prefix.Length; i++) if (data[i] != prefix[i]) return false;
            return true;
        }

        private static ProvenanceRecord ReadPngProvenance(byte[] bytes)
        {
            if (bytes.Length < 33 || !StartsWith(bytes, PngSig)) return null;
            int at = 8;
            while (at + 12 <= bytes.Length)
            {
                uint length = ReadUInt32BE(bytes, at);
                if (length > (uint)(bytes.Length - at - 12)) return null;
                string type = Encoding.ASCII.GetString(bytes, at + 4, 4);
                if (type == PngChunkType && length == RecordBytes)
                {
                    uint expected = ReadUInt32BE(bytes, at + 8 + (int)length);
                    if (Crc32(bytes, at + 4, 4 + (int)length) == expected)
                    {
                        var rec = DecodeRecord(bytes, at + 8, RecordBytes);
                        if (rec != null) return rec;
                    }
                }
                if (type == "IEND") break;
                at += 12 + (int)length;
            }
            return null;
        }

        private static ProvenanceRecord ReadGifProvenance(byte[] bytes)
        {
            if (bytes.Length < 14) return null;
            string hdr = Encoding.ASCII.GetString(bytes, 0, 6);
            if (hdr != "GIF89a" && hdr != "GIF87a") return null;
            int at = 13;
            if ((bytes[10] & 0x80) != 0) at += (2 << (bytes[10] & 7)) * 3;
            while (at < bytes.Length)
            {
                byte marker = bytes[at++];
                if (marker == 0x3b) break;
                if (marker == 0x21)
                {
                    if (at >= bytes.Length) return null;
                    byte label = bytes[at++];
                    if (label == 0xff)
                    {
                        if (at >= bytes.Length) return null;
                        int blockLen = bytes[at++];
                        if (at + blockLen > bytes.Length) return null;
                        string appId = blockLen == 11 ? Encoding.ASCII.GetString(bytes, at, 11) : "";
                        at += blockLen;
                        using (var ms = new MemoryStream())
                        {
                            while (at < bytes.Length)
                            {
                                int n = bytes[at++];
                                if (n == 0) break;
                                if (at + n > bytes.Length) return null;
                                if (appId == GifAppId) ms.Write(bytes, at, n);
                                at += n;
                            }
                            if (appId == GifAppId && ms.Length == RecordBytes)
                            {
                                var rec = DecodeRecord(ms.ToArray(), 0, RecordBytes);
                                if (rec != null) return rec;
                            }
                        }
                    }
                    else
                    {
                        while (at < bytes.Length)
                        {
                            int n = bytes[at++];
                            if (n == 0) break;
                            if (at + n > bytes.Length) return null;
                            at += n;
                        }
                    }
                }
                else if (marker == 0x2c)
                {
                    if (at + 9 > bytes.Length) return null;
                    byte localFlags = bytes[at + 8];
                    at += 9;
                    if ((localFlags & 0x80) != 0) at += (2 << (localFlags & 7)) * 3;
                    if (at >= bytes.Length) return null;
                    at++;
                    while (at < bytes.Length)
                    {
                        int n = bytes[at++];
                        if (n == 0) break;
                        if (at + n > bytes.Length) return null;
                        at += n;
                    }
                }
                else
                {
                    return null;
                }
            }
            return null;
        }

        private static ProvenanceRecord ReadJxlProvenance(byte[] bytes)
        {
            if (!StartsWith(bytes, JxlContainerSig)) return null;
            int at = 12;
            while (at + 8 <= bytes.Length)
            {
                uint size = ReadUInt32BE(bytes, at);
                int head = 8;
                string type = Encoding.ASCII.GetString(bytes, at + 4, 4);
                if (size == 1)
                {
                    if (at + 16 > bytes.Length || ReadUInt32BE(bytes, at + 8) != 0) return null;
                    size = ReadUInt32BE(bytes, at + 12);
                    head = 16;
                }
                else if (size == 0)
                {
                    size = (uint)(bytes.Length - at);
                }
                if (size < (uint)head || size > (uint)(bytes.Length - at)) return null;
                if (type == "uuid" && size - (uint)head == 16 + RecordBytes)
                {
                    int start = at + head;
                    bool match = true;
                    for (int i = 0; i < 16; i++)
                    {
                        if (bytes[start + i] != JxlUuid[i]) { match = false; break; }
                    }
                    if (match)
                    {
                        var rec = DecodeRecord(bytes, start + 16, RecordBytes);
                        if (rec != null) return rec;
                    }
                }
                at += (int)size;
            }
            return null;
        }

        private static WatermarkResult ScoreFoldedHistogram(int[] diffSum, int[] diffCount)
        {
            var best = new WatermarkResult { Scanned = true };
            for (int oy = 0; oy < 32; oy++)
            {
                for (int ox = 0; ox < 32; ox++)
                {
                    int score = 0;
                    int diffPairs = 0;
                    double tileScore = 0;
                    double tileVar = 0;
                    int activeBins = 0;
                    for (int r = 0; r < 32; r++)
                    {
                        int imgY = (r - oy) & 31;
                        int rowBase = imgY * 32;
                        ushort bits = PairRows[r];
                        for (int k = 0; k < 16; k++)
                        {
                            int imgX = ((k << 1) - ox) & 31;
                            int idx = rowBase + imgX;
                            int c = diffCount[idx];
                            if (c == 0) continue;
                            int s = ((bits >> k) & 1) != 0 ? 1 : -1;
                            int m = diffSum[idx];
                            score += m * s;
                            diffPairs += c;
                            double norm = (double)m / c;
                            tileScore += norm * s;
                            tileVar += norm * norm;
                            activeBins++;
                        }
                    }
                    if (score <= 0 || diffPairs < 96 || activeBins < 64) continue;
                    double zPixel = score / Math.Sqrt(diffPairs);
                    double zTile = tileVar > 0 ? tileScore / Math.Sqrt(tileVar) : 0;
                    bool detected = zPixel >= 8.0 && zTile >= 7.5;
                    double rank = detected ? zTile * 1000.0 + zPixel : zTile;
                    double bestRank = best.Detected ? best.ZTile * 1000.0 + best.ZPixel : best.ZTile;
                    if (rank > bestRank)
                    {
                        best = new WatermarkResult
                        {
                            Scanned = true,
                            Detected = detected,
                            ZPixel = zPixel,
                            ZTile = zTile,
                            Score = score,
                            DiffPairs = diffPairs,
                            ActiveBins = activeBins,
                            OffsetX = ox,
                            OffsetY = oy,
                        };
                    }
                }
            }
            return best;
        }

        // bgraOrRgba: set blueOffset=0 for GDI+ BGRA, blueOffset=2 for RGBA.
        private static WatermarkResult DetectWatermarkPixels(byte[] pixels, int width, int height, int strideBytes, int blueOffset, int frameIndex)
        {
            var best = new WatermarkResult { Scanned = true, FrameIndex = frameIndex };
            int[] diffSum = new int[1024];
            int[] diffCount = new int[1024];

            for (int scale = 1; scale <= 4; scale++)
            {
                for (int phaseY = 0; phaseY < scale; phaseY++)
                {
                    for (int phaseX = 0; phaseX < scale; phaseX++)
                    {
                        int gridW = (width - phaseX) / scale;
                        int gridH = (height - phaseY) / scale;
                        if (gridW < 16 || gridH < 8) continue;

                        Array.Clear(diffSum, 0, 1024);
                        Array.Clear(diffCount, 0, 1024);
                        int strideX = scale * 4;
                        for (int gy = 0; gy < gridH; gy++)
                        {
                            int sy = phaseY + gy * scale;
                            int rowBin = (gy & 31) * 32;
                            int at = sy * strideBytes + phaseX * 4;
                            for (int gx = 0; gx < gridW - 1; gx++, at += strideX)
                            {
                                if (pixels[at + 3] != 255 || pixels[at + strideX + 3] != 255) continue;
                                int d = (pixels[at + blueOffset] & 1) - (pixels[at + strideX + blueOffset] & 1);
                                if (d != 0)
                                {
                                    int bin = rowBin + (gx & 31);
                                    diffSum[bin] += d;
                                    diffCount[bin]++;
                                }
                            }
                        }

                        var candidate = ScoreFoldedHistogram(diffSum, diffCount);
                        candidate.Scale = scale;
                        candidate.FrameIndex = frameIndex;
                        if (candidate.Detected) return candidate;
                        if (candidate.ZTile > best.ZTile) best = candidate;
                    }
                }
            }
            return best;
        }

        private static WatermarkResult ScanGifPixels(byte[] bytes)
        {
            if (bytes.Length < 14) return new WatermarkResult { Scanned = false, Note = "Truncated GIF" };
            int width = ReadUInt16LE(bytes, 6);
            int height = ReadUInt16LE(bytes, 8);
            if (width <= 0 || height <= 0 || (long)width * height > 16777216L)
            {
                return new WatermarkResult { Scanned = false, Note = "Unsupported GIF dimensions" };
            }

            byte packed = bytes[10];
            int at = 13;
            byte[] globalPalette = null;
            if ((packed & 0x80) != 0)
            {
                int entries = 2 << (packed & 7);
                if (at + entries * 3 > bytes.Length) return new WatermarkResult { Scanned = false, Note = "Truncated GIF color table" };
                globalPalette = new byte[entries * 3];
                Buffer.BlockCopy(bytes, at, globalPalette, 0, entries * 3);
                at += entries * 3;
            }

            byte[] canvas = new byte[width * height * 4];
            byte[] previous = new byte[width * height * 4];
            int disposal = 0;
            bool hasTrans = false;
            int transIdx = -1;
            int frameIdx = 0;
            var best = new WatermarkResult { Scanned = true };

            int[] prefix = new int[4096];
            byte[] suffix = new byte[4096];
            byte[] first = new byte[4096];
            int[] stack = new int[4096];

            while (at < bytes.Length && frameIdx < 16)
            {
                byte marker = bytes[at++];
                if (marker == 0x3b) break;
                if (marker == 0x21)
                {
                    if (at >= bytes.Length) break;
                    byte label = bytes[at++];
                    if (label == 0xf9)
                    {
                        if (at >= bytes.Length) break;
                        int len = bytes[at++];
                        if (len == 4 && at + 4 <= bytes.Length)
                        {
                            byte flags = bytes[at];
                            disposal = (flags >> 2) & 7;
                            hasTrans = (flags & 1) != 0;
                            transIdx = bytes[at + 3];
                        }
                        at += len;
                        if (at < bytes.Length && bytes[at] == 0) at++;
                    }
                    else
                    {
                        while (at < bytes.Length)
                        {
                            int n = bytes[at++];
                            if (n == 0) break;
                            at += n;
                        }
                    }
                    continue;
                }
                if (marker != 0x2c) break;
                if (at + 9 > bytes.Length) break;
                int left = ReadUInt16LE(bytes, at);
                int top = ReadUInt16LE(bytes, at + 2);
                int fw = ReadUInt16LE(bytes, at + 4);
                int fh = ReadUInt16LE(bytes, at + 6);
                byte lflags = bytes[at + 8];
                at += 9;

                byte[] palette = globalPalette;
                if ((lflags & 0x80) != 0)
                {
                    int lentries = 2 << (lflags & 7);
                    if (at + lentries * 3 > bytes.Length) break;
                    palette = new byte[lentries * 3];
                    Buffer.BlockCopy(bytes, at, palette, 0, lentries * 3);
                    at += lentries * 3;
                }
                bool interlaced = (lflags & 0x40) != 0;
                if (at >= bytes.Length) break;
                int minimum = bytes[at++];
                if (minimum < 2 || minimum > 8 || palette == null) break;

                byte[] lzwData;
                using (var ms = new MemoryStream())
                {
                    while (at < bytes.Length)
                    {
                        int n = bytes[at++];
                        if (n == 0) break;
                        if (at + n > bytes.Length) break;
                        ms.Write(bytes, at, n);
                        at += n;
                    }
                    lzwData = ms.ToArray();
                }

                if (disposal == 3) Buffer.BlockCopy(canvas, 0, previous, 0, canvas.Length);

                int count = fw * fh;
                byte[] indices = DecodeGifLzw(lzwData, minimum, count, prefix, suffix, first, stack);
                if (indices == null) break;

                int[] passStart = { 0, 4, 2, 1 };
                int[] passStep = { 8, 8, 4, 2 };
                int srcPos = 0;
                int paletteEntries = palette.Length / 3;
                if (!interlaced)
                {
                    for (int y = 0; y < fh; y++)
                    {
                        int dy = top + y;
                        if (dy < 0 || dy >= height) { srcPos += fw; continue; }
                        for (int x = 0; x < fw; x++, srcPos++)
                        {
                            int dx = left + x;
                            if (dx < 0 || dx >= width) continue;
                            int idx = indices[srcPos];
                            if (hasTrans && idx == transIdx) continue;
                            if (idx >= paletteEntries) continue;
                            int dst = (dy * width + dx) * 4;
                            canvas[dst] = palette[idx * 3];
                            canvas[dst + 1] = palette[idx * 3 + 1];
                            canvas[dst + 2] = palette[idx * 3 + 2];
                            canvas[dst + 3] = 255;
                        }
                    }
                }
                else
                {
                    for (int pass = 0; pass < 4; pass++)
                    {
                        for (int y = passStart[pass]; y < fh; y += passStep[pass])
                        {
                            int dy = top + y;
                            if (dy < 0 || dy >= height) { srcPos += fw; continue; }
                            for (int x = 0; x < fw; x++, srcPos++)
                            {
                                int dx = left + x;
                                if (dx < 0 || dx >= width) continue;
                                int idx = indices[srcPos];
                                if (hasTrans && idx == transIdx) continue;
                                if (idx >= paletteEntries) continue;
                                int dst = (dy * width + dx) * 4;
                                canvas[dst] = palette[idx * 3];
                                canvas[dst + 1] = palette[idx * 3 + 1];
                                canvas[dst + 2] = palette[idx * 3 + 2];
                                canvas[dst + 3] = 255;
                            }
                        }
                    }
                }

                // Scan frame 0, then a few spaced frames if not yet detected.
                if (frameIdx == 0 || frameIdx == 3 || frameIdx == 7 || frameIdx == 15)
                {
                    var result = DetectWatermarkPixels(canvas, width, height, width * 4, 2, frameIdx);
                    if (result.Detected) return result;
                    if (result.ZTile > best.ZTile) best = result;
                }

                if (disposal == 2)
                {
                    for (int y = 0; y < fh; y++)
                    {
                        int dy = top + y;
                        if (dy < 0 || dy >= height) continue;
                        int start = (dy * width + Math.Max(0, left)) * 4;
                        int clearW = Math.Min(width, left + fw) - Math.Max(0, left);
                        if (clearW > 0) Array.Clear(canvas, start, clearW * 4);
                    }
                }
                else if (disposal == 3)
                {
                    Buffer.BlockCopy(previous, 0, canvas, 0, canvas.Length);
                }

                disposal = 0;
                hasTrans = false;
                transIdx = -1;
                frameIdx++;
            }

            if (frameIdx == 0) return new WatermarkResult { Scanned = false, Note = "GIF contained no decodable frames" };
            return best;
        }

        private static byte[] DecodeGifLzw(byte[] stream, int minimum, int count, int[] prefix, byte[] suffix, byte[] first, int[] stack)
        {
            int clear = 1 << minimum;
            int end = clear + 1;
            int codeSize = minimum + 1;
            int next = end + 1;
            for (int i = 0; i < clear; i++)
            {
                prefix[i] = -1;
                suffix[i] = (byte)i;
                first[i] = (byte)i;
            }
            byte[] outBytes = new byte[count];
            int totalBits = stream.Length * 8;
            int bit = 0;
            int prev = -1;
            int written = 0;

            while (bit + codeSize <= totalBits && written < count)
            {
                int code = 0;
                for (int i = 0; i < codeSize; i++, bit++)
                {
                    code |= ((stream[bit >> 3] >> (bit & 7)) & 1) << i;
                }
                if (code == clear)
                {
                    codeSize = minimum + 1;
                    next = end + 1;
                    prev = -1;
                    continue;
                }
                if (code == end) break;

                int sp = 0;
                int cur = code;
                if (code == next && prev >= 0)
                {
                    stack[sp++] = first[prev];
                    cur = prev;
                }
                else if (code > next)
                {
                    return null;
                }

                while (cur >= clear && cur < 4096)
                {
                    if (sp >= 4096) return null;
                    stack[sp++] = suffix[cur];
                    cur = prefix[cur];
                }
                if (cur < 0 || cur >= clear) return null;
                byte firstByte = (byte)cur;
                if (sp >= 4096) return null;
                stack[sp++] = firstByte;

                for (int i = sp - 1; i >= 0 && written < count; i--)
                {
                    outBytes[written++] = (byte)stack[i];
                }

                if (prev >= 0 && next < 4096)
                {
                    prefix[next] = prev;
                    suffix[next] = firstByte;
                    first[next] = first[prev];
                    next++;
                    if (next == (1 << codeSize) && codeSize < 12) codeSize++;
                }
                prev = code;
            }
            return outBytes;
        }

        private static WatermarkResult ScanBitmapPixels(byte[] bytes)
        {
            using (var ms = new MemoryStream(bytes, false))
            using (var img = Image.FromStream(ms, false, false))
            using (var bmp = new Bitmap(img))
            {
                int w = bmp.Width;
                int h = bmp.Height;
                var rect = new Rectangle(0, 0, w, h);
                BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                try
                {
                    int stride = Math.Abs(data.Stride);
                    byte[] raw = new byte[stride * h];
                    if (data.Stride > 0)
                    {
                        Marshal.Copy(data.Scan0, raw, 0, raw.Length);
                    }
                    else
                    {
                        for (int y = 0; y < h; y++)
                        {
                            IntPtr rowPtr = IntPtr.Add(data.Scan0, y * data.Stride);
                            Marshal.Copy(rowPtr, raw, y * stride, stride);
                        }
                    }
                    // Format32bppArgb stores B, G, R, A in memory -> blueOffset = 0.
                    return DetectWatermarkPixels(raw, w, h, stride, 0, 0);
                }
                finally
                {
                    bmp.UnlockBits(data);
                }
            }
        }

        private static string DetectFileFormat(byte[] bytes, string path)
        {
            if (StartsWith(bytes, PngSig)) return "PNG";
            if (bytes.Length >= 6)
            {
                string g = Encoding.ASCII.GetString(bytes, 0, 6);
                if (g == "GIF89a" || g == "GIF87a") return "GIF";
            }
            if (StartsWith(bytes, JxlContainerSig) || (bytes.Length >= 2 && bytes[0] == 0xff && bytes[1] == 0x0a)) return "JPEG XL";
            if (bytes.Length >= 2 && bytes[0] == 0x42 && bytes[1] == 0x4d) return "BMP";
            if (bytes.Length >= 3 && bytes[0] == 0xff && bytes[1] == 0xd8 && bytes[2] == 0xff) return "JPEG";
            if (bytes.Length >= 12 && Encoding.ASCII.GetString(bytes, 0, 4) == "RIFF" && Encoding.ASCII.GetString(bytes, 8, 4) == "WEBP") return "WebP";
            if (bytes.Length >= 4 && ((bytes[0] == 'I' && bytes[1] == 'I') || (bytes[0] == 'M' && bytes[1] == 'M'))) return "TIFF";
            return Path.GetExtension(path).TrimStart('.').ToUpperInvariant();
        }

        public static InspectionReport InspectFile(string path)
        {
            var report = new InspectionReport
            {
                FilePath = path,
                FileName = Path.GetFileName(path),
            };
            try
            {
                byte[] bytes = File.ReadAllBytes(path);
                report.FileSize = bytes.Length;
                report.FileFormat = DetectFileFormat(bytes, path);

                if (report.FileFormat == "PNG")
                {
                    report.Metadata = ReadPngProvenance(bytes);
                    report.Watermark = ScanBitmapPixels(bytes);
                }
                else if (report.FileFormat == "GIF")
                {
                    report.Metadata = ReadGifProvenance(bytes);
                    report.Watermark = ScanGifPixels(bytes);
                }
                else if (report.FileFormat == "JPEG XL")
                {
                    report.Metadata = ReadJxlProvenance(bytes);
                    report.Watermark = new WatermarkResult
                    {
                        Scanned = false,
                        Note = report.Metadata != null
                            ? "Container record verified (pixel scan skipped for JPEG XL)"
                            : "Convert JPEG XL to PNG to also run pixel watermark scan",
                    };
                }
                else if (report.FileFormat == "WebP")
                {
                    report.Watermark = new WatermarkResult
                    {
                        Scanned = false,
                        Note = "WebP pixel decoding is not built in; convert to PNG to scan pixels",
                    };
                }
                else
                {
                    report.Watermark = ScanBitmapPixels(bytes);
                    if (report.FileFormat == "JPEG" && !report.Watermark.Detected)
                    {
                        report.Watermark.Note = "Lossy JPEG re-compression destroys both container metadata and LSB pixel watermarks";
                    }
                }
            }
            catch (Exception ex)
            {
                report.Error = ex.Message;
            }
            return report;
        }
    }

    internal sealed class MainForm : Form
    {
        private readonly ListView listView;
        private readonly TextBox detailsBox;
        private readonly Label statusLabel;
        private readonly List<InspectionReport> reports = new List<InspectionReport>();

        public MainForm(string[] initialPaths)
        {
            Text = "Reframed Image Checker";
            Width = 900;
            Height = 620;
            MinimumSize = new Size(700, 460);
            StartPosition = FormStartPosition.CenterScreen;
            AllowDrop = true;

            var topBar = new FlowLayoutPanel
            {
                Dock = DockStyle.Top,
                Height = 44,
                Padding = new Padding(8, 8, 8, 4),
                WrapContents = false,
            };

            var openBtn = new Button { Text = "Open Images...", AutoSize = true, Padding = new Padding(8, 3, 8, 3) };
            openBtn.Click += (s, e) => PickFiles();

            var folderBtn = new Button { Text = "Check Folder...", AutoSize = true, Padding = new Padding(8, 3, 8, 3) };
            folderBtn.Click += (s, e) => PickFolder();

            var clearBtn = new Button { Text = "Clear", AutoSize = true, Padding = new Padding(8, 3, 8, 3) };
            clearBtn.Click += (s, e) => ClearAll();

            var hintLabel = new Label
            {
                Text = "Drop GIF, PNG, JPEG XL, BMP or JPEG files anywhere onto this window.",
                AutoSize = true,
                Padding = new Padding(10, 7, 0, 0),
                ForeColor = SystemColors.GrayText,
            };

            topBar.Controls.Add(openBtn);
            topBar.Controls.Add(folderBtn);
            topBar.Controls.Add(clearBtn);
            topBar.Controls.Add(hintLabel);

            var split = new SplitContainer
            {
                Dock = DockStyle.Fill,
                Orientation = Orientation.Horizontal,
                SplitterDistance = 300,
                Panel1MinSize = 150,
                Panel2MinSize = 140,
            };

            listView = new ListView
            {
                Dock = DockStyle.Fill,
                View = View.Details,
                FullRowSelect = true,
                GridLines = true,
                MultiSelect = false,
                HideSelection = false,
            };
            listView.Columns.Add("File", 210);
            listView.Columns.Add("Format", 70);
            listView.Columns.Add("Result", 215);
            listView.Columns.Add("Detection Method", 185);
            listView.Columns.Add("Details", 240);
            listView.SelectedIndexChanged += (s, e) => UpdateDetails();

            detailsBox = new TextBox
            {
                Dock = DockStyle.Fill,
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Both,
                Font = new Font("Consolas", 9.5f),
                BackColor = Color.White,
                Text = "Load or drag and drop images/GIFs to inspect hidden Reframed provenance markers.",
            };

            split.Panel1.Controls.Add(listView);
            split.Panel2.Controls.Add(detailsBox);

            statusLabel = new Label
            {
                Dock = DockStyle.Bottom,
                Height = 24,
                Padding = new Padding(8, 4, 8, 4),
                Text = "Ready.",
                BorderStyle = BorderStyle.Fixed3D,
            };

            Controls.Add(split);
            Controls.Add(topBar);
            Controls.Add(statusLabel);

            DragEnter += OnDragEnter;
            DragDrop += OnDragDrop;

            if (initialPaths != null && initialPaths.Length > 0)
            {
                Shown += (s, e) => InspectPaths(initialPaths);
            }
        }

        private void OnDragEnter(object sender, DragEventArgs e)
        {
            if (e.Data != null && e.Data.GetDataPresent(DataFormats.FileDrop))
            {
                e.Effect = DragDropEffects.Copy;
            }
        }

        private void OnDragDrop(object sender, DragEventArgs e)
        {
            if (e.Data == null || !e.Data.GetDataPresent(DataFormats.FileDrop)) return;
            string[] paths = e.Data.GetData(DataFormats.FileDrop) as string[];
            if (paths != null && paths.Length > 0) InspectPaths(paths);
        }

        private void PickFiles()
        {
            using (var dlg = new OpenFileDialog())
            {
                dlg.Title = "Select images or GIFs to inspect";
                dlg.Multiselect = true;
                dlg.Filter = "Images (*.gif;*.png;*.jxl;*.bmp;*.jpg;*.jpeg;*.tif;*.tiff)|*.gif;*.png;*.jxl;*.bmp;*.jpg;*.jpeg;*.tif;*.tiff|All files (*.*)|*.*";
                if (dlg.ShowDialog(this) == DialogResult.OK)
                {
                    InspectPaths(dlg.FileNames);
                }
            }
        }

        private void PickFolder()
        {
            using (var dlg = new FolderBrowserDialog())
            {
                dlg.Description = "Choose a folder of images to scan";
                if (dlg.ShowDialog(this) == DialogResult.OK)
                {
                    InspectPaths(new[] { dlg.SelectedPath });
                }
            }
        }

        private void ClearAll()
        {
            reports.Clear();
            listView.Items.Clear();
            detailsBox.Text = "Load or drag and drop images/GIFs to inspect hidden Reframed provenance markers.";
            statusLabel.Text = "Ready.";
        }

        private static IEnumerable<string> ExpandPaths(IEnumerable<string> paths)
        {
            var exts = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                ".gif", ".png", ".jxl", ".bmp", ".jpg", ".jpeg", ".tif", ".tiff", ".webp"
            };
            foreach (string raw in paths)
            {
                if (File.Exists(raw))
                {
                    yield return raw;
                }
                else if (Directory.Exists(raw))
                {
                    foreach (string file in Directory.GetFiles(raw, "*.*", SearchOption.TopDirectoryOnly))
                    {
                        if (exts.Contains(Path.GetExtension(file))) yield return file;
                    }
                }
            }
        }

        private void InspectPaths(IEnumerable<string> paths)
        {
            Cursor = Cursors.WaitCursor;
            int added = 0;
            int matched = 0;
            try
            {
                listView.BeginUpdate();
                foreach (string file in ExpandPaths(paths))
                {
                    var report = ProvenanceDetector.InspectFile(file);
                    reports.Add(report);
                    var item = new ListViewItem(report.FileName);
                    item.SubItems.Add(report.FileFormat);
                    item.SubItems.Add(report.VerdictLabel);
                    item.SubItems.Add(report.MethodSummary);
                    item.SubItems.Add(report.ShortSummary);
                    item.Tag = report;
                    if (!string.IsNullOrEmpty(report.Error))
                    {
                        item.BackColor = Color.FromArgb(255, 236, 236);
                    }
                    else if (report.IsDetected)
                    {
                        item.BackColor = Color.FromArgb(255, 242, 204);
                        item.Font = new Font(listView.Font, FontStyle.Bold);
                        matched++;
                    }
                    else
                    {
                        item.BackColor = Color.FromArgb(236, 249, 238);
                    }
                    listView.Items.Add(item);
                    added++;
                }
                listView.EndUpdate();
                if (listView.Items.Count > 0 && listView.SelectedItems.Count == 0)
                {
                    listView.Items[listView.Items.Count - 1].Selected = true;
                }
                UpdateDetails();
            }
            finally
            {
                Cursor = Cursors.Default;
            }
            int totalMatched = 0;
            foreach (var r in reports) if (r.IsDetected) totalMatched++;
            statusLabel.Text = string.Format(
                CultureInfo.InvariantCulture,
                "Scanned {0} new file(s) ({1} flagged). Total: {2} file(s), {3} flagged as made with tool.",
                added, matched, reports.Count, totalMatched);
        }

        private void UpdateDetails()
        {
            if (listView.SelectedItems.Count == 0) return;
            var report = listView.SelectedItems[0].Tag as InspectionReport;
            if (report != null) detailsBox.Text = report.BuildDetailedText();
        }
    }

    internal static class Program
    {
        [DllImport("kernel32.dll")]
        private static extern bool AttachConsole(int dwProcessId);

        [STAThread]
        private static int Main(string[] args)
        {
            bool cliMode = false;
            var paths = new List<string>();
            foreach (string arg in args)
            {
                if (arg == "--cli" || arg == "-c") cliMode = true;
                else paths.Add(arg);
            }

            if (cliMode)
            {
                AttachConsole(-1);
                if (paths.Count == 0)
                {
                    Console.WriteLine("Usage: ReframedImageChecker.exe --cli <file1> [file2 ...]");
                    return 2;
                }
                int detectedCount = 0;
                foreach (string path in paths)
                {
                    var report = ProvenanceDetector.InspectFile(path);
                    Console.WriteLine(report.BuildDetailedText());
                    Console.WriteLine(new string('-', 64));
                    if (report.IsDetected) detectedCount++;
                }
                return detectedCount > 0 ? 0 : 1;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm(paths.ToArray()));
            return 0;
        }
    }
}
