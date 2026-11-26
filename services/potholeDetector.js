// Pothole detector based on image analysis (classical computer vision). No trained neural network is used.
//
// What it does with the photo, step by step:
//   1. Shrinks the photo to 480 px wide and reads every pixel (brightness and colour saturation).
//   2. Checks that the lower part of the photo looks like a road: grey, low colour. If not, it says so and stops.
//   3. Finds pixels that are clearly darker than the road around them (a pothole is a shadowed hollow).
//   4. Cleans the result (removes speckle, fills small gaps) and groups touching pixels into regions.
//   5. Keeps only regions that are pothole-shaped (big enough, compact, not a lane-wide shadow, grey not coloured)
//      and gives each one a score from its contrast and how solid it is.
//
// LIMITS (be honest about them): accuracy has not been measured on a labelled pothole dataset. Dark patches such as
// oil stains, puddles in shadow or manhole covers can be reported, and shallow or light-coloured potholes can be missed.
// A trained model (for example a YOLO network) would be more accurate; analyzePhoto() is the single place to replace.
import sharp from "sharp";

const ANALYSIS_WIDTH = 480;
const ROAD_TOP = 0.35; // the top 35% of a photo is mostly sky or horizon

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (n) => Math.round(n * 10) / 10;

// Box blur through an integral image (mean of a (2r+1) window, edges use the pixels that exist).
function boxMean(src, w, h, r) {
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const sum = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      out[y * w + x] = sum / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

// Binary morphology with a square window: mode "min" = erode, "max" = dilate. Separable, so it is fast.
function morph(mask, w, h, r, mode) {
  const pick = mode === "min" ? Math.min : Math.max;
  const start = mode === "min" ? 1 : 0;
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = start;
      for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) v = pick(v, mask[y * w + xx]); else if (mode === "min") v = 0; }
      tmp[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = start;
      for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) v = pick(v, tmp[yy * w + x]); else if (mode === "min") v = 0; }
      out[y * w + x] = v;
    }
  }
  return out;
}

function median(values) {
  const sorted = Float32Array.from(values).sort();
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
}

function iou(a, b) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / (a.w * a.h + b.w * b.h - inter || 1);
}

