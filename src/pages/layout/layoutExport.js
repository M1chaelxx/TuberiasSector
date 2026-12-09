// Exportación del Layout de planta: PDF para imprimir (con cajetín y escala) y
// DXF (formato de intercambio de CAD, unidades en metros).
import jsPDF from 'jspdf'
import { ESTILOS_LINEA, GROSORES, simFiguras, SIMBOLOS, tiposZonaDe, tipoZonaDe, datosLeyenda, rotuloDe, celdasRotulo, filasRotulo, PLANTILLAS_ROTULO } from './layoutSymbols'
import { cajaTotal, centroide, fmtM, dist, polyLen, area } from './layoutGeom'

const hex = h => {
  const s = (h || '#000000').replace('#', '')
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]
}

function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const slug = s => (s || 'Layout').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Layout'

// ------------------------------------------------------------------- PDF
const ESCALAS = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000]

export function exportarLayoutPDF(layout, { usuario = '', formato = 'a4' } = {}) {
  const els = layout.elementos || []
  const caja = cajaTotal(els)
  if (!caja) throw new Error('El layout está vacío: dibujá algo antes de exportar.')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: formato })
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight()
  const M = 10
  const rot = rotuloDe(layout)
  const CAJ = PLANTILLAS_ROTULO[rot.plantilla].alto
  const tipos = tiposZonaDe(layout)
  const ley = layout.leyenda !== false ? datosLeyenda(layout) : null
  const hayLey = !!ley && (ley.zonas.length > 0 || ley.simbolos.length > 0)
  const notas = String(layout.notas || '').trim()
  const LEG = hayLey || notas ? (formato === 'a3' ? 64 : 52) : 0
  const aw = W - 2 * M, ah = H - 2 * M - CAJ - 4
  const awD = aw - (LEG ? LEG + 4 : 0) // ancho disponible para el dibujo
  const mg = 1
  const minx = caja.minx - mg, miny = caja.miny - mg
  const bw = caja.maxx - caja.minx + 2 * mg, bh = caja.maxy - caja.miny + 2 * mg
  const smax = Math.min(awD / bw, ah / bh)
  const N = ESCALAS.find(n => 1000 / n <= smax) || ESCALAS[ESCALAS.length - 1]
  const s0 = 1000 / N
  const ox0 = M + (awD - bw * s0) / 2, oy0 = M + (ah - bh * s0) / 2
  // transformación plano → hoja (se cambia un momento para dibujar los íconos de la leyenda)
  let tf = { minx, miny, ox: ox0, oy: oy0, s: s0 }
  const X = x => tf.ox + (x - tf.minx) * tf.s
  const Y = y => tf.oy + (y - tf.miny) * tf.s
  const s = s0

  const poly = (pts, estilo, cerrado) => {
    if (pts.length < 2) return
    const rel = []
    for (let i = 1; i < pts.length; i++) rel.push([X(pts[i][0]) - X(pts[i - 1][0]), Y(pts[i][1]) - Y(pts[i - 1][1])])
    if (cerrado) rel.push([X(pts[0][0]) - X(pts[pts.length - 1][0]), Y(pts[0][1]) - Y(pts[pts.length - 1][1])])
    pdf.lines(rel, X(pts[0][0]), Y(pts[0][1]), [1, 1], estilo, !!cerrado)
  }
  const trazo = (color, ancho, dash) => {
    pdf.setDrawColor(...hex(color))
    pdf.setLineWidth(ancho)
    pdf.setLineDashPattern(dash ? dash.map(v => v * 0.35) : [], 0)
  }
  const texto = (t, x, y, tam, opts = {}) => {
    pdf.setFontSize(tam)
    pdf.setTextColor(...hex(opts.color || '#1d2433'))
    pdf.setFont('helvetica', opts.bold ? 'bold' : 'normal')
    pdf.text(String(t), X(x), Y(y), { align: 'center', ...(opts.angle ? { angle: opts.angle } : {}) })
  }

  // marco
  pdf.setLineWidth(0.4)
  pdf.setDrawColor(43, 53, 71)
  pdf.rect(M - 3, M - 3, W - 2 * M + 6, H - 2 * M + 6)

  // zonas
  for (const e of els.filter(e => e.t === 'zone')) {
    const tz = tipoZonaDe(tipos, e.tipo)
    pdf.setFillColor(...hex(tz.color))
    trazo('#2b3547', e.tipo === 'pasillo' ? 0.25 : 0.5, e.tipo === 'pasillo' ? [6, 4] : null)
    poly(e.pts, 'FD', true)
  }
  // líneas
  for (const e of els.filter(e => e.t === 'line')) {
    const g = GROSORES.find(x => x.v === e.grosor) || GROSORES[1]
    trazo(e.color || '#2b3547', g.px * 0.18, (ESTILOS_LINEA[e.estilo] || ESTILOS_LINEA.continua).dash)
    poly(e.pts, 'S', e.cerrado)
  }
  pdf.setLineDashPattern([], 0)
  // símbolos
  const dibujarSim = (e, { sinTexto = false } = {}) => {
    for (const f of simFiguras(e)) {
      if (f.k === 'poly') {
        trazo(f.color || '#2b3547', 0.25, f.dash ? [4, 3] : null)
        if (f.fill) { pdf.setFillColor(...hex(f.fill)); poly(f.pts, 'FD', true) }
        else poly(f.pts, 'S', f.cerrado)
      } else if (f.k === 'circle') {
        trazo(f.color || '#2b3547', 0.25, null)
        if (f.fill) { pdf.setFillColor(...hex(f.fill)); pdf.circle(X(f.c[0]), Y(f.c[1]), f.r * tf.s, 'FD') }
        else pdf.circle(X(f.c[0]), Y(f.c[1]), f.r * tf.s, 'S')
      } else if (f.k === 'text' && !sinTexto) {
        texto(f.t, f.p[0], f.p[1], Math.max(3.5, f.size * tf.s * 2.6), { color: f.color })
      }
    }
    pdf.setLineDashPattern([], 0)
  }
  for (const e of els.filter(e => e.t === 'sym')) {
    dibujarSim(e)
    if (e.nombre) texto(e.nombre, e.x, e.y + (e.h || 1) / 2 + 0.55, 6, { bold: true })
  }
  // puntos de interés
  for (const e of els.filter(e => e.t === 'poi')) {
    pdf.setFillColor(245, 124, 0)
    pdf.circle(X(e.x), Y(e.y), 1.2, 'F')
    if (e.nombre) texto(e.nombre, e.x, e.y - 0.9, 6.5, { bold: true })
  }
  // nombres de zonas
  for (const e of els.filter(e => e.t === 'zone' && e.nombre)) {
    const c = centroide(e.pts)
    texto(e.nombre.toUpperCase(), c[0], c[1], 8, { bold: true, color: '#37474f' })
  }
  // textos
  for (const e of els.filter(e => e.t === 'text')) texto(e.texto, e.x, e.y, Math.max(4, (e.tam || 0.8) * s * 2.6))
  // cotas
  for (const e of els.filter(e => e.t === 'cota')) {
    trazo('#1a73e8', 0.2, null)
    poly([e.a, e.b], 'S', false)
    const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0])
    for (const p of [e.a, e.b]) {
      const t = 1.2
      pdf.line(X(p[0]) - Math.sin(ang) * t, Y(p[1]) + Math.cos(ang) * t, X(p[0]) + Math.sin(ang) * t, Y(p[1]) - Math.cos(ang) * t)
    }
    let deg = (-ang * 180) / Math.PI
    if (deg < -90 || deg > 90) deg += 180
    const mx = (e.a[0] + e.b[0]) / 2, my = (e.a[1] + e.b[1]) / 2
    texto(`${fmtM(dist(e.a, e.b))} m`, mx, my - 0.5, 7, { color: '#1a73e8', bold: true, angle: deg })
  }
  // recorridos guardados
  for (const r of layout.recorridos || []) {
    if (!r.pts || r.pts.length < 2) continue
    trazo('#f57c00', 0.7, [5, 3])
    poly(r.pts, 'S', false)
    pdf.setLineDashPattern([], 0)
    const mid = r.pts[Math.floor(r.pts.length / 2)]
    texto(`${fmtM(r.largo, 1)} m`, mid[0], mid[1] - 0.6, 7, { color: '#e65100', bold: true })
  }

  // leyenda y notas (columna a la derecha)
  if (LEG) {
    const lx = W - M - LEG, ly = M
    pdf.setDrawColor(43, 53, 71); pdf.setLineWidth(0.4)
    pdf.rect(lx, ly, LEG, ah)
    let yy = ly + 5
    const rotulo = t => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); pdf.setTextColor(29, 36, 51); pdf.text(t, lx + 3, yy) }
    // notas: se calculan primero para saber cuánto lugar queda para la leyenda
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7)
    let lineasNotas = notas ? pdf.splitTextToSize(notas, LEG - 6) : []
    const maxNotas = Math.max(3, Math.floor((ah * 0.45 - 8) / 3.2))
    if (lineasNotas.length > maxNotas) lineasNotas = [...lineasNotas.slice(0, maxNotas - 1), '…']
    const altoNotas = lineasNotas.length ? 8 + lineasNotas.length * 3.2 : 0
    if (hayLey) {
      rotulo('LEYENDA')
      yy += 3
      const items = [...ley.zonas.map(z => ({ z })), ...ley.simbolos.map(si => ({ si }))]
      const disp = ah - 12 - altoNotas
      const rowH = Math.max(4.2, Math.min(8, disp / Math.max(1, items.length)))
      const caben = Math.max(1, Math.floor(disp / rowH))
      const vis = items.length > caben ? items.slice(0, caben - 1) : items
      for (const it of vis) {
        const cy2 = yy + rowH / 2
        if (it.z) {
          pdf.setFillColor(...hex(it.z.color))
          trazo('#2b3547', 0.2, it.z.pasillo ? [3, 2] : null)
          pdf.rect(lx + 3, cy2 - 1.8, 9, 3.6, 'FD')
          pdf.setLineDashPattern([], 0)
        } else {
          const b = SIMBOLOS[it.si.id]
          const k = Math.min(9 / b.w, Math.min(rowH - 0.8, 6) / b.h)
          const g0 = tf
          tf = { minx: 0, miny: 0, ox: lx + 3 + (9 - b.w * k) / 2, oy: cy2 - (b.h * k) / 2, s: k }
          dibujarSim({ simbolo: it.si.id, x: b.w / 2, y: b.h / 2, w: b.w, h: b.h, rot: 0 }, { sinTexto: true })
          tf = g0
        }
        pdf.setFont('helvetica', 'normal'); pdf.setFontSize(6.5); pdf.setTextColor(29, 36, 51)
        const et = it.z ? it.z.nombre : `${it.si.nombre}  x${it.si.n}`
        pdf.text(pdf.splitTextToSize(et, LEG - 17)[0], lx + 15, cy2 + 0.9)
        yy += rowH
      }
      if (vis.length < items.length) {
        pdf.setFont('helvetica', 'italic'); pdf.setFontSize(6); pdf.setTextColor(110)
        pdf.text(`+ ${items.length - vis.length} más`, lx + 3, yy + 3)
      }
    }
    if (lineasNotas.length) {
      const y0 = ly + ah - altoNotas
      pdf.setDrawColor(43, 53, 71); pdf.setLineWidth(0.2)
      pdf.line(lx, y0 - 1, lx + LEG, y0 - 1)
      yy = y0 + 4
      rotulo('NOTAS')
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(29, 36, 51)
      lineasNotas.forEach((l, i) => pdf.text(l, lx + 3, y0 + 8 + i * 3.2))
    }
  }

  // cajetín (rótulo): plantilla y campos elegidos en el editor
  if (CAJ > 0) {
    const cy = H - M - CAJ
    const celdas = celdasRotulo(layout, { usuario, escala: `1:${N}` })
    const filas = filasRotulo(celdas, rot.plantilla)
    const hF = CAJ / filas.length
    const peque = CAJ < 16
    pdf.setDrawColor(43, 53, 71)
    pdf.setLineWidth(0.4)
    pdf.rect(M, cy, aw, CAJ)
    filas.forEach((fila, r) => {
      const y0 = cy + r * hF
      if (r) pdf.line(M, y0, M + aw, y0)
      const tot = fila.reduce((t, c) => t + c.peso, 0)
      let x0 = M
      fila.forEach((c, i) => {
        const w = (aw * c.peso) / tot
        if (i) pdf.line(x0, y0, x0, y0 + hF)
        pdf.setFontSize(peque ? 5 : 6); pdf.setTextColor(110); pdf.setFont('helvetica', 'normal')
        pdf.text(c.tit, x0 + 2, y0 + (peque ? 3.2 : 4))
        const grande = c.id === 'plano'
        pdf.setTextColor(29, 36, 51); pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(peque ? (grande ? 9 : 7.5) : grande ? 13 : 9)
        const txt = pdf.splitTextToSize(c.val, w - 4)[0] || ''
        pdf.text(txt, x0 + 2, y0 + (peque ? hF - 2.2 : Math.min(hF - 3, grande ? 13 : 12)))
        x0 += w
      })
    })
    if (rot.pie && hF >= 18) {
      pdf.setFontSize(6); pdf.setTextColor(110); pdf.setFont('helvetica', 'normal')
      const w0 = (aw * filas[0][0].peso) / filas[0].reduce((t, c) => t + c.peso, 0)
      pdf.text(pdf.splitTextToSize(rot.pie, w0 - 4)[0], M + 2, cy + hF - 2)
    }
  }

  pdf.save(`Layout_${slug(layout.nombre)}_${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ------------------------------------------------------------------- DXF
const ACI = { '#2b3547': 7, '#1a73e8': 5, '#e53935': 1, '#43a047': 3, '#8d6e63': 32, '#2e7d32': 3, '#f57c00': 30, '#ffffff': 7, '#fdd835': 2, '#cfd8dc': 8, '#b0bec5': 8 }
const aci = c => ACI[(c || '#2b3547').toLowerCase()] ?? 7

const CAPAS_DXF = [
  ['PAREDES', 7, 'CONTINUOUS'], ['ZONAS', 4, 'CONTINUOUS'], ['PASILLOS', 8, 'DASHED'], ['PUESTOS', 7, 'CONTINUOUS'],
  ['ALMACEN', 3, 'CONTINUOUS'], ['SIMBOLOS', 7, 'CONTINUOUS'], ['PUERTAS', 3, 'CONTINUOUS'], ['SEGURIDAD', 1, 'CONTINUOUS'],
  ['COTAS', 5, 'CONTINUOUS'], ['TEXTO', 7, 'CONTINUOUS'], ['RECORRIDOS', 30, 'DASHED'], ['PUNTOS', 30, 'CONTINUOUS'],
  ['LOGISTICA', 6, 'CONTINUOUS'], ['OFICINA', 7, 'CONTINUOUS'], ['CALIDAD', 4, 'CONTINUOUS'], ['SENALES', 5, 'CONTINUOUS'],
]

export function generarDXF(layout) {
  const out = []
  const g = (c, v) => out.push(String(c), String(v))
  const n = v => (Math.round(v * 10000) / 10000).toString()
  const sinAcentos = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '?')
  const Yd = y => -y // en CAD el eje Y crece hacia arriba

  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 6); g(0, 'ENDSEC')
  g(0, 'SECTION'); g(2, 'TABLES')
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 3)
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0)
  g(0, 'LTYPE'); g(2, 'DASHED'); g(70, 0); g(3, 'Dashed __ __'); g(72, 65); g(73, 2); g(40, 0.8); g(49, 0.5); g(49, -0.3)
  g(0, 'LTYPE'); g(2, 'DASHDOT'); g(70, 0); g(3, 'Dash dot __ . __'); g(72, 65); g(73, 4); g(40, 1.2); g(49, 0.6); g(49, -0.2); g(49, 0); g(49, -0.2)
  g(0, 'ENDTAB')
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, CAPAS_DXF.length)
  CAPAS_DXF.forEach(([nom, col, lt]) => { g(0, 'LAYER'); g(2, nom); g(70, 0); g(62, col); g(6, lt) })
  g(0, 'ENDTAB')
  g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1)
  g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 0.2); g(3, 'txt'); g(4, '')
  g(0, 'ENDTAB')
  g(0, 'ENDSEC')
  g(0, 'SECTION'); g(2, 'ENTITIES')

  const polilinea = (capa, pts, cerrado, { color, lt, ancho } = {}) => {
    if (pts.length < 2) return
    g(0, 'POLYLINE'); g(8, capa)
    if (lt && lt !== 'CONTINUOUS') g(6, lt)
    if (color != null) g(62, color)
    g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, cerrado ? 1 : 0)
    if (ancho) { g(40, n(ancho)); g(41, n(ancho)) }
    pts.forEach(p => { g(0, 'VERTEX'); g(8, capa); g(10, n(p[0])); g(20, n(Yd(p[1]))); g(30, 0) })
    g(0, 'SEQEND'); g(8, capa)
  }
  const texto = (capa, p, tam, t, color) => {
    const h = Math.max(0.15, tam)
    const txt = sinAcentos(t)
    g(0, 'TEXT'); g(8, capa); if (color != null) g(62, color)
    g(10, n(p[0] - (txt.length * h * 0.55) / 2)); g(20, n(Yd(p[1]) - h / 2)); g(30, 0); g(40, n(h)); g(1, txt)
  }

  const els = layout.elementos || []
  const tiposDxf = tiposZonaDe(layout)
  for (const e of els) {
    if (e.t === 'zone') {
      const tz = tipoZonaDe(tiposDxf, e.tipo)
      polilinea(tz.capa || 'ZONAS', e.pts, true, { lt: e.tipo === 'pasillo' ? 'DASHED' : 'CONTINUOUS' })
      if (e.nombre) texto('TEXTO', centroide(e.pts), 0.5, e.nombre.toUpperCase())
    } else if (e.t === 'line') {
      const gr = GROSORES.find(x => x.v === e.grosor) || GROSORES[1]
      polilinea('PAREDES', e.pts, e.cerrado, { color: aci(e.color), lt: (ESTILOS_LINEA[e.estilo] || ESTILOS_LINEA.continua).dxf, ancho: gr.v * 0.06 })
    } else if (e.t === 'sym') {
      const base = SIMBOLOS[e.simbolo]
      for (const f of simFiguras(e)) {
        if (f.k === 'poly') polilinea(base?.capa || 'SIMBOLOS', f.pts, f.cerrado, { color: aci(f.color), lt: f.dash ? 'DASHED' : 'CONTINUOUS' })
        else if (f.k === 'circle') { g(0, 'CIRCLE'); g(8, base?.capa || 'SIMBOLOS'); g(62, aci(f.color)); g(10, n(f.c[0])); g(20, n(Yd(f.c[1]))); g(30, 0); g(40, n(f.r)) }
        else if (f.k === 'text') texto(base?.capa || 'SIMBOLOS', f.p, f.size, f.t, aci(f.color))
      }
      if (e.nombre) texto('TEXTO', [e.x, e.y + (e.h || 1) / 2 + 0.4], 0.3, e.nombre)
    } else if (e.t === 'poi') {
      g(0, 'CIRCLE'); g(8, 'PUNTOS'); g(10, n(e.x)); g(20, n(Yd(e.y))); g(30, 0); g(40, 0.25)
      if (e.nombre) texto('TEXTO', [e.x, e.y - 0.7], 0.3, e.nombre)
    } else if (e.t === 'text') {
      texto('TEXTO', [e.x, e.y], e.tam || 0.8, e.texto)
    } else if (e.t === 'cota') {
      polilinea('COTAS', [e.a, e.b], false, { color: 5 })
      const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0])
      for (const p of [e.a, e.b]) polilinea('COTAS', [[p[0] - Math.sin(ang) * 0.2, p[1] + Math.cos(ang) * 0.2], [p[0] + Math.sin(ang) * 0.2, p[1] - Math.cos(ang) * 0.2]], false, { color: 5 })
      texto('COTAS', [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2 - 0.35], 0.3, `${fmtM(dist(e.a, e.b))} m`, 5)
    }
  }
  for (const r of layout.recorridos || []) {
    if (!r.pts || r.pts.length < 2) continue
    polilinea('RECORRIDOS', r.pts, false, { color: 30, lt: 'DASHED' })
    texto('RECORRIDOS', r.pts[Math.floor(r.pts.length / 2)], 0.35, `${fmtM(r.largo, 1)} m`, 30)
  }
  g(0, 'ENDSEC'); g(0, 'EOF')
  return out.join('\n') + '\n'
}

export function exportarLayoutDXF(layout) {
  if (!(layout.elementos || []).length) throw new Error('El layout está vacío: dibujá algo antes de exportar.')
  const blob = new Blob([generarDXF(layout)], { type: 'application/dxf' })
  descargar(blob, `Layout_${slug(layout.nombre)}_${new Date().toISOString().slice(0, 10)}.dxf`)
}

// Datos para mostrar en el panel (perímetro y superficie)
export function resumenZona(z) {
  return { perimetro: polyLen(z.pts, true), superficie: area(z.pts) }
}
