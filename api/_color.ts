import sharp from 'sharp'

// A IA tende a "esquentar" as cores do projeto. Como o render sai alinhado com o print, dá para medir
// a cor de cada superfície no print e devolvê-la ao render, sem mexer em luz, sombra ou textura.
const WIDTH = 512
const RADIUS = 12
const STEP = 3
const LIMIT = 0.12

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})
const encoded = Uint8Array.from({ length: 4097 }, (_, i) => {
  const c = i / 4096
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
})
const toByte = (c: number) => encoded[Math.round(Math.min(1, Math.max(0, c)) * 4096)]

// RGB para OKLab: L é claridade, a e b são a cor.
function toLab(rgb: Uint8Array) {
  const lab = new Float32Array(rgb.length)
  for (let i = 0; i < rgb.length; i += 3) {
    const r = linear[rgb[i]], g = linear[rgb[i + 1]], b = linear[rgb[i + 2]]
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    lab[i] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
    lab[i + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    lab[i + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  }
  return lab
}

function writeRgb(out: Uint8Array, i: number, L: number, a: number, b: number) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  out[i] = toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  out[i + 1] = toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  out[i + 2] = toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
}

const pixels = (bytes: Buffer, width: number, height: number) =>
  sharp(bytes).removeAlpha().toColourspace('srgb').resize(width, height, { fit: 'fill' }).raw().toBuffer()

// Onde o print não serve de referência: preto do vazio, verde artificial das plantas, céu e fundo claro do programa.
function trust(L: number, a: number, b: number) {
  if (L < 0.16) return 0
  const chroma = Math.hypot(a, b)
  const hue = (Math.atan2(b, a) * 180) / Math.PI
  if (chroma > 0.045 && hue > 100 && hue < 165) return 0
  if (L > 0.6 && chroma > 0.03 && (hue > 180 || hue < -60)) return 0
  if (L > 0.75 && chroma > 0.006 && (hue > 180 || hue < -60)) return 0
  return Math.min(1, (L - 0.16) / 0.12)
}

// strength: quanto da cor do print volta. keepTint: preserva o tom geral da luz (pôr do sol, noite).
export async function matchColors(print: Buffer, render: Buffer, strength: number, keepTint: boolean) {
  const { width = 0, height = 0 } = await sharp(render).metadata()
  const w = WIDTH
  const h = Math.max(1, Math.round((height / width) * w))
  const [small, low, full] = await Promise.all([pixels(print, w, h), pixels(render, w, h), pixels(render, width, height)])
  const from = toLab(small)
  const now = toLab(low)
  const count = w * h

  const weight = new Float32Array(count)
  let sum = 0, meanA = 0, meanB = 0
  for (let p = 0, i = 0; p < count; p++, i += 3) {
    weight[p] = trust(from[i], from[i + 1], from[i + 2]) * trust(now[i], now[i + 1], now[i + 2])
    sum += weight[p]
    meanA += weight[p] * (from[i + 1] - now[i + 1])
    meanB += weight[p] * (from[i + 2] - now[i + 2])
  }
  if (!keepTint || !sum) meanA = meanB = 0
  else { meanA /= sum; meanB /= sum }

  // Média da diferença só entre pixels vizinhos parecidos no render: a correção para nas bordas.
  const near = (i: number, j: number) => {
    const dl = now[i] - now[j], da = now[i + 1] - now[j + 1], db = now[i + 2] - now[j + 2]
    return Math.exp(-(dl * dl * 60 + (da * da + db * db) * 900))
  }
  const fix = new Float32Array(count * 2)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x
      let total = 0, trusted = 0, a = 0, b = 0
      for (let dy = -RADIUS; dy <= RADIUS; dy += STEP) {
        const yy = y + dy
        if (yy < 0 || yy >= h) continue
        for (let dx = -RADIUS; dx <= RADIUS; dx += STEP) {
          const xx = x + dx
          if (xx < 0 || xx >= w) continue
          const q = yy * w + xx
          const k = near(p * 3, q * 3)
          const t = k * weight[q]
          total += k
          trusted += t
          a += t * (from[q * 3 + 1] - now[q * 3 + 1] - meanA)
          b += t * (from[q * 3 + 2] - now[q * 3 + 2] - meanB)
        }
      }
      if (!trusted) continue
      a /= trusted
      b /= trusted
      const size = Math.hypot(a, b)
      const gain = (trusted / total) * weight[p] * strength * (size > LIMIT ? LIMIT / size : 1)
      fix[p * 2] = a * gain
      fix[p * 2 + 1] = b * gain
    }
  }

  const lab = toLab(full)
  const out = new Uint8Array(full.length)
  for (let y = 0; y < height; y++) {
    const fy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / height - 0.5))
    const y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0
    for (let x = 0; x < width; x++) {
      const fx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / width - 0.5))
      const x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0
      const i = (y * width + x) * 3
      let total = 1e-6, a = 0, b = 0
      for (let c = 0; c < 4; c++) {
        const q = (c & 2 ? y1 : y0) * w + (c & 1 ? x1 : x0)
        const dl = lab[i] - now[q * 3], da = lab[i + 1] - now[q * 3 + 1], db = lab[i + 2] - now[q * 3 + 2]
        const k = (c & 1 ? tx : 1 - tx) * (c & 2 ? ty : 1 - ty) * (0.02 + Math.exp(-(dl * dl * 30 + (da * da + db * db) * 400)))
        total += k
        a += k * fix[q * 2]
        b += k * fix[q * 2 + 1]
      }
      writeRgb(out, i, lab[i], lab[i + 1] + a / total, lab[i + 2] + b / total)
    }
  }
  return sharp(out, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer()
}

