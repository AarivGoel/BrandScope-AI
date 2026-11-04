const sharp = require('sharp');

// ─── K-MEANS COLOR CLUSTERING (matches notebook's extract_color_palette) ─────

function kmeansCluster(pixels, k = 5, maxIter = 20) {
  // pixels: Float64Array of [R,G,B, R,G,B, ...]
  const n = pixels.length / 3;
  if (n === 0) return new Float64Array(k * 3);

  // Initialize centroids by picking evenly-spaced pixels
  const centroids = new Float64Array(k * 3);
  for (let c = 0; c < k; c++) {
    const idx = Math.floor((c / k) * n) * 3;
    centroids[c * 3]     = pixels[idx];
    centroids[c * 3 + 1] = pixels[idx + 1];
    centroids[c * 3 + 2] = pixels[idx + 2];
  }

  const assignments = new Int32Array(n);

  for (let iter = 0; iter < maxIter; iter++) {
    // Assign each pixel to nearest centroid
    for (let i = 0; i < n; i++) {
      const r = pixels[i * 3], g = pixels[i * 3 + 1], b = pixels[i * 3 + 2];
      let bestC = 0, bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const dr = r - centroids[c * 3];
        const dg = g - centroids[c * 3 + 1];
        const db = b - centroids[c * 3 + 2];
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) { bestDist = dist; bestC = c; }
      }
      assignments[i] = bestC;
    }

    // Recompute centroids
    const sums = new Float64Array(k * 3);
    const counts = new Int32Array(k);
    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      sums[c * 3]     += pixels[i * 3];
      sums[c * 3 + 1] += pixels[i * 3 + 1];
      sums[c * 3 + 2] += pixels[i * 3 + 2];
      counts[c]++;
    }
    let converged = true;
    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        const newR = sums[c * 3] / counts[c];
        const newG = sums[c * 3 + 1] / counts[c];
        const newB = sums[c * 3 + 2] / counts[c];
        if (Math.abs(newR - centroids[c * 3]) > 0.5 ||
            Math.abs(newG - centroids[c * 3 + 1]) > 0.5 ||
            Math.abs(newB - centroids[c * 3 + 2]) > 0.5) {
          converged = false;
        }
        centroids[c * 3]     = newR;
        centroids[c * 3 + 1] = newG;
        centroids[c * 3 + 2] = newB;
      }
    }
    if (converged) break;
  }

  return centroids; // flatten() equivalent — 15 values
}

// ─── FEATURE EXTRACTION (mirrors notebook exactly) ─────────────────────────

async function extractColorPalette(imageBuffer, k = 5) {
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha()
    .resize(150, 150, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sub-sample for performance (every 4th pixel)
  const totalPixels = info.width * info.height;
  const sampled = new Float64Array(Math.floor(totalPixels / 4) * 3);
  let j = 0;
  for (let i = 0; i < totalPixels; i += 4) {
    sampled[j++] = data[i * 3];
    sampled[j++] = data[i * 3 + 1];
    sampled[j++] = data[i * 3 + 2];
  }

  const centroids = kmeansCluster(sampled.subarray(0, j), k);
  return Array.from(centroids); // 15 values
}

async function extractBackgroundColor(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha()
    .resize(200, 200, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width, h = info.height;
  const borderSize = Math.max(5, Math.floor(Math.min(w, h) * 0.05));
  const borderPixels = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y < borderSize || y >= h - borderSize || x < borderSize || x >= w - borderSize) {
        const idx = (y * w + x) * 3;
        borderPixels.push(data[idx], data[idx + 1], data[idx + 2]);
      }
    }
  }

  const n = borderPixels.length / 3;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < n; i++) {
    r += borderPixels[i * 3];
    g += borderPixels[i * 3 + 1];
    b += borderPixels[i * 3 + 2];
  }
  return [r / n, g / n, b / n];
}

