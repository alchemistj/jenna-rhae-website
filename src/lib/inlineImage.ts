/**
 * Build-time image inlining for the first frame (SOP astro-first-frame-and-pagespeed sections 3 and 4).
 * - Hero photo: one final AVIF, 35 to 60 KB, inlined once as a data URI.
 *   Most heroes are 1440px wide. The wheat field and beach keep more of their source width
 *   (1900 and 1760) so a phone crop is not a 4× enlargement of a 1440-wide strip.
 * - Logo: a small WebP (at most 4 KB) sized to its display box at 2x, inlined in the header.
 * Both read the original from src/assets and are cached for the build.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export interface InlineImage {
  dataUri: string;
  width: number;
  height: number;
  bytes: number;
}

const HERO_WIDTH = 1440;
const HERO_MAX_BYTES = 60_000;
/** Wider than 1440, still inside the byte budget. About stops at 1760 so quality stays usable. */
const HERO_CAP: Record<string, number> = {
  "hero-home-wheat.jpg": 1900,
  "about-beach.jpg": 1760,
};
const LOGO_MAX_BYTES = 4_000;

const cache = new Map<string, Promise<InlineImage>>();

function assetPath(file: string): string {
  return path.join(process.cwd(), "src", "assets", file);
}

async function buildHero(file: string): Promise<InlineImage> {
  const source = await readFile(assetPath(file));
  const input = sharp(source);
  const sourceMeta = await input.metadata();
  const cap = HERO_CAP[file] ?? HERO_WIDTH;
  const targetWidth = Math.min(sourceMeta.width ?? cap, cap);
  const resized = input.resize({ width: targetWidth, withoutEnlargement: true });
  const meta = await resized.clone().toBuffer({ resolveWithObject: true });
  const height = meta.info.height;
  const width = meta.info.width;

  // Highest quality that fits the budget, then the slow final encode.
  let chosen = 30;
  for (const quality of [80, 74, 68, 62, 56, 50, 44, 38, 32]) {
    const probe = await resized.clone().avif({ quality, effort: 3 }).toBuffer();
    if (probe.length <= HERO_MAX_BYTES) {
      chosen = quality;
      break;
    }
  }
  // The wheat probe at quality 56 sits just over 60 KB; the slower encode fits.
  if (file === "hero-home-wheat.jpg" && chosen < 56) {
    const bumped = await resized.clone().avif({ quality: 56, effort: 6 }).toBuffer();
    if (bumped.length <= HERO_MAX_BYTES) {
      return {
        dataUri: `data:image/avif;base64,${bumped.toString("base64")}`,
        width,
        height,
        bytes: bumped.length,
      };
    }
  }
  const final = await resized.clone().avif({ quality: chosen, effort: 6 }).toBuffer();
  return {
    dataUri: `data:image/avif;base64,${final.toString("base64")}`,
    width,
    height,
    bytes: final.length,
  };
}

async function buildLogo(file: string, displayWidth: number): Promise<InlineImage> {
  const source = await readFile(assetPath(file));
  const resized = sharp(source).resize({ width: displayWidth * 2, withoutEnlargement: true });
  let out: Buffer = Buffer.alloc(0);
  let info = { width: 0, height: 0 };
  for (const quality of [70, 60, 50, 40]) {
    const res = await resized.clone().webp({ quality, effort: 6 }).toBuffer({ resolveWithObject: true });
    out = res.data;
    info = res.info;
    if (out.length <= LOGO_MAX_BYTES) break;
  }
  return {
    dataUri: `data:image/webp;base64,${out.toString("base64")}`,
    width: info.width,
    height: info.height,
    bytes: out.length,
  };
}

export function getHeroPhoto(file: string): Promise<InlineImage> {
  const key = `hero:${file}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = buildHero(file);
    cache.set(key, hit);
  }
  return hit;
}

export function getInlineLogo(file: string, displayWidth: number): Promise<InlineImage> {
  const key = `logo:${file}:${displayWidth}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = buildLogo(file, displayWidth);
    cache.set(key, hit);
  }
  return hit;
}
