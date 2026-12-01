// Baúl de símbolos del Layout de planta.
// Cada símbolo se define con primitivas en una caja local de w × h metros
// (origen arriba a la izquierda). El mismo dibujo se usa en pantalla (SVG),
// en el PDF y en el DXF, así los tres salen iguales.

const INK = '#2b3547'

const R = (x, y, w, h, o = {}) => ({ k: 'rect', x, y, w, h, ...o })
const L = (x1, y1, x2, y2, o = {}) => ({ k: 'line', x1, y1, x2, y2, ...o })
const C = (cx, cy, r, o = {}) => ({ k: 'circle', cx, cy, r, ...o })
const P = (pts, o = {}) => ({ k: 'poly', pts, ...o })
const T = (x, y, t, size = 0.3, o = {}) => ({ k: 'text', x, y, t, size, ...o })

function arco(cx, cy, r, a0, a1, n = 10) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  return pts
}

export const CATEGORIAS = ['Estructura', 'Seguridad', 'Producción', 'Almacenaje', 'Servicios']

export const SIMBOLOS = {
  // ---- Estructura
  columna: { nombre: 'Columna', cat: 'Estructura', w: 0.5, h: 0.5, capa: 'SIMBOLOS', prims: [R(0, 0, 0.5, 0.5, { fill: INK })] },
  puerta: {
    nombre: 'Puerta', cat: 'Estructura', w: 1, h: 1, capa: 'PUERTAS',
    prims: [L(0, 1, 1, 1, { color: '#2e7d32' }), L(0, 1, 0, 0, { color: '#2e7d32' }), P(arco(0, 1, 1, -90, 0), { color: '#2e7d32', dash: true })],
  },
  ventana: { nombre: 'Ventana', cat: 'Estructura', w: 1.2, h: 0.2, capa: 'SIMBOLOS', prims: [R(0, 0, 1.2, 0.2), L(0, 0.1, 1.2, 0.1)] },
  porton: { nombre: 'Portón', cat: 'Estructura', w: 3, h: 0.3, capa: 'PUERTAS', prims: [R(0, 0.05, 3, 0.25, { fill: '#cfd8dc' }), L(0.3, 0.17, 2.7, 0.17, { dash: true })] },
  escalera: {
    nombre: 'Escalera', cat: 'Estructura', w: 1.2, h: 3, capa: 'SIMBOLOS',
    prims: [R(0, 0, 1.2, 3), ...Array.from({ length: 9 }, (_, i) => L(0, (i + 1) * 0.3, 1.2, (i + 1) * 0.3))],
  },
  oficina: { nombre: 'Oficina', cat: 'Estructura', w: 4, h: 3, capa: 'SIMBOLOS', prims: [R(0, 0, 4, 3), R(0.4, 0.4, 1.4, 0.8), T(2.6, 1.6, 'OFICINA', 0.3)] },
  bano: { nombre: 'Baño', cat: 'Servicios', w: 2, h: 2, capa: 'SIMBOLOS', prims: [R(0, 0, 2, 2), T(1, 1.1, 'WC', 0.4)] },
  comedor: { nombre: 'Comedor', cat: 'Servicios', w: 5, h: 3, capa: 'SIMBOLOS', prims: [R(0, 0, 5, 3), R(0.5, 0.6, 1.6, 0.8), R(2.9, 0.6, 1.6, 0.8), R(0.5, 1.9, 1.6, 0.8), R(2.9, 1.9, 1.6, 0.8)] },
  // ---- Seguridad
  salida: {
    nombre: 'Salida', cat: 'Seguridad', w: 1.4, h: 0.6, capa: 'SEGURIDAD',
    prims: [R(0, 0, 1.4, 0.6, { fill: '#2e7d32', color: '#2e7d32' }), L(0.25, 0.3, 1.05, 0.3, { color: '#ffffff' }), P([[0.85, 0.14], [1.1, 0.3], [0.85, 0.46]], { color: '#ffffff' })],
  },
  extintor: { nombre: 'Extintor', cat: 'Seguridad', w: 0.5, h: 0.5, capa: 'SEGURIDAD', prims: [R(0, 0, 0.5, 0.5, { fill: '#e53935', color: '#e53935' }), T(0.25, 0.32, 'E', 0.28, { color: '#ffffff' })] },
  hidrante: { nombre: 'Hidrante', cat: 'Seguridad', w: 0.7, h: 0.7, capa: 'SEGURIDAD', prims: [C(0.35, 0.35, 0.35, { fill: '#e53935', color: '#e53935' }), T(0.35, 0.46, 'H', 0.32, { color: '#ffffff' })] },
  botiquin: {
    nombre: 'Botiquín', cat: 'Seguridad', w: 0.6, h: 0.6, capa: 'SEGURIDAD',
    prims: [R(0, 0, 0.6, 0.6, { fill: '#43a047', color: '#43a047' }), L(0.3, 0.12, 0.3, 0.48, { color: '#ffffff' }), L(0.12, 0.3, 0.48, 0.3, { color: '#ffffff' })],
  },
  reunion: { nombre: 'Punto de reunión', cat: 'Seguridad', w: 1.4, h: 1.4, capa: 'SEGURIDAD', prims: [C(0.7, 0.7, 0.7, { fill: '#2e7d32', color: '#2e7d32' }), T(0.7, 0.82, 'PR', 0.45, { color: '#ffffff' })] },
  tablero: {
    nombre: 'Tablero eléctrico', cat: 'Seguridad', w: 0.8, h: 0.4, capa: 'SEGURIDAD',
    prims: [R(0, 0, 0.8, 0.4, { fill: '#fdd835' }), P([[0.45, 0.04], [0.28, 0.22], [0.4, 0.22], [0.34, 0.36], [0.54, 0.16], [0.42, 0.16]], { fill: INK })],
  },
  // ---- Producción
  puesto: { nombre: 'Puesto', cat: 'Producción', w: 1.5, h: 1.5, capa: 'PUESTOS', prims: [R(0, 0, 1.5, 1.5)] },
  maquina: { nombre: 'Máquina', cat: 'Producción', w: 2, h: 1.5, capa: 'PUESTOS', prims: [R(0, 0, 2, 1.5), C(0.55, 0.75, 0.3), L(1.1, 0.5, 1.7, 0.5), L(1.1, 1, 1.7, 1)] },
  mesa: { nombre: 'Mesa / banco', cat: 'Producción', w: 1.6, h: 0.8, capa: 'PUESTOS', prims: [R(0, 0, 1.6, 0.8)] },
  cinta: { nombre: 'Cinta transportadora', cat: 'Producción', w: 4, h: 0.8, capa: 'PUESTOS', prims: [R(0, 0, 4, 0.8), C(0.4, 0.4, 0.25), C(3.6, 0.4, 0.25)] },
  carro: { nombre: 'Carro', cat: 'Producción', w: 1.2, h: 0.8, capa: 'PUESTOS', prims: [R(0, 0, 1.2, 0.8), C(0.2, 0.8, 0.08), C(1, 0.8, 0.08)] },
  // ---- Almacenaje
  estanteria: {
    nombre: 'Estantería', cat: 'Almacenaje', w: 3, h: 0.8, capa: 'ALMACEN',
    prims: [R(0, 0, 3, 0.8), L(1, 0, 1, 0.8), L(2, 0, 2, 0.8), L(0, 0, 3, 0.8, { color: '#b0bec5' }), L(3, 0, 0, 0.8, { color: '#b0bec5' })],
  },
  rack: { nombre: 'Rack', cat: 'Almacenaje', w: 2.7, h: 1.1, capa: 'ALMACEN', prims: [R(0, 0, 2.7, 1.1), L(0.9, 0, 0.9, 1.1), L(1.8, 0, 1.8, 1.1), L(0, 0.55, 2.7, 0.55)] },
  palet: { nombre: 'Palet', cat: 'Almacenaje', w: 1.2, h: 1, capa: 'ALMACEN', prims: [R(0, 0, 1.2, 1), L(0, 0.33, 1.2, 0.33), L(0, 0.66, 1.2, 0.66)] },
  contenedor: { nombre: 'Contenedor', cat: 'Almacenaje', w: 1.2, h: 0.8, capa: 'ALMACEN', prims: [R(0, 0, 1.2, 0.8), R(0.1, 0.1, 1, 0.6)] },
  pulmon: { nombre: 'Zona pulmón', cat: 'Almacenaje', w: 3, h: 2, capa: 'ALMACEN', prims: [R(0, 0, 3, 2, { dash: true }), T(1.5, 1.1, 'PULMÓN', 0.35)] },
}