async function extractTextFeatures(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha()
    .greyscale()
    .resize(200, 200, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width, h = info.height;
  const totalArea = w * h;

  // Sobel edge detection to find high-contrast text regions
  const edges = new Float32Array(totalArea);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const gx = -data[(y-1)*w+(x-1)] + data[(y-1)*w+(x+1)]
                -2*data[y*w+(x-1)] + 2*data[y*w+(x+1)]
                -data[(y+1)*w+(x-1)] + data[(y+1)*w+(x+1)];
      const gy = -data[(y-1)*w+(x-1)] - 2*data[(y-1)*w+x] - data[(y-1)*w+(x+1)]
                +data[(y+1)*w+(x-1)] + 2*data[(y+1)*w+x] + data[(y+1)*w+(x+1)];
      edges[idx] = Math.sqrt(gx * gx + gy * gy);
    }
  }

  // Threshold to find text-like regions (high edge magnitude)
  let maxEdge = 0;
  for (let i = 0; i < totalArea; i++) if (edges[i] > maxEdge) maxEdge = edges[i];
  const threshold = maxEdge * 0.3;

  let textPixels = 0;
  let sumX = 0, sumY = 0;
  let rowCounts = new Int32Array(h);
  let fontSizeEstimates = [];
  let inTextRow = false, textRowStart = 0;

  for (let y = 0; y < h; y++) {
    let rowEdges = 0;
    for (let x = 0; x < w; x++) {
      if (edges[y * w + x] > threshold) {
        rowEdges++;
        textPixels++;
        sumX += x;
        sumY += y;
      }
    }
    rowCounts[y] = rowEdges;
    if (rowEdges > w * 0.02 && !inTextRow) {
      inTextRow = true;
      textRowStart = y;
    } else if (rowEdges <= w * 0.02 && inTextRow) {
      inTextRow = false;
      const height = y - textRowStart;
      if (height > 2 && height < h * 0.3) fontSizeEstimates.push(height);
    }
  }

  const textRatio = textPixels / totalArea;
  const textX = textPixels > 0 ? (sumX / textPixels) / w : 0;
  const textY = textPixels > 0 ? (sumY / textPixels) / h : 0;
  const fontSize = fontSizeEstimates.length > 0
    ? fontSizeEstimates.reduce((a, b) => a + b, 0) / fontSizeEstimates.length
    : 0;

  return { text_ratio: textRatio, text_x: textX, text_y: textY, font_size: fontSize };
}

async function extractFontColor(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha()
    .resize(200, 200, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width, h = info.height;

  // Greyscale version for edge detection
  const grey = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    grey[i] = 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
  }

  // Find text-like pixels via edge detection
  const edges = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const gx = -grey[(y-1)*w+(x-1)] + grey[(y-1)*w+(x+1)]
                -2*grey[y*w+(x-1)] + 2*grey[y*w+(x+1)]
                -grey[(y+1)*w+(x-1)] + grey[(y+1)*w+(x+1)];
      const gy = -grey[(y-1)*w+(x-1)] - 2*grey[(y-1)*w+x] - grey[(y-1)*w+(x+1)]
                +grey[(y+1)*w+(x-1)] + 2*grey[(y+1)*w+x] + grey[(y+1)*w+(x+1)];
      edges[idx] = Math.sqrt(gx * gx + gy * gy);
    }
  }

  let maxEdge = 0;
  for (let i = 0; i < edges.length; i++) if (edges[i] > maxEdge) maxEdge = edges[i];
  const threshold = maxEdge * 0.3;

  // Average color of text-like regions
  let r = 0, g = 0, b = 0, count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (edges[y * w + x] > threshold) {
        const idx = (y * w + x) * 3;
        r += data[idx]; g += data[idx + 1]; b += data[idx + 2];
        count++;
      }
    }
  }

  if (count === 0) return [0, 0, 0];
  return [r / count, g / count, b / count];
}

async function extractObjectPosition(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha()
    .resize(200, 200, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width, h = info.height;

  // Convert to greyscale and find the average intensity
  const grey = new Float32Array(w * h);
  let totalIntensity = 0;
  for (let i = 0; i < w * h; i++) {
    grey[i] = 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
    totalIntensity += grey[i];
  }
  const avgIntensity = totalIntensity / (w * h);

  // Find contiguous regions significantly different from average (the "object")
  let sumX = 0, sumY = 0, count = 0;
  const thresholdDiff = 40;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const diff = Math.abs(grey[y * w + x] - avgIntensity);
      if (diff > thresholdDiff) {
        sumX += x;
        sumY += y;
        count++;
      }
    }
  }

  if (count === 0) return { object_x: 0.5, object_y: 0.5 };
  return {
    object_x: (sumX / count) / w,
    object_y: (sumY / count) / h
  };
}

async function extractFeatures(imageBuffer) {
  const palette = await extractColorPalette(imageBuffer);
  const bg = await extractBackgroundColor(imageBuffer);
  const text = await extractTextFeatures(imageBuffer);
  const fontColor = await extractFontColor(imageBuffer);
  const obj = await extractObjectPosition(imageBuffer);

  const features = {
    font_size: text.font_size,
    text_ratio: text.text_ratio,
    text_x: text.text_x,
    text_y: text.text_y,
    object_x: obj.object_x,
    object_y: obj.object_y,
    bg_r: bg[0], bg_g: bg[1], bg_b: bg[2],
    font_r: fontColor[0], font_g: fontColor[1], font_b: fontColor[2],
  };

  // Typography Style Proxy — matches notebook: (font_size + text_ratio * 1000) / 2
  features.typography_style = (features.font_size + features.text_ratio * 1000) / 2;

  // Palette Features — 15 values
  for (let i = 0; i < palette.length; i++) {
    features[`palette_${i}`] = palette[i];
  }

  return features;
}

