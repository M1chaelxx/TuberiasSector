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

export const CATEGORIAS = ['Estructura', 'Seguridad', 'Producción', 'Almacenaje', 'Logística', 'Oficina', 'Servicios', 'Calidad', 'Señales']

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

  // ================= V319: baúl ampliado =================
  // ---- Estructura
  columna_redonda: { nombre: 'Columna redonda', cat: 'Estructura', w: 0.6, h: 0.6, capa: 'SIMBOLOS', prims: [C(0.3, 0.3, 0.3, { fill: INK })] },
  pared: { nombre: 'Pared (tramo)', cat: 'Estructura', w: 3, h: 0.2, capa: 'SIMBOLOS', prims: [R(0, 0, 3, 0.2, { fill: INK })] },
  puerta_doble: {
    nombre: 'Puerta doble', cat: 'Estructura', w: 2, h: 1, capa: 'PUERTAS',
    prims: [L(0, 1, 2, 1, { color: '#2e7d32' }), L(0, 1, 0, 0, { color: '#2e7d32' }), L(2, 1, 2, 0, { color: '#2e7d32' }), P(arco(0, 1, 1, -90, 0), { color: '#2e7d32', dash: true }), P(arco(2, 1, 1, 180, 270), { color: '#2e7d32', dash: true })],
  },
  puerta_corrediza: { nombre: 'Puerta corrediza', cat: 'Estructura', w: 1.8, h: 0.3, capa: 'PUERTAS', prims: [R(0, 0, 0.9, 0.12, { fill: '#cfd8dc', color: '#2e7d32' }), R(0.9, 0.18, 0.9, 0.12, { fill: '#cfd8dc', color: '#2e7d32' })] },
  rampa: { nombre: 'Rampa', cat: 'Estructura', w: 3, h: 1.5, capa: 'SIMBOLOS', prims: [R(0, 0, 3, 1.5), L(0, 0, 3, 0.75), L(0, 1.5, 3, 0.75), P([[2.3, 0.45], [2.8, 0.75], [2.3, 1.05]])] },
  montacarga: { nombre: 'Montacarga / ascensor', cat: 'Estructura', w: 2, h: 2, capa: 'SIMBOLOS', prims: [R(0, 0, 2, 2), L(0, 0, 2, 2), L(2, 0, 0, 2), T(1, 1.1, 'MC', 0.4)] },
  nivel: { nombre: 'Desnivel / escalón', cat: 'Estructura', w: 2, h: 0.5, capa: 'SIMBOLOS', prims: [R(0, 0, 2, 0.5, { dash: true }), L(0, 0.17, 2, 0.17), L(0, 0.33, 2, 0.33)] },
  // ---- Seguridad
  lavaojos: { nombre: 'Lavaojos / ducha', cat: 'Seguridad', w: 0.7, h: 0.7, capa: 'SEGURIDAD', prims: [R(0, 0, 0.7, 0.7, { fill: '#2e7d32', color: '#2e7d32' }), C(0.35, 0.35, 0.18, { fill: '#ffffff', color: '#ffffff' }), C(0.35, 0.35, 0.07, { fill: '#2e7d32', color: '#2e7d32' })] },
  pulsador: { nombre: 'Pulsador de alarma', cat: 'Seguridad', w: 0.5, h: 0.5, capa: 'SEGURIDAD', prims: [R(0, 0, 0.5, 0.5, { fill: '#e53935', color: '#e53935' }), C(0.25, 0.25, 0.14, { fill: '#ffffff', color: '#ffffff' })] },
  sirena: { nombre: 'Sirena / alarma', cat: 'Seguridad', w: 0.6, h: 0.6, capa: 'SEGURIDAD', prims: [C(0.3, 0.3, 0.3, { fill: '#e53935', color: '#e53935' }), P(arco(0.3, 0.3, 0.18, 200, 340, 6), { color: '#ffffff' })] },
  peligro: { nombre: 'Señal de peligro', cat: 'Seguridad', w: 0.8, h: 0.7, capa: 'SEGURIDAD', prims: [P([[0.4, 0.02], [0.78, 0.68], [0.02, 0.68]], { fill: '#fdd835' }), T(0.4, 0.56, '!', 0.4)] },
  epp: { nombre: 'EPP obligatorio', cat: 'Seguridad', w: 0.7, h: 0.7, capa: 'SEGURIDAD', prims: [C(0.35, 0.35, 0.35, { fill: '#1a73e8', color: '#1a73e8' }), T(0.35, 0.44, 'EPP', 0.24, { color: '#ffffff' })] },
  prohibido: { nombre: 'Prohibido', cat: 'Seguridad', w: 0.7, h: 0.7, capa: 'SEGURIDAD', prims: [C(0.35, 0.35, 0.33, { fill: '#ffffff', color: '#e53935' }), L(0.12, 0.58, 0.58, 0.12, { color: '#e53935' })] },
  camara: { nombre: 'Cámara de seguridad', cat: 'Seguridad', w: 0.6, h: 0.5, capa: 'SEGURIDAD', prims: [R(0, 0.1, 0.4, 0.3, { fill: INK }), P([[0.4, 0.25], [0.6, 0.08], [0.6, 0.42]], { fill: INK })] },
  kit_derrame: { nombre: 'Kit antiderrame', cat: 'Seguridad', w: 0.8, h: 0.6, capa: 'SEGURIDAD', prims: [R(0, 0, 0.8, 0.6, { fill: '#fdd835' }), T(0.4, 0.4, 'KD', 0.3)] },
  camilla: { nombre: 'Camilla', cat: 'Seguridad', w: 1.9, h: 0.6, capa: 'SEGURIDAD', prims: [R(0, 0, 1.9, 0.6), R(0.1, 0.1, 0.35, 0.4), L(0.5, 0.3, 1.8, 0.3)] },
  // ---- Producción
  soldadora: { nombre: 'Soldadora', cat: 'Producción', w: 1.6, h: 1.2, capa: 'PUESTOS', prims: [R(0, 0, 1.6, 1.2), P([[0.95, 0.12], [0.55, 0.65], [0.8, 0.65], [0.65, 1.08], [1.1, 0.5], [0.85, 0.5]], { fill: '#fdd835' })] },
  curvadora: { nombre: 'Curvadora de caño', cat: 'Producción', w: 2.2, h: 1.6, capa: 'PUESTOS', prims: [R(0, 0, 2.2, 1.6), C(0.8, 0.8, 0.5), C(0.8, 0.8, 0.12), L(1.3, 0.8, 2.1, 0.8)] },
  cortadora: { nombre: 'Cortadora de caño', cat: 'Producción', w: 2.5, h: 1, capa: 'PUESTOS', prims: [R(0, 0, 2.5, 1), C(1.5, 0.5, 0.3), L(0.2, 0.5, 1.2, 0.5), L(1.8, 0.5, 2.3, 0.5)] },
  horno: { nombre: 'Horno / estufa', cat: 'Producción', w: 2, h: 1.6, capa: 'PUESTOS', prims: [R(0, 0, 2, 1.6), R(0.2, 0.2, 0.7, 0.5), R(1.1, 0.2, 0.7, 0.5), R(0.2, 0.9, 0.7, 0.5), R(1.1, 0.9, 0.7, 0.5)] },
  prensa: { nombre: 'Prensa', cat: 'Producción', w: 1.4, h: 1.4, capa: 'PUESTOS', prims: [R(0, 0, 1.4, 1.4), R(0.45, 0.45, 0.5, 0.5, { fill: '#cfd8dc' }), L(0.7, 0.1, 0.7, 0.45)] },
  robot: { nombre: 'Robot / brazo', cat: 'Producción', w: 1.6, h: 1.6, capa: 'PUESTOS', prims: [C(0.8, 0.8, 0.8), C(0.8, 0.8, 0.22, { fill: '#cfd8dc' }), L(0.8, 0.8, 1.45, 0.4), C(1.45, 0.4, 0.1, { fill: INK })] },
  prueba_fuga: { nombre: 'Prueba de fuga', cat: 'Producción', w: 2, h: 1.5, capa: 'PUESTOS', prims: [R(0, 0, 2, 1.5), T(1, 0.9, 'FUGA', 0.35)] },
  compresor: { nombre: 'Compresor', cat: 'Producción', w: 1.4, h: 0.9, capa: 'PUESTOS', prims: [R(0, 0, 1.4, 0.9), C(0.45, 0.45, 0.3), R(0.9, 0.2, 0.4, 0.5)] },
  bomba_vacio: { nombre: 'Bomba de vacío', cat: 'Producción', w: 1, h: 0.8, capa: 'PUESTOS', prims: [R(0, 0, 1, 0.8), T(0.5, 0.55, 'V', 0.4)] },
  mesa_giratoria: { nombre: 'Mesa giratoria', cat: 'Producción', w: 2, h: 2, capa: 'PUESTOS', prims: [C(1, 1, 1), C(1, 1, 0.12, { fill: INK }), L(1, 1, 1, 0.1), L(1, 1, 1.7, 1.7), L(1, 1, 0.3, 1.7)] },
  puesto_sentado: { nombre: 'Puesto sentado', cat: 'Producción', w: 1.6, h: 1.3, capa: 'PUESTOS', prims: [R(0, 0, 1.6, 0.8), C(0.8, 1.05, 0.22)] },
  linea_montaje: { nombre: 'Línea de montaje', cat: 'Producción', w: 6, h: 1.2, capa: 'PUESTOS', prims: [R(0, 0, 6, 1.2), L(0, 0.6, 6, 0.6, { dash: true }), ...[1, 2, 3, 4, 5].map(i => L(i, 0, i, 1.2))] },
  carro_herr: { nombre: 'Carro de herramientas', cat: 'Producción', w: 0.8, h: 0.6, capa: 'PUESTOS', prims: [R(0, 0, 0.8, 0.6), L(0, 0.2, 0.8, 0.2), L(0, 0.4, 0.8, 0.4)] },
  // ---- Almacenaje
  estanteria_doble: { nombre: 'Estantería doble', cat: 'Almacenaje', w: 3, h: 1.4, capa: 'ALMACEN', prims: [R(0, 0, 3, 0.65), R(0, 0.75, 3, 0.65), L(1, 0, 1, 0.65), L(2, 0, 2, 0.65), L(1, 0.75, 1, 1.4), L(2, 0.75, 2, 1.4)] },
  gondola: { nombre: 'Góndola', cat: 'Almacenaje', w: 2, h: 0.6, capa: 'ALMACEN', prims: [R(0, 0, 2, 0.6), L(0, 0.3, 2, 0.3), L(1, 0, 1, 0.6)] },
  tambor: { nombre: 'Tambor', cat: 'Almacenaje', w: 0.6, h: 0.6, capa: 'ALMACEN', prims: [C(0.3, 0.3, 0.3), C(0.3, 0.3, 0.2)] },
  jaula: { nombre: 'Jaula / contenedor', cat: 'Almacenaje', w: 1.2, h: 1.2, capa: 'ALMACEN', prims: [R(0, 0, 1.2, 1.2), L(0, 0, 1.2, 1.2), L(1.2, 0, 0, 1.2)] },
  caja: { nombre: 'Caja', cat: 'Almacenaje', w: 0.6, h: 0.4, capa: 'ALMACEN', prims: [R(0, 0, 0.6, 0.4), L(0, 0.13, 0.6, 0.13)] },
  pila_cajas: { nombre: 'Pila de cajas', cat: 'Almacenaje', w: 1.2, h: 0.8, capa: 'ALMACEN', prims: [R(0, 0, 0.6, 0.4), R(0.6, 0, 0.6, 0.4), R(0, 0.4, 0.6, 0.4), R(0.6, 0.4, 0.6, 0.4)] },
  contenedor_mar: { nombre: 'Contenedor marítimo', cat: 'Almacenaje', w: 6, h: 2.4, capa: 'ALMACEN', prims: [R(0, 0, 6, 2.4), ...[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5].map(i => L(i, 0, i, 2.4, { color: '#b0bec5' })), T(3, 1.4, 'CONTENEDOR', 0.5)] },
  // ---- Logística
  autoelevador: { nombre: 'Autoelevador', cat: 'Logística', w: 2.6, h: 1.2, capa: 'LOGISTICA', prims: [R(0, 0.1, 1.6, 1), R(1.6, 0.15, 1, 0.1, { fill: INK }), R(1.6, 0.95, 1, 0.1, { fill: INK }), R(0.2, 0.3, 0.8, 0.6, { fill: '#cfd8dc' })] },
  zorra: { nombre: 'Zorra manual', cat: 'Logística', w: 1.6, h: 0.6, capa: 'LOGISTICA', prims: [R(0, 0.05, 1.3, 0.1, { fill: INK }), R(0, 0.45, 1.3, 0.1, { fill: INK }), L(1.3, 0.1, 1.6, 0.3), L(1.3, 0.5, 1.6, 0.3)] },
  apilador: { nombre: 'Apilador', cat: 'Logística', w: 1.2, h: 2.2, capa: 'LOGISTICA', prims: [R(0, 0, 1.2, 1), R(0.1, 1, 0.1, 1.2, { fill: INK }), R(1, 1, 0.1, 1.2, { fill: INK })] },
  tren_logistico: { nombre: 'Tren logístico', cat: 'Logística', w: 4, h: 0.9, capa: 'LOGISTICA', prims: [R(0, 0, 1.2, 0.9), R(1.4, 0.05, 1.2, 0.8), R(2.8, 0.05, 1.2, 0.8), L(1.2, 0.45, 1.4, 0.45), L(2.6, 0.45, 2.8, 0.45)] },
  agv: { nombre: 'AGV (robot de transporte)', cat: 'Logística', w: 1.1, h: 0.8, capa: 'LOGISTICA', prims: [R(0, 0, 1.1, 0.8), T(0.55, 0.52, 'AGV', 0.3)] },
  muelle: { nombre: 'Muelle de carga', cat: 'Logística', w: 3.5, h: 1.2, capa: 'LOGISTICA', prims: [R(0, 0, 3.5, 1.2, { dash: true }), T(1.75, 0.75, 'MUELLE', 0.4)] },
  camion: { nombre: 'Camión', cat: 'Logística', w: 8, h: 2.5, capa: 'LOGISTICA', prims: [R(0, 0, 6.2, 2.5), R(6.3, 0.3, 1.7, 1.9, { fill: '#cfd8dc' }), C(1.2, 2.5, 0.35, { fill: INK }), C(5, 2.5, 0.35, { fill: INK })] },
  bascula: { nombre: 'Báscula', cat: 'Logística', w: 2, h: 2, capa: 'LOGISTICA', prims: [R(0, 0, 2, 2), R(0.2, 0.2, 1.6, 1.6, { dash: true }), T(1, 1.15, 'KG', 0.5)] },
  carga: { nombre: 'Zona de carga/descarga', cat: 'Logística', w: 3, h: 2, capa: 'LOGISTICA', prims: [R(0, 0, 3, 2, { dash: true }), T(1.5, 1.15, 'CARGA', 0.4)] },
  // ---- Oficina
  escritorio: { nombre: 'Escritorio', cat: 'Oficina', w: 1.4, h: 1.1, capa: 'OFICINA', prims: [R(0, 0, 1.4, 0.7), R(0.5, 0.1, 0.4, 0.3), C(0.7, 0.9, 0.2)] },
  silla: { nombre: 'Silla', cat: 'Oficina', w: 0.5, h: 0.5, capa: 'OFICINA', prims: [C(0.25, 0.25, 0.22), L(0.05, 0.05, 0.45, 0.05)] },
  mesa_reunion: { nombre: 'Mesa de reunión', cat: 'Oficina', w: 3.2, h: 1.6, capa: 'OFICINA', prims: [R(0.3, 0.4, 2.6, 0.8), ...[0.7, 1.5, 2.3].flatMap(x => [C(x, 0.18, 0.15), C(x, 1.42, 0.15)])] },
  armario: { nombre: 'Armario / archivo', cat: 'Oficina', w: 1, h: 0.5, capa: 'OFICINA', prims: [R(0, 0, 1, 0.5), L(0.5, 0, 0.5, 0.5), L(0, 0, 1, 0.5, { color: '#b0bec5' })] },
  impresora: { nombre: 'Impresora', cat: 'Oficina', w: 0.6, h: 0.5, capa: 'OFICINA', prims: [R(0, 0.1, 0.6, 0.4), R(0.1, 0, 0.4, 0.15)] },
  pizarra: { nombre: 'Pizarra / tablero visual', cat: 'Oficina', w: 1.5, h: 0.12, capa: 'OFICINA', prims: [R(0, 0, 1.5, 0.12, { fill: '#e3f2fd' })] },
  computadora: { nombre: 'Computadora', cat: 'Oficina', w: 0.6, h: 0.5, capa: 'OFICINA', prims: [R(0.1, 0, 0.4, 0.3), R(0.2, 0.3, 0.2, 0.08), R(0.05, 0.38, 0.5, 0.12)] },
  // ---- Servicios
  vestuario: { nombre: 'Vestuario', cat: 'Servicios', w: 3, h: 2, capa: 'SIMBOLOS', prims: [R(0, 0, 3, 2), R(0.2, 1.4, 2.6, 0.3), T(1.5, 0.9, 'VESTUARIO', 0.28)] },
  lockers: { nombre: 'Lockers / taquillas', cat: 'Servicios', w: 2, h: 0.5, capa: 'SIMBOLOS', prims: [R(0, 0, 2, 0.5), ...[0.4, 0.8, 1.2, 1.6].map(i => L(i, 0, i, 0.5))] },
  enfermeria: { nombre: 'Enfermería', cat: 'Servicios', w: 3, h: 2.5, capa: 'SIMBOLOS', prims: [R(0, 0, 3, 2.5), L(1.5, 0.6, 1.5, 1.6, { color: '#43a047' }), L(1, 1.1, 2, 1.1, { color: '#43a047' })] },
  bebedero: { nombre: 'Bebedero', cat: 'Servicios', w: 0.5, h: 0.5, capa: 'SIMBOLOS', prims: [C(0.25, 0.25, 0.25, { fill: '#e3f2fd' }), T(0.25, 0.34, 'B', 0.28)] },
  lavamanos: { nombre: 'Lavamanos', cat: 'Servicios', w: 0.8, h: 0.5, capa: 'SIMBOLOS', prims: [R(0, 0, 0.8, 0.5), C(0.4, 0.28, 0.16)] },
  cocina: { nombre: 'Cocina / kitchenette', cat: 'Servicios', w: 2.5, h: 1.2, capa: 'SIMBOLOS', prims: [R(0, 0, 2.5, 1.2), C(0.45, 0.4, 0.15), C(1, 0.4, 0.15), R(1.5, 0.2, 0.7, 0.5)] },
  expendedora: { nombre: 'Máquina expendedora', cat: 'Servicios', w: 0.9, h: 0.8, capa: 'SIMBOLOS', prims: [R(0, 0, 0.9, 0.8), R(0.1, 0.1, 0.5, 0.6, { fill: '#e3f2fd' }), T(0.75, 0.45, 'E', 0.2)] },
  sala_reunion: { nombre: 'Sala de reuniones', cat: 'Servicios', w: 5, h: 4, capa: 'SIMBOLOS', prims: [R(0, 0, 5, 4), R(1, 1.3, 3, 1.4), T(2.5, 3.5, 'REUNIONES', 0.3)] },
  // ---- Calidad
  inspeccion: { nombre: 'Mesa de inspección', cat: 'Calidad', w: 2, h: 1, capa: 'CALIDAD', prims: [R(0, 0, 2, 1), C(1.4, 0.5, 0.25), L(1.58, 0.68, 1.8, 0.9)] },
  metrologia: { nombre: 'Metrología', cat: 'Calidad', w: 2, h: 1.2, capa: 'CALIDAD', prims: [R(0, 0, 2, 1.2), T(1, 0.75, 'METROL.', 0.3)] },
  retencion: { nombre: 'Zona de retención', cat: 'Calidad', w: 3, h: 2, capa: 'CALIDAD', prims: [R(0, 0, 3, 2, { dash: true, color: '#e53935' }), T(1.5, 1.15, 'RETENCIÓN', 0.35, { color: '#e53935' })] },
  cuarentena: { nombre: 'Cuarentena / rechazo', cat: 'Calidad', w: 3, h: 2, capa: 'CALIDAD', prims: [R(0, 0, 3, 2, { dash: true, color: '#fb8c00' }), T(1.5, 1.15, 'CUARENTENA', 0.32, { color: '#fb8c00' })] },
  // ---- Señales
  flecha: { nombre: 'Flecha de sentido', cat: 'Señales', w: 1.5, h: 0.7, capa: 'SENALES', prims: [P([[0, 0.25], [1, 0.25], [1, 0.05], [1.5, 0.35], [1, 0.65], [1, 0.45], [0, 0.45]], { fill: '#1a73e8', color: '#1a73e8' })] },
  flecha_doble: { nombre: 'Flecha doble sentido', cat: 'Señales', w: 2, h: 0.7, capa: 'SENALES', prims: [P([[0, 0.35], [0.4, 0.05], [0.4, 0.25], [1.6, 0.25], [1.6, 0.05], [2, 0.35], [1.6, 0.65], [1.6, 0.45], [0.4, 0.45], [0.4, 0.65]], { fill: '#1a73e8', color: '#1a73e8' })] },
  peatonal: { nombre: 'Cruce peatonal', cat: 'Señales', w: 2, h: 1, capa: 'SENALES', prims: [...[0, 0.4, 0.8, 1.2, 1.6].map(x => R(x, 0, 0.3, 1, { fill: '#fdd835', color: '#fdd835' }))] },
  alto: { nombre: 'Alto / STOP', cat: 'Señales', w: 0.8, h: 0.8, capa: 'SENALES', prims: [P([[0.25, 0], [0.55, 0], [0.8, 0.25], [0.8, 0.55], [0.55, 0.8], [0.25, 0.8], [0, 0.55], [0, 0.25]], { fill: '#e53935', color: '#e53935' }), T(0.4, 0.5, 'STOP', 0.2, { color: '#ffffff' })] },
  velocidad: { nombre: 'Velocidad máxima', cat: 'Señales', w: 0.7, h: 0.7, capa: 'SENALES', prims: [C(0.35, 0.35, 0.35, { fill: '#ffffff', color: '#e53935' }), T(0.35, 0.45, '10', 0.3)] },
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