export const SIMBOLO_IDS = Object.keys(SIMBOLOS)

export const TIPOS_ZONA = {
  pasillo: { nombre: 'Pasillo (circulación)', color: '#eceff1', capa: 'PASILLOS' },
  produccion: { nombre: 'Producción', color: '#ffe0b2', capa: 'ZONAS' },
  preformado: { nombre: 'Preformado', color: '#f8bbd0', capa: 'ZONAS' },
  tuberias: { nombre: 'Tuberías', color: '#b3e5fc', capa: 'ZONAS' },
  soldadura: { nombre: 'Soldadura', color: '#ffe0b2', capa: 'ZONAS' },
  calidad: { nombre: 'Calidad', color: '#e1bee7', capa: 'ZONAS' },
  almacen: { nombre: 'Almacén', color: '#c8e6c9', capa: 'ZONAS' },
  otro: { nombre: 'Otro', color: '#e3f2fd', capa: 'ZONAS' },
}

export const ESTILOS_LINEA = {
  continua: { nombre: 'Continua', dash: null, dxf: 'CONTINUOUS' },
  punteada: { nombre: 'Punteada', dash: [6, 4], dxf: 'DASHED' },
  trazopunto: { nombre: 'Trazo y punto', dash: [12, 4, 2, 4], dxf: 'DASHDOT' },
}