// ─── BRAND PROFILE (matches notebook's create_brand_profile) ────────────────

function buildProfile(allFeatures) {
  // allFeatures: array of feature objects from each reference image
  if (allFeatures.length === 0) return null;

  const keys = Object.keys(allFeatures[0]);
  const profile = {};

  for (const key of keys) {
    const values = allFeatures.map(f => f[key]);
    const n = values.length;
    const mean = values.reduce((s, v) => s + v, 0) / n;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    const std = Math.sqrt(variance);
    profile[key + '_mean'] = mean;
    profile[key + '_std'] = std;
  }

  return profile;
}

// ─── SIMILARITY SCORE (exact match of notebook's similarity_score) ───────────

function similarityScore(value, mean, std) {
  std = Math.max(std, 1);
  const z = Math.abs(value - mean) / std;
  return Math.round(Math.max(0, 100 - z * 20) * 100) / 100;
}

// ─── EVALUATE AD (exact match of notebook's evaluate_ad) ─────────────────────

function evaluateAd(posterFeatures, profile) {
  const report = {};
  for (const key of Object.keys(posterFeatures)) {
    report[key] = similarityScore(
      posterFeatures[key],
      profile[key + '_mean'],
      profile[key + '_std']
    );
  }
  return report;
}

// ─── OVERALL SCORE (exact match of notebook's overall_score) ─────────────────

function overallScoreFn(report) {
  const values = Object.values(report);
  return Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 100) / 100;
}

// ─── MAIN ANALYSIS FUNCTION ─────────────────────────────────────────────────

