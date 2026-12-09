// Guías inteligentes (como en PowerPoint): al arrastrar elementos se alinean con los
// bordes/centros de los demás y se imantan a la misma separación entre vecinos.
// Todo en metros. No usa React ni Firestore.
import { cajaTotal, fmtM } from './layoutGeom'

const EPS = 0.002
const EJES = {
  x: { lo: 'minx', hi: 'maxx', olo: 'miny', ohi: 'maxy' },
  y: { lo: 'miny', hi: 'maxy', olo: 'minx', ohi: 'maxx' },
}
const PARTES = { x: ['borde izquierdo', 'centro', 'borde derecho'], y: ['borde superior', 'centro', 'borde inferior'] }

const lineas = (c, a) => { const E = EJES[a]; return [c[E.lo], (c[E.lo] + c[E.hi]) / 2, c[E.hi]] }
// una zona (que contiene a los demás) solo ofrece sus bordes, no su centro
const objetivos = (k, a) => (k.zona ? [k.c[EJES[a].lo], k.c[EJES[a].hi]] : lineas(k.c, a))

function vecinos(B, statics, a) {
  const E = EJES[a]
  const ov = (c, r) => c[E.ohi] > r[E.olo] + EPS && c[E.olo] < r[E.ohi] - EPS
  const base = statics.filter(k => !k.zona)
  const cand = base.filter(k => ov(k.c, B))
  const L1 = cand.filter(k => k.c[E.hi] <= B[E.lo] + EPS).sort((p, q) => q.c[E.hi] - p.c[E.hi])[0] || null
  const R1 = cand.filter(k => k.c[E.lo] >= B[E.hi] - EPS).sort((p, q) => p.c[E.lo] - q.c[E.lo])[0] || null
  const LL = L1 ? base.filter(k => k !== L1 && ov(k.c, L1.c) && k.c[E.hi] <= L1.c[E.lo] + EPS).sort((p, q) => q.c[E.hi] - p.c[E.hi])[0] || null : null
  const RR = R1 ? base.filter(k => k !== R1 && ov(k.c, R1.c) && k.c[E.lo] >= R1.c[E.hi] - EPS).sort((p, q) => p.c[E.lo] - q.c[E.lo])[0] || null : null
  return { L1, R1, LL, RR }
}

// Corrimientos posibles para quedar a la misma distancia que otro par de vecinos
function candidatosEspaciado(B, statics, a, tol) {
  const E = EJES[a]
  const { L1, R1, LL, RR } = vecinos(B, statics, a)
  const out = []
  const gl = L1 ? B[E.lo] - L1.c[E.hi] : null
  const gr = R1 ? R1.c[E.lo] - B[E.hi] : null
  if (L1 && R1) { const d = (gr - gl) / 2; if (Math.abs(d) <= tol) out.push(d) }
  if (L1 && LL) { const g0 = L1.c[E.lo] - LL.c[E.hi]; const d = g0 - gl; if (g0 > EPS && Math.abs(d) <= tol) out.push(d) }
  if (R1 && RR) { const g0 = RR.c[E.lo] - R1.c[E.hi]; const d = gr - g0; if (g0 > EPS && Math.abs(d) <= tol) out.push(d) }
  return out
}

/**
 * statics: [{ e, c(caja), zona, nombre }] — elementos que NO se mueven
 * movs: elementos que se están moviendo (en su posición original)
 * dx, dy: desplazamiento propuesto; tol: distancia de imán en metros
 * Devuelve { dx, dy, v:[{pos,desde,hasta}], h:[...], dist:[{a,from,to,o,val,igual}], txt }
 */