// ---------------------------------------------------------------- tipos de zona editables
// Cada layout puede tener su propia lista (doc.tiposZona). Si no la tiene se usan los de fábrica.
// "pasillo" no se edita (los recorridos dependen de él) y "otro" no se puede borrar.
export function tiposZonaDe(doc) {
  const t = doc && doc.tiposZona
  if (!t || typeof t !== 'object') return TIPOS_ZONA
  return { ...t, pasillo: TIPOS_ZONA.pasillo, otro: t.otro || TIPOS_ZONA.otro }
}
export const tipoZonaDe = (tipos, k) => tipos[k] || tipos.otro || TIPOS_ZONA.otro

// Datos de la leyenda: tipos de zona usados y símbolos usados (con cantidad)
export function datosLeyenda(doc) {
  const tipos = tiposZonaDe(doc)
  const els = (doc && doc.elementos) || []
  const zonas = []
  const vistas = new Set()
  for (const e of els) {
    if (e.t !== 'zone') continue
    const k = tipos[e.tipo] ? e.tipo : 'otro'
    if (vistas.has(k)) continue
    vistas.add(k)
    zonas.push({ id: k, nombre: tipos[k].nombre, color: tipos[k].color, pasillo: k === 'pasillo' })
  }
  const cuenta = {}
  for (const e of els) if (e.t === 'sym' && SIMBOLOS[e.simbolo]) cuenta[e.simbolo] = (cuenta[e.simbolo] || 0) + 1
  const simbolos = Object.keys(cuenta)
    .sort((a, b) => SIMBOLOS[a].nombre.localeCompare(SIMBOLOS[b].nombre, 'es'))
    .map(id => ({ id, nombre: SIMBOLOS[id].nombre, n: cuenta[id] }))
  return { zonas, simbolos }
}