const VOID = 10
const RING = 24

// Onde o modelo acaba, o programa deixa preto puro, e a IA inventava piscina ou jardim ali. Antes de
// enviar, esse vazio recebe a cor predominante do que encosta nele. O print guardado não muda.
export async function fillVoid(print: Buffer) {
  const { data, info } = await sharp(print).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const count = width * height
  const dark = (p: number) => data[p * 3] <= VOID && data[p * 3 + 1] <= VOID && data[p * 3 + 2] <= VOID

  // Só conta o preto ligado à borda da imagem: um objeto preto dentro da cena fica como está.
  const inside = new Uint8Array(count)
  const queue = new Int32Array(count)
  let tail = 0
  const push = (p: number) => {
    if (!inside[p] && dark(p)) { inside[p] = 1; queue[tail++] = p }
  }
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x) }
  for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1) }
  for (let head = 0; head < tail; head++) {
    const p = queue[head], x = p % width
    if (x > 0) push(p - 1)
    if (x < width - 1) push(p + 1)
    if (p >= width) push(p - width)
    if (p < count - width) push(p + width)
  }
  if (tail < count * 0.02 || tail > count * 0.7) return print

  // Cor mais comum logo depois do limite do vazio, em grupos de tons parecidos.
  const groups = new Map<number, [number, number, number, number]>()
  for (let i = 0; i < tail; i++) {
    const p = queue[i], x = p % width
    for (const [q, ok] of [[p - width, p >= width], [p + width, p < count - width], [p - 1, x > 0], [p + 1, x < width - 1]] as const) {
      if (!ok || inside[q]) continue
      const step = q - p
      for (let d = 3; d <= RING; d += 3) {
        const far = p + step * d
        if (far < 0 || far >= count || inside[far] || (Math.abs(step) === 1 && Math.floor(far / width) !== Math.floor(p / width))) break
        const r = data[far * 3], g = data[far * 3 + 1], b = data[far * 3 + 2]
        // Grama separa do resto pelo verde: é o chão mais provável quando existe.
        const key = g > r + 8 && g > b + 8 ? -1 : (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
        const group = groups.get(key) ?? [0, 0, 0, 0]
        group[0]++; group[1] += r; group[2] += g; group[3] += b
        groups.set(key, group)
      }
    }
  }
  const best = [...groups.values()].sort((a, b) => b[0] - a[0])[0]
  if (!best) return print
  const color = [best[1] / best[0], best[2] / best[0], best[3] / best[0]]

  // Um pixel a mais cobre a franja escura que o JPEG deixa no limite.
  for (let i = 0; i < tail; i++) {
    const p = queue[i]
    for (const q of [p, p - 1, p + 1, p - width, p + width]) {
      if (q < 0 || q >= count) continue
      for (let c = 0; c < 3; c++) data[q * 3 + c] = color[c]
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } }).jpeg({ quality: 93 }).toBuffer()
}