export function calcularGuias(statics, movs, dx, dy, tol, { guias = true, dist = true } = {}) {
  const B0 = cajaTotal(movs, null)
  const vacio = { dx, dy, v: [], h: [], dist: [], txt: '' }
  if (!B0 || !statics.length) return vacio
  const at = (x, y) => ({ minx: B0.minx + x, maxx: B0.maxx + x, miny: B0.miny + y, maxy: B0.maxy + y })
  let X = dx, Y = dy
  if (guias) {
    for (const a of ['x', 'y', 'x']) {
      const B = at(X, Y)
      const cs = []
      for (const k of statics) for (const mv of lineas(B, a)) for (const t of objetivos(k, a)) { const d = t - mv; if (Math.abs(d) <= tol) cs.push(d) }
      cs.push(...candidatosEspaciado(B, statics, a, tol))
      if (cs.length) {
        cs.sort((p, q) => Math.abs(p) - Math.abs(q))
        if (a === 'x') X += cs[0]; else Y += cs[0]
      }
    }
    X = Math.round(X * 1000) / 1000
    Y = Math.round(Y * 1000) / 1000
  }
  const B = at(X, Y)
  const v = [], h = []
  const textos = []
  if (guias) {
    for (const a of ['x', 'y']) {
      const E = EJES[a]
      const vistos = new Set()
      let conTexto = false
      for (const k of statics) {
        lineas(B, a).forEach((mv, i) => {
          for (const t of objetivos(k, a)) {
            if (Math.abs(t - mv) > EPS) continue
            const desde = Math.min(B[E.olo], k.c[E.olo]) - 0.5, hasta = Math.max(B[E.ohi], k.c[E.ohi]) + 0.5
            const clave = Math.round(t * 100)
            const previo = (a === 'x' ? v : h).find(l => Math.round(l.pos * 100) === clave)
            if (previo) { previo.desde = Math.min(previo.desde, desde); previo.hasta = Math.max(previo.hasta, hasta) }
            else (a === 'x' ? v : h).push({ pos: t, desde, hasta })
            if (!vistos.has(clave)) { vistos.add(clave); if (!conTexto && textos.length < 2) { conTexto = true; textos.push(`Alineado con ${k.nombre} · ${PARTES[a][i]}`) } }
          }
        })
      }
    }
  }
  const dists = []
  if (dist) {
    for (const a of ['x', 'y']) {
      const E = EJES[a]
      const { L1, R1, LL, RR } = vecinos(B, statics, a)
      const otro = (p, q) => (Math.max(p[E.olo], q[E.olo]) + Math.min(p[E.ohi], q[E.ohi])) / 2
      const gl = L1 ? B[E.lo] - L1.c[E.hi] : null
      const gr = R1 ? R1.c[E.lo] - B[E.hi] : null
      let iglL = false, iglR = false
      if (L1 && R1 && Math.abs(gl - gr) < EPS) { iglL = iglR = true }
      const g0L = L1 && LL ? L1.c[E.lo] - LL.c[E.hi] : null
      const g0R = R1 && RR ? RR.c[E.lo] - R1.c[E.hi] : null
      if (g0L != null && g0L > EPS && Math.abs(gl - g0L) < EPS) { iglL = true; dists.push({ a, from: LL.c[E.hi], to: L1.c[E.lo], o: otro(LL.c, L1.c), val: g0L, igual: true }) }
      if (g0R != null && g0R > EPS && Math.abs(gr - g0R) < EPS) { iglR = true; dists.push({ a, from: R1.c[E.hi], to: RR.c[E.lo], o: otro(R1.c, RR.c), val: g0R, igual: true }) }
      if (L1 && gl > EPS && gl <= 40) dists.push({ a, from: L1.c[E.hi], to: B[E.lo], o: otro(L1.c, B), val: gl, igual: iglL })
      if (R1 && gr > EPS && gr <= 40) dists.push({ a, from: B[E.hi], to: R1.c[E.lo], o: otro(R1.c, B), val: gr, igual: iglR })
      if ((iglL || iglR) && textos.length < 3) textos.push(`Misma separación · ${fmtM(iglL ? gl : gr)} m`)
    }
  }
  return { dx: X, dy: Y, v, h, dist: dists, txt: textos.join('  |  ') }
}
