import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface VideoProbeMeta {
  ok: boolean;
  codec: string | null;
  pixFmt: string | null;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  needsNormalization: boolean;
  error?: string;
}

const TOOL_CHECK_CACHE: { checked: boolean; ffmpeg: boolean; ffprobe: boolean } = {
  checked: false,
  ffmpeg: false,
  ffprobe: false,
};

export async function detectMediaTools(): Promise<{ ffmpeg: boolean; ffprobe: boolean }> {
  if (TOOL_CHECK_CACHE.checked) {
    return { ffmpeg: TOOL_CHECK_CACHE.ffmpeg, ffprobe: TOOL_CHECK_CACHE.ffprobe };
  }
  const checkBin = async (bin: string) => {
    try {
      await execFileAsync(bin, ['-version'], { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  };
  const [ffmpeg, ffprobe] = await Promise.all([checkBin('ffmpeg'), checkBin('ffprobe')]);
  TOOL_CHECK_CACHE.checked = true;
  TOOL_CHECK_CACHE.ffmpeg = ffmpeg;
  TOOL_CHECK_CACHE.ffprobe = ffprobe;
  return { ffmpeg, ffprobe };
}

function readHeaderBytes(filePath: string, length = 32): Buffer | null {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors
      }
    }
  }
}

/**
 * Verifies real binary magic bytes for uploaded photos (JPEG, PNG, WebP)
 * so renamed executables or HTML/SVG files are immediately rejected.
 */
export function verifyImageMagicBytes(filePath: string): boolean {
  const header = readHeaderBytes(filePath, 16);
  if (!header || header.length < 12) return false;

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return true;
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

/**
 * Verifies real binary magic bytes for uploaded video clips (MP4, MOV, WebM).
 */
export function verifyVideoMagicBytes(filePath: string): boolean {
  const header = readHeaderBytes(filePath, 32);
  if (!header || header.length < 12) return false;

  // MP4 / MOV ISO BMFF: offset 4..8 is 'ftyp', 'moov', 'mdat', 'wide', 'free', 'skip', 'uuid', 'pnot', or 'qt  '
  const boxType = header.subarray(4, 8).toString('ascii');
  if (
    boxType === 'ftyp' ||
    boxType === 'moov' ||
    boxType === 'mdat' ||
    boxType === 'wide' ||
    boxType === 'free' ||
    boxType === 'skip' ||
    boxType === 'uuid' ||
    boxType === 'pnot' ||
    boxType === 'qt  '
  ) {
    return true;
  }

  // WebM / Matroska EBML: 1A 45 DF A3
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return true;
  }

  return false;
}

function parseFrameRate(raw?: string): number {
  if (!raw || typeof raw !== 'string') return 24;
  const parts = raw.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return Math.round((num / den) * 100) / 100;
    }
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : 24;
}

/**
 * Safely probes video metadata via ffprobe (array args, zero shell interpolation).
 * Detects non-H.264/HEVC codecs, non-yuv420p pixel formats, and oversized >1080p clips
 * that could otherwise crash or distort AI V2V renders.
 */
export async function probeVideoFile(filePath: string): Promise<VideoProbeMeta> {
  const tools = await detectMediaTools();
  if (!tools.ffprobe) {
    return {
      ok: true,
      codec: null,
      pixFmt: null,
      width: 0,
      height: 0,
      fps: 24,
      durationSec: 5,
      needsNormalization: false,
    };
  }

  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=codec_name,pix_fmt,width,height,r_frame_rate,duration',
        '-show_entries',
        'format=duration',
        '-of',
        'json',
        filePath,
      ],
      { timeout: 10000, maxBuffer: 512 * 1024 }
    );

    const parsed = JSON.parse(stdout || '{}') as {
      streams?: Array<{
        codec_name?: string;
        pix_fmt?: string;
        width?: number;
        height?: number;
        r_frame_rate?: string;
        duration?: string;
      }>;
      format?: { duration?: string };
    };

    const stream = parsed.streams?.[0];
    if (!stream) {
      return {
        ok: false,
        codec: null,
        pixFmt: null,
        width: 0,
        height: 0,
        fps: 0,
        durationSec: 0,
        needsNormalization: false,
        error: 'No readable video stream found inside uploaded file.',
      };
    }

    const codec = (stream.codec_name || '').toLowerCase() || null;
    const pixFmt = (stream.pix_fmt || '').toLowerCase() || null;
    const width = Number(stream.width || 0);
    const height = Number(stream.height || 0);
    const fps = parseFrameRate(stream.r_frame_rate);
    const streamDur = Number(stream.duration);
    const formatDur = Number(parsed.format?.duration);
    const durationRaw =
      Number.isFinite(streamDur) && streamDur > 0
        ? streamDur
        : Number.isFinite(formatDur) && formatDur > 0
        ? formatDur
        : 0;
    const durationSec = durationRaw > 0 ? Math.round(durationRaw * 100) / 100 : 0;

    if (width <= 0 || height <= 0 || (durationSec > 0 && durationSec <= 0.3)) {
      return {
        ok: false,
        codec,
        pixFmt,
        width,
        height,
        fps,
        durationSec,
        needsNormalization: false,
        error: 'Uploaded video appears empty or shorter than 1 second.',
      };
    }

    if (durationSec > 60) {
      return {
        ok: false,
        codec,
        pixFmt,
        width,
        height,
        fps,
        durationSec,
        needsNormalization: false,
        error: 'Video clip must be 60 seconds or shorter for reliable AI rendering.',
      };
    }

    const ext = path.extname(filePath).toLowerCase();
    const maxDim = Math.max(width, height);
    const needsNormalization =
      ext !== '.mp4' ||
      codec !== 'h264' ||
      pixFmt !== 'yuv420p' ||
      maxDim > 1280 ||
      fps > 30.5;

    return {
      ok: true,
      codec,
      pixFmt,
      width,
      height,
      fps,
      durationSec,
      needsNormalization,
    };
  } catch {
    return {
      ok: false,
      codec: null,
      pixFmt: null,
      width: 0,
      height: 0,
      fps: 0,
      durationSec: 0,
      needsNormalization: false,
      error: 'Unable to read uploaded video file. Re-export as H.264 MP4 and try again.',
    };
  }
}