// Returns { roadFound, note, detections: [{ box: {x, y, width, height} (percent of the photo), confidence }] }
export async function analyzePhoto(buffer) {
  const { data, info } = await sharp(buffer, { failOn: "none" })
    .rotate()
    .resize({ width: ANALYSIS_WIDTH, withoutEnlargement: true })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, n = w * h;
  if (w < 40 || h < 40) return { roadFound: false, note: "The photo is too small to analyse.", detections: [] };

  // 1. brightness and saturation of every pixel
  const gray = new Float32Array(n), sat = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat[i] = mx === 0 ? 0 : (mx - mn) / mx;
  }

  // 2. does the lower part look like a road?
  const top = Math.floor(h * ROAD_TOP);
  const roadGray = [], roadSat = [];
  for (let y = top; y < h; y++) for (let x = 0; x < w; x++) { roadGray.push(gray[y * w + x]); roadSat.push(sat[y * w + x]); }
  const medGray = median(roadGray), medSat = median(roadSat);
  const greyShare = roadSat.filter((s) => s < 0.3).length / roadSat.length;
  if (greyShare < 0.6 || medSat > 0.3 || medGray < 30 || medGray > 220) {
    return { roadFound: false, note: "This photo does not look like a road surface (the lower part is too colourful, too dark or too bright). Upload a photo of the road.", detections: [] };
  }

  // 3. pixels clearly darker than the road around them
  // the sky and horizon are replaced by the road's typical brightness so they do not distort the local background
  const flat = Float32Array.from(gray);
  for (let i = 0; i < top * w; i++) flat[i] = medGray;
  const smooth = boxMean(flat, w, h, 2);
  const background = boxMean(flat, w, h, Math.round(w * 0.16));
  let mask = new Uint8Array(n);
  for (let y = top; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const drop = background[i] - smooth[i];
      if (drop > Math.max(22, background[i] * 0.22) && smooth[i] < background[i] * 0.8 && sat[i] < 0.4) mask[i] = 1;
    }
  }

  // 4. clean up: remove speckle, then close small gaps
  mask = morph(morph(mask, w, h, 2, "min"), w, h, 2, "max");
  mask = morph(morph(mask, w, h, 4, "max"), w, h, 4, "min");

  // 5. group touching pixels into regions
  const label = new Int32Array(n);
  const stack = new Int32Array(n);
  const regions = [];
  for (let start = 0; start < n; start++) {
    if (!mask[start] || label[start]) continue;
    const id = regions.length + 1;
    let sp = 0, area = 0, minx = w, maxx = 0, miny = h, maxy = 0, sumDrop = 0, sumSat = 0, sumGray = 0;
    stack[sp++] = start; label[start] = id;
    while (sp) {
      const i = stack[--sp];
      const x = i % w, y = (i - x) / w;
      area++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
      sumDrop += background[i] - smooth[i]; sumSat += sat[i]; sumGray += gray[i];
      if (x > 0 && mask[i - 1] && !label[i - 1]) { label[i - 1] = id; stack[sp++] = i - 1; }
      if (x < w - 1 && mask[i + 1] && !label[i + 1]) { label[i + 1] = id; stack[sp++] = i + 1; }
      if (y > 0 && mask[i - w] && !label[i - w]) { label[i - w] = id; stack[sp++] = i - w; }
      if (y < h - 1 && mask[i + w] && !label[i + w]) { label[i + w] = id; stack[sp++] = i + w; }
    }
    regions.push({ id, area, minx, maxx, miny, maxy, meanDrop: sumDrop / area, meanSat: sumSat / area, meanGray: sumGray / area });
  }

  // 6. keep the regions that look like potholes
  const roadArea = w * (h - top);
  const kept = [];
  for (const r of regions) {
    const bw = r.maxx - r.minx + 1, bh = r.maxy - r.miny + 1;
    const areaShare = r.area / roadArea;
    const fill = r.area / (bw * bh);
    const aspect = bw / bh;
    const touchesBothSides = r.minx <= 1 && r.maxx >= w - 2;
    if (areaShare < 0.006 || areaShare > 0.35) continue; // too small (speckle) or too big (shadow, not a pothole)
    if (bw / w < 0.05 || bw / w > 0.75) continue;
    if (fill < 0.4 || aspect < 0.5 || aspect > 7) continue; // must be a compact blob, not a thin streak
    if (r.miny <= top + 2) continue; // cut off by the horizon line, not a pothole on the road
    if (touchesBothSides) continue; // a shadow across the whole road
    if (r.meanSat > 0.35) continue; // potholes are grey or brown, not coloured
    if (r.meanDrop < Math.max(28, 0.22 * r.meanGray)) continue; // not dark enough compared with the road
    const contrast = r.meanDrop / (r.meanDrop + r.meanGray);
    kept.push({ x: r.minx, y: r.miny, w: bw, h: bh, area: r.area, score: clamp(48 + contrast * 70 + fill * 20, 55, 97) });
  }

  // 7. merge overlapping boxes, keep the five biggest
  kept.sort((a, b) => b.area - a.area);
  const merged = [];
  for (const k of kept) {
    const same = merged.find((m) => iou(m, k) > 0.25);
    if (same) { const x1 = Math.min(same.x, k.x), y1 = Math.min(same.y, k.y), x2 = Math.max(same.x + same.w, k.x + k.w), y2 = Math.max(same.y + same.h, k.y + k.h); Object.assign(same, { x: x1, y: y1, w: x2 - x1, h: y2 - y1, score: Math.max(same.score, k.score) }); }
    else merged.push({ ...k });
  }
  const detections = merged.slice(0, 5).map((m) => ({
    box: { x: round1((m.x / w) * 100), y: round1((m.y / h) * 100), width: round1((m.w / w) * 100), height: round1((m.h / h) * 100) },
    confidence: round1(m.score),
  }));
  return {
    roadFound: true,
    note: detections.length ? "" : "A road surface was found, but no pothole-like dark patch was detected.",
    detections,
  };
}
