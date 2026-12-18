/**
 * 衣物智能抠图去背景、图片同源代理与色卡提取工具库
 *
 * 两级抠图策略：
 *  1. AI 语义分割（@imgly/background-removal / ISNet）：适合日常杂乱背景随手拍
 *  2. 快速边缘去纯色底（纯本地 Canvas BFS + 羽化）：零网络依赖、<100ms，适合浅色/棚拍/纯色背景，
 *     并在 AI 模型权重受网络影响超时或失败时自动无缝降级。
 */

const API_BASE = import.meta.env.VITE_API_BASE || "/api";

/** 把外链图片（如 OSS）转为后端同源代理地址，避免 Canvas 读取像素时跨域污染 */
export function proxyImageUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith("blob:") || url.startsWith("data:") || url.startsWith("/")) {
    return url;
  }
  return `${API_BASE}/v1/upload/proxy?url=${encodeURIComponent(url)}`;
}

/** 加载可供 Canvas 安全读写的图片对象 */
export function loadImageForCanvas(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片加载失败"));
    img.src = proxyImageUrl(url);
  });
}

/** 裁掉四周多余透明边距并保留 4% 呼吸留白，让抠图结果在衣橱卡片与拼贴画布上比例更紧致 */
async function trimTransparentBlob(blob: Blob): Promise<Blob> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("读取抠图结果失败"));
      el.src = objUrl;
    });

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return blob;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0);

    const { data } = ctx.getImageData(0, 0, w, h);
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[row + x * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    // 如果整张图几乎全空或没有裁剪空间，返回原图
    if (maxX <= minX || maxY <= minY) return blob;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const pad = Math.round(Math.max(bw, bh) * 0.04);

    const out = document.createElement("canvas");
    out.width = bw + pad * 2;
    out.height = bh + pad * 2;
    const octx = out.getContext("2d");
    if (!octx) return blob;
    octx.drawImage(canvas, minX, minY, bw, bh, pad, pad, bw, bh);

    return await new Promise<Blob>((resolve) => {
      out.toBlob((b) => resolve(b ?? blob), "image/png", 0.95);
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * 纯本地快速去纯色背景（自适应阈值 + 边缘梯度防穿透 BFS + 羽化）
 * 零网络下载、毫秒级响应；对白底白衣等低对比度衣物自动收紧容差并设安全防穿透保护，
 * 避免白色裤子/浅色上衣被误删。
 */
export async function removeSolidBackground(
  source: File | Blob | string,
  tolerance?: number
): Promise<Blob> {
  const img =
    typeof source === "string"
      ? await loadImageForCanvas(source)
      : await new Promise<HTMLImageElement>((resolve, reject) => {
          const url = URL.createObjectURL(source);
          const el = new Image();
          el.onload = () => {
            URL.revokeObjectURL(url);
            resolve(el);
          };
          el.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("图片解码失败"));
          };
          el.src = url;
        });

  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("浏览器不支持 Canvas 2D");
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;

  // 采样四边 12 个点估算背景主色与背景均匀度
  const sampleCoords: [number, number][] = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w * 0.25), 2],
    [Math.floor(w * 0.5), 2],
    [Math.floor(w * 0.75), 2],
    [Math.floor(w * 0.25), h - 3],
    [Math.floor(w * 0.5), h - 3],
    [Math.floor(w * 0.75), h - 3],
    [2, Math.floor(h / 2)],
    [w - 3, Math.floor(h / 2)],
  ];
  const samples: [number, number, number][] = [];
  for (const [sx, sy] of sampleCoords) {
    const cx = Math.max(0, Math.min(w - 1, sx));
    const cy = Math.max(0, Math.min(h - 1, sy));
    const idx = (cy * w + cx) * 4;
    if (d[idx + 3] > 200) {
      samples.push([d[idx], d[idx + 1], d[idx + 2]]);
    }
  }
  if (samples.length === 0) {
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("导出 PNG 失败"))),
        "image/png"
      );
    });
  }

  // 取中位数作为背景基准色，抗边角单点杂物干扰
  const median = (arr: number[]) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const bgR = median(samples.map((s) => s[0]));
  const bgG = median(samples.map((s) => s[1]));
  const bgB = median(samples.map((s) => s[2]));
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

  const avgBorderDev =
    samples.reduce(
      (acc, s) =>
        acc +
        Math.sqrt(
          ((s[0] - bgR) ** 2 + (s[1] - bgG) ** 2 + (s[2] - bgB) ** 2) / 3
        ),
      0
    ) / samples.length;

  // 纯白/浅灰棚拍底自动采用紧致容差（防止白衣白裤被穿透），有渐变背景时适当放宽
  const initialTol =
    tolerance ??
    (bgLum > 225 && avgBorderDev < 8
      ? 13
      : Math.min(28, Math.max(15, Math.round(14 + avgBorderDev * 1.4))));

  const total = w * h;

  const runFloodFill = (tol: number, stepLimit: number) => {
    const visited = new Uint8Array(total);
    const bgMask = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    let bgCount = 0;

    const hardDistSq = tol * tol * 3;
    const stepLimitSq = stepLimit * stepLimit * 3;

    const bgDistSq = (idx4: number) => {
      const dr = d[idx4] - bgR;
      const dg = d[idx4 + 1] - bgG;
      const db = d[idx4 + 2] - bgB;
      return dr * dr + dg * dg + db * db;
    };

    const seedBorder = (x: number, y: number) => {
      const pos = y * w + x;
      if (visited[pos]) return;
      visited[pos] = 1;
      const idx4 = pos * 4;
      if (d[idx4 + 3] < 24 || bgDistSq(idx4) <= hardDistSq) {
        bgMask[pos] = 1;
        bgCount++;
        queue[tail++] = pos;
      }
    };

    const trySpread = (fromIdx4: number, nx: number, ny: number) => {
      const npos = ny * w + nx;
      if (visited[npos]) return;
      const nidx4 = npos * 4;
      if (d[nidx4 + 3] < 24) {
        visited[npos] = 1;
        bgMask[npos] = 1;
        bgCount++;
        queue[tail++] = npos;
        return;
      }
      // 局部梯度边缘保护：跨过清晰衣物轮廓线时不穿透
      const sr = d[nidx4] - d[fromIdx4];
      const sg = d[nidx4 + 1] - d[fromIdx4 + 1];
      const sb = d[nidx4 + 2] - d[fromIdx4 + 2];
      if (sr * sr + sg * sg + sb * sb > stepLimitSq) return;

      if (bgDistSq(nidx4) <= hardDistSq) {
        visited[npos] = 1;
        bgMask[npos] = 1;
        bgCount++;
        queue[tail++] = npos;
      }
    };

    for (let x = 0; x < w; x++) {
      seedBorder(x, 0);
      seedBorder(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      seedBorder(0, y);
      seedBorder(w - 1, y);
    }

    while (head < tail) {
      const pos = queue[head++];
      const x = pos % w;
      const y = (pos - x) / w;
      const idx4 = pos * 4;
      if (x > 0) trySpread(idx4, x - 1, y);
      if (x + 1 < w) trySpread(idx4, x + 1, y);
      if (y > 0) trySpread(idx4, x, y - 1);
      if (y + 1 < h) trySpread(idx4, x, y + 1);
    }

    return { bgMask, bgCount, hardDistSq };
  };

  let tolUsed = initialTol;
  let result = runFloodFill(tolUsed, Math.max(9, Math.round(tolUsed * 0.8)));

  // 防误删保护：若超过 84% 像素被判为背景（典型如白底白裤穿透），自动用更严格容差重跑
  if (result.bgCount / total > 0.84 && tolUsed > 6) {
    tolUsed = 6;
    result = runFloodFill(tolUsed, 5);
  }

  const { bgMask, hardDistSq } = result;
  const softDistSq = (tolUsed + 12) * (tolUsed + 12) * 3;

  for (let i = 0; i < total; i++) {
    const idx4 = i * 4;
    if (bgMask[i]) {
      d[idx4 + 3] = 0;
    } else {
      const x = i % w;
      const y = (i - x) / w;
      const touchesBg =
        (x > 0 && bgMask[i - 1]) ||
        (x + 1 < w && bgMask[i + 1]) ||
        (y > 0 && bgMask[i - w]) ||
        (y + 1 < h && bgMask[i + w]);
      if (touchesBg) {
        const dr = d[idx4] - bgR;
        const dg = d[idx4 + 1] - bgG;
        const db = d[idx4 + 2] - bgB;
        const distSq = dr * dr + dg * dg + db * db;
        if (distSq < softDistSq) {
          const ratio = Math.max(
            0,
            (distSq - hardDistSq) / Math.max(1, softDistSq - hardDistSq)
          );
          d[idx4 + 3] = Math.round(d[idx4 + 3] * Math.min(1, ratio));
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("导出透明 PNG 失败"))),
      "image/png",
      0.95
    );
  });
  return trimTransparentBlob(rawBlob);
}