// ---------------------------------------------------------------- rótulo (cajetín) del PDF
export const PLANTILLAS_ROTULO = {
  estandar: { nombre: 'Estándar', desc: 'Una fila: plano, escala, fecha, revisión y quién dibujó', alto: 20, filas: 1 },
  completo: { nombre: 'Completo', desc: 'Dos filas, con lugar para más datos (proyecto, sector, aprobó…)', alto: 30, filas: 2 },
  compacto: { nombre: 'Compacto', desc: 'Una fila baja, ocupa menos hoja', alto: 12, filas: 1 },
  ninguno: { nombre: 'Sin rótulo', desc: 'Solo el dibujo', alto: 0, filas: 0 },
}

// Campos opcionales que se pueden prender/apagar. `fijo` = siempre está.
export const CAMPOS_ROTULO = [
  { id: 'plano', tit: 'PLANO', fijo: true, peso: 3 },
  { id: 'escala', tit: 'ESCALA', auto: 'La escala se calcula sola' },
  { id: 'fecha', tit: 'FECHA', ayuda: 'Vacío = fecha de hoy' },
  { id: 'rev', tit: 'REVISIÓN', ayuda: 'Ej: A, B, 02' },
  { id: 'dibujo', tit: 'DIBUJÓ', ayuda: 'Vacío = tu nombre' },
  { id: 'aprobo', tit: 'APROBÓ' },
  { id: 'proyecto', tit: 'PROYECTO' },
  { id: 'sector', tit: 'SECTOR' },
  { id: 'libre1', tit: 'CAMPO 1', libre: true },
  { id: 'libre2', tit: 'CAMPO 2', libre: true },
]

