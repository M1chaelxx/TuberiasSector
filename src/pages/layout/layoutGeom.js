// Geometría del Layout de planta. Todo en metros; el eje Y crece hacia abajo
// (como en pantalla). No usa Firestore ni React: se puede probar suelto.

export const uid = () => Math.random().toString(36).slice(2, 9)

// 1.78 -> "1,78" · 10 -> "10" · 2.5 -> "2,5"
export function fmtM(n, d = 2) {
  if (n == null || Number.isNaN(n)) return ''
  let s = (Math.round(n * 10 ** d) / 10 ** d).toFixed(d)
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '')
  return s.replace('.', ',')
}

// Acepta "1,78" o "1.78"; devuelve NaN si no es un número
export function parseM(s) {
  if (typeof s === 'number') return s
  return parseFloat(String(s).trim().replace(',', '.'))
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function snapV(v, grilla) {
  return grilla ? Math.round(v) : Math.round(v * 100) / 100
}

export function polyLen(pts, cerrado) {
  let t = 0
  for (let i = 0; i < pts.length - 1; i++) t += dist(pts[i], pts[i + 1])
  if (cerrado && pts.length > 2) t += dist(pts[pts.length - 1], pts[0])
  return t
}

// Tramos de una línea/zona: [{i, a, b, largo}]
export function tramos(pts, cerrado) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) out.push({ i, a: pts[i], b: pts[i + 1], largo: dist(pts[i], pts[i + 1]) })
  if (cerrado && pts.length > 2) out.push({ i: pts.length - 1, a: pts[pts.length - 1], b: pts[0], largo: dist(pts[pts.length - 1], pts[0]) })
  return out
}

export function area(pts) {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    s += x1 * y2 - x2 * y1
  }
  return Math.abs(s) / 2
}

export function pointInPoly(p, pts) {
  let dentro = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]
    const [xj, yj] = pts[j]
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

export function distPuntoSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

export function centroide(pts) {
  const n = pts.length || 1
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n]
}

// Esquinas de un símbolo (rotado)
export function esquinas(el) {
  const hw = (el.w || 1) / 2, hh = (el.h || 1) / 2
  const a = ((el.rot || 0) * Math.PI) / 180
  const c = Math.cos(a), s = Math.sin(a)
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [el.x + x * c - y * s, el.y + x * s + y * c])
}

export function cajaDe(el) {
  let pts
  if (el.t === 'sym') pts = esquinas(el)
  else if (el.t === 'poi' || el.t === 'text') pts = [[el.x, el.y]]
  else if (el.t === 'cota') pts = [el.a, el.b]
  else pts = el.pts || []
  if (!pts.length) return null
  return {
    minx: Math.min(...pts.map(p => p[0])), maxx: Math.max(...pts.map(p => p[0])),
    miny: Math.min(...pts.map(p => p[1])), maxy: Math.max(...pts.map(p => p[1])),
  }
}

export function cajaTotal(elementos, fondo) {
  let b = null
  const ext = c => {
    if (!c) return
    if (!b) b = { ...c }
    else { b.minx = Math.min(b.minx, c.minx); b.maxx = Math.max(b.maxx, c.maxx); b.miny = Math.min(b.miny, c.miny); b.maxy = Math.max(b.maxy, c.maxy) }
  }
  elementos.forEach(e => ext(cajaDe(e)))
  if (fondo) ext({ minx: fondo.x, miny: fondo.y, maxx: fondo.x + fondo.ancho, maxy: fondo.y + fondo.alto })
  return b
}

export function centroEl(el) {
  if (el.t === 'sym' || el.t === 'poi' || el.t === 'text') return [el.x, el.y]
  if (el.t === 'cota') return [(el.a[0] + el.b[0]) / 2, (el.a[1] + el.b[1]) / 2]
  return centroide(el.pts || [[0, 0]])
}

// Distancia entre dos elementos: centro a centro y borde a borde (cajas)
export function distEntre(a, b) {
  const ca = centroEl(a), cb = centroEl(b)
  const A = cajaDe(a), B = cajaDe(b)
  const dx = Math.max(0, A.minx - B.maxx, B.minx - A.maxx)
  const dy = Math.max(0, A.miny - B.maxy, B.miny - A.maxy)
  return { centros: dist(ca, cb), bordes: Math.hypot(dx, dy) }
}

// ---------------------------------------------------------------- recorridos
// Camino más corto por los pasillos (zonas de tipo "pasillo") entre dos puntos.
// A* sobre una grilla; después se "estira" el camino para que tenga pocos giros.
class Heap {
  constructor() { this.a = [] }
  push(n, p) {
    const a = this.a
    a.push([p, n])
    let i = a.length - 1
    while (i > 0) {
      const j = (i - 1) >> 1
      if (a[j][0] <= a[i][0]) break
      ;[a[i], a[j]] = [a[j], a[i]]
      i = j
    }
  }
  pop() {
    const a = this.a
    const top = a[0]
    const last = a.pop()
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < a.length && a[l][0] < a[m][0]) m = l
        if (r < a.length && a[r][0] < a[m][0]) m = r
        if (m === i) break
        ;[a[i], a[m]] = [a[m], a[i]]
        i = m
      }
    }
    return top[1]
  }
  get size() { return this.a.length }
}