export interface CutoutResult {
  file: File;
  blob: Blob;
  engine: "ai" | "fast" | "fallback";
}

/**
 * 衣物一键抠图去背景入口
 * - mode === "ai"：优先使用浏览器端 ISNet 神经网络语义抠图，失败/超时自动无缝降级为快速去底
 * - mode === "fast"：直接使用毫秒级本地去纯色底
 */
export async function removeImageBackground(
  source: File | Blob | string,
  options?: {
    mode?: "ai" | "fast";
    fileName?: string;
    onProgress?: (percent: number, stage: string) => void;
  }
): Promise<CutoutResult> {
  const mode = options?.mode ?? "ai";
  const baseName = (options?.fileName || "garment").replace(/\.[^.]+$/, "");
  const outName = `${baseName}-cutout.png`;

  if (mode === "fast") {
    options?.onProgress?.(40, "正在快速去除纯色背景…");
    const blob = await removeSolidBackground(source);
    options?.onProgress?.(100, "抠图完成");
    return {
      file: new File([blob], outName, { type: "image/png" }),
      blob,
      engine: "fast",
    };
  }

  try {
    options?.onProgress?.(8, "正在准备 AI 抠图模型…");
    const input =
      typeof source === "string" ? proxyImageUrl(source) : source;

    const { removeBackground } = await import("@imgly/background-removal");

    // 45 秒超时保护：防止国内网络拉取 CDN 模型权重卡死
    const aiBlob = await Promise.race<Blob>([
      removeBackground(input, {
        model: "isnet_fp16",
        output: { format: "image/png", quality: 0.92 },
        progress: (key: string, current: number, total: number) => {
          if (!total) return;
          const pct = Math.min(95, Math.max(10, Math.round((current / total) * 100)));
          const stage = key.includes("fetch")
            ? `首次加载 AI 抠图模型 ${pct}%`
            : `AI 正在精细分离衣物边缘 ${pct}%`;
          options?.onProgress?.(pct, stage);
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("AI 抠图模型加载超时")), 45_000)
      ),
    ]);

    options?.onProgress?.(96, "正在裁剪透明边距…");
    const trimmed = await trimTransparentBlob(aiBlob);
    options?.onProgress?.(100, "AI 抠图完成");

    return {
      file: new File([trimmed], outName, { type: "image/png" }),
      blob: trimmed,
      engine: "ai",
    };
  } catch {
    // 神经网络权重下载受阻或浏览器 WebAssembly 异常时，无缝降级为本地快速去底
    options?.onProgress?.(75, "AI 模型加载受限，已自动切换快速去底…");
    const fallbackBlob = await removeSolidBackground(source);
    options?.onProgress?.(100, "去背景完成");
    return {
      file: new File([fallbackBlob], outName, { type: "image/png" }),
      blob: fallbackBlob,
      engine: "fallback",
    };
  }
}