export const GROSORES = [
  { v: 0.25, nombre: 'Fino · 0,25', px: 1.2 },
  { v: 0.5, nombre: 'Medio · 0,5', px: 2.6 },
  { v: 1, nombre: 'Grueso · 1,0', px: 5 },
]

export const COLORES = [
  { v: '#2b3547', nombre: 'Negro' },
  { v: '#1a73e8', nombre: 'Azul' },
  { v: '#e53935', nombre: 'Rojo' },
  { v: '#43a047', nombre: 'Verde' },
  { v: '#8d6e63', nombre: 'Marrón' },
]

// Convierte un punto local del símbolo (caja w × h base) a coordenadas del plano,
// teniendo en cuenta tamaño y rotación del símbolo colocado.
export function simAMundo(el, base, lx, ly) {
  const sx = (el.w || base.w) / base.w
  const sy = (el.h || base.h) / base.h
  const px = (lx - base.w / 2) * sx
  const py = (ly - base.h / 2) * sy
  const a = ((el.rot || 0) * Math.PI) / 180
  return [el.x + px * Math.cos(a) - py * Math.sin(a), el.y + px * Math.sin(a) + py * Math.cos(a)]
}

// Lista de figuras ya transformadas al plano (para PDF y DXF)
export function simFiguras(el) {
  const base = SIMBOLOS[el.simbolo]
  if (!base) return []
  const f = (x, y) => simAMundo(el, base, x, y)
  const sc = Math.min((el.w || base.w) / base.w, (el.h || base.h) / base.h)
  const out = []
  for (const p of base.prims) {
    if (p.k === 'rect') out.push({ k: 'poly', cerrado: true, pts: [f(p.x, p.y), f(p.x + p.w, p.y), f(p.x + p.w, p.y + p.h), f(p.x, p.y + p.h)], fill: p.fill, color: p.color, dash: p.dash })
    else if (p.k === 'line') out.push({ k: 'poly', cerrado: false, pts: [f(p.x1, p.y1), f(p.x2, p.y2)], color: p.color, dash: p.dash })
    else if (p.k === 'poly') out.push({ k: 'poly', cerrado: !!p.fill, pts: p.pts.map(([x, y]) => f(x, y)), fill: p.fill, color: p.color, dash: p.dash })
    else if (p.k === 'circle') out.push({ k: 'circle', c: f(p.cx, p.cy), r: p.r * sc, fill: p.fill, color: p.color })
    else if (p.k === 'text') out.push({ k: 'text', p: f(p.x, p.y), t: p.t, size: p.size * sc, color: p.color })
  }
  return out
}