export const ROTULO_DEFAULT = {
  plantilla: 'estandar',
  pie: 'Midea Carrier · Planta Río Grande · TubySol · Medidas en metros',
  campos: { escala: true, fecha: true, rev: true, dibujo: true },
  valores: {},
  titulos: {},
}

export function rotuloDe(doc) {
  const r = (doc && doc.rotulo) || {}
  return {
    plantilla: PLANTILLAS_ROTULO[r.plantilla] ? r.plantilla : 'estandar',
    pie: r.pie != null ? r.pie : ROTULO_DEFAULT.pie,
    campos: r.campos || ROTULO_DEFAULT.campos,
    valores: r.valores || {},
    titulos: r.titulos || {},
  }
}

// Celdas que se dibujan, en orden: [{id, tit, val, peso}]
export function celdasRotulo(doc, { usuario = '', escala = '' } = {}) {
  const r = rotuloDe(doc)
  const out = []
  for (const c of CAMPOS_ROTULO) {
    if (!c.fijo && !r.campos[c.id]) continue
    let val = ''
    if (c.id === 'plano') val = (doc && doc.nombre) || 'Layout de planta'
    else if (c.id === 'escala') val = escala
    else if (c.id === 'fecha') val = r.valores.fecha || new Date().toLocaleDateString('es-AR')
    else if (c.id === 'rev') val = (doc && doc.rev) || 'A'
    else if (c.id === 'dibujo') val = r.valores.dibujo || usuario || '—'
    else val = r.valores[c.id] || ''
    out.push({ id: c.id, tit: (c.libre && r.titulos[c.id]) || c.tit, val: String(val), peso: c.peso || (c.id === 'proyecto' ? 2 : 1.3) })
  }
  return out
}

// Reparte las celdas en filas según la plantilla (la primera fila lleva el plano)
export function filasRotulo(celdas, plantilla) {
  const n = (PLANTILLAS_ROTULO[plantilla] || PLANTILLAS_ROTULO.estandar).filas
  if (n <= 1 || celdas.length <= 3) return [celdas]
  const resto = celdas.slice(1)
  const k = Math.ceil(resto.length / 2)
  return [[celdas[0], ...resto.slice(0, k)], resto.slice(k)].filter(f => f.length)
}