/**
 * Normalizes HEVC/.mov/WebM/oversized/long clips into Higgsfield-ready H.264 yuv420p +faststart MP4
 * capped at 1280px max edge, 24/30fps, and strictly <= maxDurationSec (default 10s).
 * Returns the resulting absolute file path and whether it was trimmed to maxDurationSec.
 */
export async function normalizeVideoForRender(
  inputPath: string,
  meta: VideoProbeMeta,
  maxDurationSec = 10
): Promise<{
  filePath: string;
  fileName: string;
  normalized: boolean;
  trimmed: boolean;
  finalDurationSec: number;
}> {
  const originalName = path.basename(inputPath);
  const needsTrim = meta.durationSec > maxDurationSec + 0.05;
  if (!meta.needsNormalization && !needsTrim) {
    return {
      filePath: inputPath,
      fileName: originalName,
      normalized: false,
      trimmed: false,
      finalDurationSec: meta.durationSec,
    };
  }

  const tools = await detectMediaTools();
  if (!tools.ffmpeg) {
    return {
      filePath: inputPath,
      fileName: originalName,
      normalized: false,
      trimmed: false,
      finalDurationSec: meta.durationSec,
    };
  }

  const dir = path.dirname(inputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));
  const outputName = `${baseName}_norm.mp4`;
  const outputPath = path.join(dir, outputName);

  // Fast 0.2s stream-copy trim when input is already H.264 yuv420p MP4 within bounds
  if (!meta.needsNormalization && needsTrim) {
    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          inputPath,
          '-t',
          String(Math.max(1, Math.round(maxDurationSec))),
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          outputPath,
        ],
        { timeout: 15000, maxBuffer: 512 * 1024 }
      );
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1024) {
        safeUnlink(inputPath);
        return {
          filePath: outputPath,
          fileName: outputName,
          normalized: true,
          trimmed: true,
          finalDurationSec: Math.round(Math.min(meta.durationSec, maxDurationSec) * 100) / 100,
        };
      }
    } catch {
      safeUnlink(outputPath);
    }
  }

  // Target portrait 720x1280 or landscape 1280x720 max bounds while preserving exact aspect ratio & even dims
  const scaleFilter =
    meta.height >= meta.width
      ? 'scale=w=min(720\\,iw):h=-2:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2'
      : 'scale=w=min(1280\\,iw):h=-2:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2';
  const targetFps = meta.fps >= 28 ? '30' : '24';

  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        inputPath,
        '-t',
        String(Math.max(1, Math.round(maxDurationSec))),
        '-vf',
        scaleFilter,
        '-r',
        targetFps,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        outputPath,
      ],
      { timeout: 45000, maxBuffer: 1024 * 1024 }
    );

    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1024) {
      safeUnlink(inputPath);
      const finalDurationSec = needsTrim
        ? Math.min(meta.durationSec, maxDurationSec)
        : meta.durationSec;
      return {
        filePath: outputPath,
        fileName: outputName,
        normalized: true,
        trimmed: needsTrim,
        finalDurationSec: Math.round(finalDurationSec * 100) / 100,
      };
    }
  } catch {
    safeUnlink(outputPath);
  }

  return {
    filePath: inputPath,
    fileName: originalName,
    normalized: false,
    trimmed: false,
    finalDurationSec: meta.durationSec,
  };
}

export function safeUnlink(targetPath?: string | null): void {
  if (!targetPath) return;
  try {
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  } catch {
    // Non-fatal cleanup error
  }
}

/**
 * Computes optimal WaveSpeed duration parameter from probed source duration.
 * Matches RideFX examples (5s police chase, 9-17s clips capped cleanly to 5s or 10s).
 */
export function resolveOptimalRenderDuration(durationSec?: number | null): 5 | 10 {
  if (typeof durationSec !== 'number' || !Number.isFinite(durationSec)) {
    return 5;
  }
  return durationSec >= 7.5 ? 10 : 5;
}