export function calcRecorrido(elementos, A, B) {
  const pasillos = elementos.filter(e => e.t === 'zone' && e.tipo === 'pasillo' && e.pts.length >= 3)
  if (!pasillos.length) return { error: 'Dibujá al menos un pasillo (zona de tipo Pasillo) para poder trazar recorridos.' }
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity
  pasillos.forEach(z => z.pts.forEach(([x, y]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y) }))
  let paso = 0.25
  while (((maxx - minx) / paso + 1) * ((maxy - miny) / paso + 1) > 160000) paso *= 1.5
  const nx = Math.ceil((maxx - minx) / paso) + 1
  const ny = Math.ceil((maxy - miny) / paso) + 1
  const cam = new Uint8Array(nx * ny)
  const idx = (i, j) => j * nx + i
  for (const z of pasillos) {
    const c = cajaDe(z)
    const i0 = Math.max(0, Math.floor((c.minx - minx) / paso)), i1 = Math.min(nx - 1, Math.ceil((c.maxx - minx) / paso))
    const j0 = Math.max(0, Math.floor((c.miny - miny) / paso)), j1 = Math.min(ny - 1, Math.ceil((c.maxy - miny) / paso))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!cam[idx(i, j)] && pointInPoly([minx + i * paso, miny + j * paso], z.pts)) cam[idx(i, j)] = 1
    }
  }
  const cercana = p => {
    let mejor = -1, md = Infinity
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (!cam[idx(i, j)]) continue
      const d = (minx + i * paso - p[0]) ** 2 + (miny + j * paso - p[1]) ** 2
      if (d < md) { md = d; mejor = idx(i, j) }
    }
    return mejor
  }
  const s0 = cercana(A), g0 = cercana(B)
  if (s0 < 0 || g0 < 0) return { error: 'Los pasillos son demasiado angostos para calcular el recorrido.' }
  const ci = n => n % nx, cj = n => Math.floor(n / nx)
  const heur = n => Math.hypot(ci(n) - ci(g0), cj(n) - cj(g0))
  const g = new Map([[s0, 0]]), prev = new Map(), cerrado = new Set()
  const heap = new Heap()
  heap.push(s0, heur(s0))
  let llegado = false
  while (heap.size) {
    const n = heap.pop()
    if (n === g0) { llegado = true; break }
    if (cerrado.has(n)) continue
    cerrado.add(n)
    const i = ci(n), j = cj(n)
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue
      const ii = i + di, jj = j + dj
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny || !cam[idx(ii, jj)]) continue
      if (di && dj && (!cam[idx(i + di, j)] || !cam[idx(i, j + dj)])) continue // no cortar esquinas
      const m = idx(ii, jj)
      const costo = g.get(n) + (di && dj ? Math.SQRT2 : 1)
      if (costo < (g.get(m) ?? Infinity)) { g.set(m, costo); prev.set(m, n); heap.push(m, costo + heur(m)) }
    }
  }
  if (!llegado) return { error: 'No hay un camino continuo por los pasillos entre esos dos puntos. Revisá que los pasillos estén conectados.' }
  const celdas = []
  for (let n = g0; n !== undefined; n = prev.get(n)) celdas.push([minx + ci(n) * paso, miny + cj(n) * paso])
  celdas.reverse()
  // estirar el camino: saltar a la celda más lejana que se vea en línea recta
  const visible = (p, q) => {
    const d = dist(p, q), pasos = Math.max(1, Math.ceil(d / (paso / 2)))
    for (let k = 0; k <= pasos; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / pasos, y = p[1] + ((q[1] - p[1]) * k) / pasos
      const i = Math.round((x - minx) / paso), j = Math.round((y - miny) / paso)
      if (i < 0 || j < 0 || i >= nx || j >= ny || !cam[idx(i, j)]) return false
    }
    return true
  }
  const liso = [celdas[0]]
  let k = 0
  while (k < celdas.length - 1) {
    let f = celdas.length - 1
    while (f > k + 1 && !visible(celdas[k], celdas[f])) f--
    liso.push(celdas[f])
    k = f
  }
  const pts = [A, ...liso, B]
  // quitar puntos repetidos o casi alineados
  const limpio = [pts[0]]
  for (let i = 1; i < pts.length; i++) if (dist(pts[i], limpio[limpio.length - 1]) > 0.01) limpio.push(pts[i])
  const fin = [limpio[0]]
  let giros = 0
  for (let i = 1; i < limpio.length - 1; i++) {
    const a = fin[fin.length - 1], b = limpio[i], c = limpio[i + 1]
    const a1 = Math.atan2(b[1] - a[1], b[0] - a[0]), a2 = Math.atan2(c[1] - b[1], c[0] - b[0])
    let d = Math.abs(a1 - a2)
    if (d > Math.PI) d = 2 * Math.PI - d
    if (d > 0.2) { fin.push(b); giros++ }
  }
  fin.push(limpio[limpio.length - 1])
  return { pts: fin, largo: polyLen(fin, false), giros }
}

// Mueve un elemento (cualquier tipo) dx, dy metros
export function trasladar(e, dx, dy) {
  const r = v => Math.round(v * 1000) / 1000
  if (e.pts) return { ...e, pts: e.pts.map(([x, y]) => [r(x + dx), r(y + dy)]) }
  if (e.a) return { ...e, a: [r(e.a[0] + dx), r(e.a[1] + dy)], b: [r(e.b[0] + dx), r(e.b[1] + dy)] }
  return { ...e, x: r(e.x + dx), y: r(e.y + dy) }
}

// Caja que contiene a varios elementos
export function cajaDeVarios(els) {
  return cajaTotal(els, null)
}