async function analyzeBrandConsistency(companyName, referenceBuffers, posterBuffer) {
  console.log(`[BrandAnalyzer] INPUT RECEIVED — company: ${companyName}, refs: ${referenceBuffers.length}, poster: ${posterBuffer ? 'yes' : 'no'}`);

  // Step 1: Extract features from all reference images and build brand profile
  const refFeatures = [];
  for (let i = 0; i < referenceBuffers.length; i++) {
    try {
      const feat = await extractFeatures(referenceBuffers[i]);
      refFeatures.push(feat);
    } catch (err) {
      console.error(`[BrandAnalyzer] Error extracting features from reference ${i}:`, err.message);
    }
  }

  if (refFeatures.length === 0) {
    throw new Error('No valid reference images could be processed');
  }

  const profile = buildProfile(refFeatures);
  console.log(`[BrandAnalyzer] Brand profile built from ${refFeatures.length} reference images`);

  // Step 2: Extract features from the poster being analyzed
  const posterFeatures = await extractFeatures(posterBuffer);
  console.log(`[BrandAnalyzer] Poster features extracted`);

  // Step 3: Evaluate poster against brand profile (z-score similarity)
  const report = evaluateAd(posterFeatures, profile);
  console.log(`[BrandAnalyzer] MODEL EXECUTED — evaluation complete`);

  // Step 4: Calculate 7 metrics (exact mapping from notebook)
  const fontScore = report.font_size;
  const fontColorScore = Math.round(((report.font_r + report.font_g + report.font_b) / 3) * 100) / 100;
  const typographyScore = report.typography_style;
  const backgroundScore = Math.round(((report.bg_r + report.bg_g + report.bg_b) / 3) * 100) / 100;
  const textScore = Math.round(((report.text_x + report.text_y) / 2) * 100) / 100;
  const objectScore = Math.round(((report.object_x + report.object_y) / 2) * 100) / 100;

  const paletteKeys = Object.keys(report).filter(k => k.startsWith('palette_'));
  const paletteScore = Math.round((paletteKeys.reduce((s, k) => s + report[k], 0) / paletteKeys.length) * 100) / 100;

  const metrics = {
    typography_style: Math.round(typographyScore * 100) / 100,
    font_size: Math.round(fontScore * 100) / 100,
    font_color: Math.round(fontColorScore * 100) / 100,
    background: Math.round(backgroundScore * 100) / 100,
    text_position: Math.round(textScore * 100) / 100,
    object_position: Math.round(objectScore * 100) / 100,
    color_palette: Math.round(paletteScore * 100) / 100,
  };

  // Step 5: Overall score — mean of the 7 metrics
  const metricValues = Object.values(metrics);
  const overallScore = Math.round((metricValues.reduce((s, v) => s + v, 0) / metricValues.length) * 100) / 100;

  // Step 6: Status — EXACT threshold from notebook: >= 70 → ON BRAND, else OFF BRAND
  const status = overallScore >= 70 ? 'ON BRAND' : 'OFF BRAND';

  // Step 7: Platform breakdown — variation per platform based on metrics
  const platformBreakdown = {};
  const platforms = ['Website', 'Instagram', 'LinkedIn', 'Facebook'];
  const platformMetricWeights = {
    Website:    { typography_style: 0.2, font_size: 0.15, font_color: 0.15, background: 0.15, text_position: 0.1, object_position: 0.1, color_palette: 0.15 },
    Instagram:  { typography_style: 0.1, font_size: 0.1, font_color: 0.15, background: 0.1, text_position: 0.15, object_position: 0.15, color_palette: 0.25 },
    LinkedIn:   { typography_style: 0.25, font_size: 0.2, font_color: 0.2, background: 0.15, text_position: 0.05, object_position: 0.05, color_palette: 0.1 },
    Facebook:   { typography_style: 0.15, font_size: 0.1, font_color: 0.15, background: 0.15, text_position: 0.15, object_position: 0.1, color_palette: 0.2 },
  };

  for (const platform of platforms) {
    const weights = platformMetricWeights[platform];
    let score = 0;
    for (const [metric, weight] of Object.entries(weights)) {
      score += metrics[metric] * weight;
    }
    platformBreakdown[platform] = Math.round(Math.min(100, Math.max(0, score)) * 100) / 100;
  }

  // Step 8: Strengths & Deviations — sorted by metric score
  const sortedMetrics = Object.entries(metrics).sort((a, b) => b[1] - a[1]);
  const strengths = sortedMetrics.slice(0, 3).map(([key, score]) => ({
    metric: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    score,
    detail: `${key.replace(/_/g, ' ')} aligns strongly with your reference set (${score}/100). Continue maintaining this consistency.`
  }));

  const deviations = sortedMetrics.slice(-2).map(([key, score]) => ({
    metric: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    score,
    detail: `${key.replace(/_/g, ' ')} drifts from reference assets (${score}/100). Tighten guidelines for better brand recall.`
  }));

  // Step 9: Recommendations — derived from actual analysis results
  const recommendations = [];
  if (overallScore >= 85) {
    recommendations.push('Maintain current visual tokens — they reinforce recognition effectively.');
  } else if (overallScore >= 70) {
    recommendations.push('Recalibrate weaker areas to your primary palette — minor drift detected vs. references.');
  } else {
    recommendations.push('Recalibrate to your primary palette — significant drift detected vs. references.');
  }

  if (metrics.typography_style < 70) {
    recommendations.push('Standardize typography hierarchy across all poster variants for consistency.');
  }
  if (metrics.color_palette < 70) {
    recommendations.push('Audit color usage — palette deviates from established brand references.');
  }
  if (metrics.text_position < 70) {
    recommendations.push('Reserve safe-zones around key elements to preserve scannability.');
  }
  if (metrics.object_position < 70) {
    recommendations.push('Use shared layout grids (e.g., 12-col) for structural consistency.');
  }

  // Always include these general recommendations
  recommendations.push('Standardize typography hierarchy across all poster variants for consistency.');
  recommendations.push('Audit color usage quarterly to prevent gradual brand drift.');

  // Deduplicate and limit to 5
  const uniqueRecs = [...new Set(recommendations)].slice(0, 5);

  // Step 10: Executive Summary — based on actual score
  const summary = overallScore >= 85
    ? `${companyName} demonstrates strong visual alignment with brand reference set, scoring ${overallScore}%. The overall consistency indicates disciplined application of brand guidelines across platforms.`
    : overallScore >= 70
      ? `${companyName} shows moderate alignment with brand reference set, scoring ${overallScore}%. Some areas are consistent while others need minor adjustments to fully match established guidelines.`
      : `${companyName} shows notable deviation from brand reference set, scoring ${overallScore}%. Key areas need attention to restore brand consistency and visual coherence.`;

  console.log(`[BrandAnalyzer] OUTPUT GENERATED — score: ${overallScore}, status: ${status}`);

  return {
    brand: companyName,
    overall_score: overallScore,
    status,
    metrics,
    platform_breakdown: platformBreakdown,
    strengths,
    deviations,
    recommendations: uniqueRecs,
    executive_summary: summary
  };
}

module.exports = { analyzeBrandConsistency };