/**
 * 从一组穿搭单品图片中自动提取最具代表性的 4~5 个穿搭主色调（用于杂志画布色卡）
 */
export async function extractOutfitPalette(
  imageUrls: string[],
  maxColors = 5
): Promise<string[]> {
  const buckets = new Map<string, { r: number; g: number; b: number; count: number; sat: number }>();

  for (const url of imageUrls.slice(0, 6)) {
    try {
      const img = await loadImageForCanvas(url);
      const size = 48;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) continue;
      ctx.drawImage(img, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 180) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // 跳过极亮纯白背景噪点
        if (r > 246 && g > 246 && b > 246) continue;

        const qr = Math.round(r / 24) * 24;
        const qg = Math.round(g / 24) * 24;
        const qb = Math.round(b / 24) * 24;
        const key = `${qr},${qg},${qb}`;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;

        const existing = buckets.get(key);
        if (existing) {
          existing.r += r;
          existing.g += g;
          existing.b += b;
          existing.count += 1;
          existing.sat += sat;
        } else {
          buckets.set(key, { r, g, b, count: 1, sat });
        }
      }
    } catch {
      // 单张读取失败不影响其余取色
    }
  }

  const sorted = Array.from(buckets.values())
    .map((b) => ({
      r: Math.round(b.r / b.count),
      g: Math.round(b.g / b.count),
      b: Math.round(b.b / b.count),
      score: b.count * (1 + (b.sat / b.count) * 0.6),
    }))
    .sort((a, b) => b.score - a.score);

  const picked: { r: number; g: number; b: number }[] = [];
  for (const c of sorted) {
    const tooClose = picked.some((p) => {
      const dr = p.r - c.r;
      const dg = p.g - c.g;
      const db = p.b - c.b;
      return dr * dr + dg * dg + db * db < 1600;
    });
    if (!tooClose) {
      picked.push(c);
      if (picked.length >= maxColors) break;
    }
  }

  if (picked.length === 0) {
    return ["#171717", "#737373", "#d4d4d4", "#f5f5f5"];
  }

  return picked.map(
    ({ r, g, b }) =>
      `#${[r, g, b].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0")).join("")}`
  );
}
