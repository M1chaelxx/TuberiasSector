import { useState, useRef, useEffect, useMemo } from 'react'
import {
  uid, fmtM, parseM, dist, snapV, tramos, polyLen, pointInPoly, distPuntoSeg, centroide,
  esquinas, cajaDe, cajaTotal, centroEl, distEntre, calcRecorrido, trasladar,
} from './layoutGeom'
import {
  SIMBOLOS, SIMBOLO_IDS, CATEGORIAS, TIPOS_ZONA, ESTILOS_LINEA, GROSORES, COLORES,
  tiposZonaDe, tipoZonaDe, datosLeyenda,
  PLANTILLAS_ROTULO, CAMPOS_ROTULO, rotuloDe, celdasRotulo, filasRotulo,
} from './layoutSymbols'
import { exportarLayoutPDF, exportarLayoutDXF, resumenZona } from './layoutExport'
import { calcularGuias } from './layoutGuias'

export const LAYOUT_VACIO = { nombre: 'Layout de planta', rev: 'A', elementos: [], recorridos: [], fondo: null, velocidad: 1.2 }

const CAPAS = [
  ['fondo', 'Plano de fondo'], ['zonas', 'Zonas'], ['pasillos', 'Pasillos'], ['lineas', 'Paredes y líneas'],
  ['simbolos', 'Símbolos y puestos'], ['cotas', 'Cotas'], ['textos', 'Textos y puntos'], ['recorridos', 'Recorridos'],
]

const HERR = [
  ['select', '↖', 'Seleccionar'], ['multi', '☑', 'Selección múltiple'], ['line', '⌁', 'Línea / conector'], ['rect', '▭', 'Rectángulo'],
  ['zone', '▦', 'Zona'], ['pasillo', '⇔', 'Pasillo'], ['cota', '↔', 'Cota'], ['texto', 'T', 'Texto'],
  ['poi', '◉', 'Punto de interés'], ['recorrido', '↝', 'Recorrido'], ['medir', '📏', 'Medir entre elementos'], ['borrar', '✕', 'Borrar'],
]

const AYUDA = {
  select: 'Tocá un elemento para editarlo. Arrastrá para moverlo; los cuadraditos mueven cada punto.',
  multi: 'Tocá elementos para sumarlos o sacarlos, o arrastrá un recuadro sobre un grupo. Con varios elegidos podés moverlos juntos, alinearlos y distribuirlos.',
  line: 'Tocá punto por punto. Doble toque o "Terminar" para cerrar el trazo.',
  rect: 'Arrastrá de una esquina a la opuesta.',
  zone: 'Tocá los vértices. Tocá el primero para cerrar la zona.',
  pasillo: 'Dibujá el pasillo como una zona: por ahí van los recorridos.',
  cota: 'Tocá dos puntos para medir y dejar la cota anotada.',
  texto: 'Tocá donde querés escribir.',
  poi: 'Tocá donde va el punto (ej: OMS-2) y poné el nombre.',
  recorrido: 'Tocá el elemento de origen y después el de destino.',
  medir: 'Tocá dos elementos (o dos puntos) para ver la distancia.',
  borrar: 'Tocá el elemento que querés borrar.',
  calib: 'Tocá dos puntos del plano de fondo cuya distancia real conozcas.',
}

const capaDe = e => (e.t === 'zone' ? (e.tipo === 'pasillo' ? 'pasillos' : 'zonas') : e.t === 'line' ? 'lineas' : e.t === 'sym' ? 'simbolos' : e.t === 'cota' ? 'cotas' : 'textos')
const nombreEl = e => e?.nombre || e?.texto || (e?.simbolo && SIMBOLOS[e.simbolo]?.nombre) || (e?.t === 'poi' ? 'Punto' : 'Punto libre')
const vertsDe = e => (e.t === 'line' || e.t === 'zone' ? e.pts : e.t === 'cota' ? [e.a, e.b] : e.t === 'poi' ? [[e.x, e.y]] : e.t === 'sym' ? esquinas(e) : [])
const clon = o => JSON.parse(JSON.stringify(o))

function NumInput({ value, onCommit, min, width = 78 }) {
  const [txt, setTxt] = useState(fmtM(value))
  const foco = useRef(false)
  useEffect(() => { if (!foco.current) setTxt(fmtM(value)) }, [value])
  const aplicar = () => {
    const v = parseM(txt)
    if (!Number.isNaN(v) && (min == null || v >= min)) onCommit(v)
    else setTxt(fmtM(value))
  }
  return (
    <input
      inputMode="decimal" value={txt} style={{ width }}
      onFocus={() => { foco.current = true }}
      onChange={e => setTxt(e.target.value)}
      onBlur={() => { foco.current = false; aplicar() }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
    />
  )
}

function Prims({ base, el }) {
  const st = { vectorEffect: 'non-scaling-stroke', strokeWidth: 1.4, strokeLinejoin: 'round' }
  const sx = (el.w || base.w) / base.w, sy = (el.h || base.h) / base.h
  return (
    <g transform={`translate(${el.x} ${el.y}) rotate(${el.rot || 0}) scale(${sx} ${sy}) translate(${-base.w / 2} ${-base.h / 2})`}>
      {base.prims.map((p, i) => {
        const stroke = p.color || '#2b3547'
        if (p.k === 'rect') return <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill={p.fill ?? (p.dash ? 'none' : '#fff')} stroke={stroke} strokeDasharray={p.dash ? '5 3' : undefined} {...st} />
        if (p.k === 'line') return <line key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={stroke} strokeDasharray={p.dash ? '4 3' : undefined} {...st} />
        if (p.k === 'circle') return <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill={p.fill ?? '#fff'} stroke={stroke} {...st} />
        if (p.k === 'poly') {
          const pts = p.pts.map(q => q.join(',')).join(' ')
          return p.fill ? <polygon key={i} points={pts} fill={p.fill} stroke={stroke} {...st} /> : <polyline key={i} points={pts} fill="none" stroke={stroke} strokeDasharray={p.dash ? '4 3' : undefined} {...st} />
        }
        if (p.k === 'text') return <text key={i} x={p.x} y={p.y} fontSize={p.size} textAnchor="middle" fill={p.color || '#2b3547'} fontWeight="700" style={{ pointerEvents: 'none' }}>{p.t}</text>
        return null
      })}
    </g>
  )
}

function Pill({ x, y, s, texto, color = '#1a73e8' }) {
  const w = (texto.length * 6.4 + 14) / s, h = 18 / s
  return (
    <g style={{ pointerEvents: 'none' }}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill={color} />
      <text x={x} y={y + 4 / s} fontSize={11 / s} textAnchor="middle" fill="#fff" fontWeight="700">{texto}</text>
    </g>
  )
}

export default function LayoutEditor({ initial, onChange, estado, onGuardar, usuario, onSubirFondo }) {
  const [doc, setDoc] = useState(() => ({ ...LAYOUT_VACIO, ...(initial || {}), elementos: initial?.elementos || [], recorridos: initial?.recorridos || [] }))
  const docRef = useRef(doc)
  docRef.current = doc
  const undo = useRef([])
  const redo = useRef([])
  const [, force] = useState(0)
  const primera = useRef(true)
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    onChange?.(doc)
  }, [doc]) // eslint-disable-line react-hooks/exhaustive-deps

  const [view, setView] = useState({ x: 50, y: 50, s: 24 })
  const viewRef = useRef(view)
  viewRef.current = view
  const [size, setSize] = useState({ w: 900, h: 600 })
  const wrapRef = useRef(null)
  const svgRef = useRef(null)

  const [tool, setTool] = useState('select')
  const [draft, setDraft] = useState([])
  const [rectIni, setRectIni] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [snapOn, setSnapOn] = useState(true)
  const [ortho, setOrtho] = useState(false)
  const [sel, setSel] = useState(null)
  const [estilo, setEstilo] = useState({ estilo: 'continua', grosor: 0.5, color: '#2b3547' })
  const [tipoZona, setTipoZona] = useState('produccion')
  const [rectModo, setRectModo] = useState('linea')
  const [capasOff, setCapasOff] = useState({})
  const [tab, setTab] = useState('props')
  const [abiertas, setAbiertas] = useState({})
  const [estiloAbierto, setEstiloAbierto] = useState(false)
  const [busca, setBusca] = useState('')
  const [ruta, setRuta] = useState(null)
  const [medida, setMedida] = useState(null)
  const [calib, setCalib] = useState([])
  const [largoTxt, setLargoTxt] = useState('')
  const [formato, setFormato] = useState('a4')
  const [subiendo, setSubiendo] = useState(false)
  const [errFondo, setErrFondo] = useState('')
  const [panelIzq, setPanelIzq] = useState(false)
  const [panelDer, setPanelDer] = useState(false)
  // en pantalla ancha el panel de la derecha se puede ocultar para tener más lugar de dibujo
  const [derOculto, setDerOculto] = useState(() => { try { return localStorage.getItem('tubysol_layout_derOculto') === '1' } catch { return false } })
  useEffect(() => { try { localStorage.setItem('tubysol_layout_derOculto', derOculto ? '1' : '0') } catch { /* sin almacenamiento */ } }, [derOculto])
  const mostrarDer = () => { setPanelDer(true); setDerOculto(false) }
  const [msg, setMsg] = useState('')
  const [multi, setMulti] = useState([])
  const [guias, setGuias] = useState(null)
  const leerPref = (k, d) => { try { const v = localStorage.getItem('tubysol_layout_' + k); return v == null ? d : v === '1' } catch { return d } }
  const [guiasOn, setGuiasOn] = useState(() => leerPref('guias', true))
  const [distOn, setDistOn] = useState(() => leerPref('dist', true))
  useEffect(() => { try { localStorage.setItem('tubysol_layout_guias', guiasOn ? '1' : '0'); localStorage.setItem('tubysol_layout_dist', distOn ? '1' : '0') } catch { /* sin almacenamiento */ } }, [guiasOn, distOn])
  const [marquee, setMarquee] = useState(null)
  const [filaCfg, setFilaCfg] = useState({ cols: 3, rows: 1, gx: 0, gy: 0, dx: 1, dy: 1, numerar: true })
  const [sepFija, setSepFija] = useState(0.5)
  const tipos = tiposZonaDe(doc)
  const avisar = t => { setMsg(t); setTimeout(() => setMsg(''), 2600) }

  const pointers = useRef(new Map())
  const gest = useRef(null)
  const lastTap = useRef({ t: 0, px: 0, py: 0 })

  // ---------------------------------------------------------------- historia
  const snap = () => JSON.stringify({ elementos: docRef.current.elementos, recorridos: docRef.current.recorridos, fondo: docRef.current.fondo, tiposZona: docRef.current.tiposZona || null })
  const guardarUndo = () => { undo.current.push(snap()); if (undo.current.length > 100) undo.current.shift(); redo.current = []; force(n => n + 1) }
  const cambiar = fn => { guardarUndo(); setDoc(d => ({ ...d, ...fn(d) })) }
  const mutar = fn => setDoc(d => ({ ...d, ...fn(d) }))
  const deshacer = () => { const s = undo.current.pop(); if (!s) return; redo.current.push(snap()); setDoc(d => ({ ...d, ...JSON.parse(s) })); setSel(null); setMulti([]); force(n => n + 1) }
  const rehacer = () => { const s = redo.current.pop(); if (!s) return; undo.current.push(snap()); setDoc(d => ({ ...d, ...JSON.parse(s) })); setSel(null); setMulti([]); force(n => n + 1) }
  const updEl = (id, patch, sinUndo) => {
    const f = d => ({ elementos: d.elementos.map(e => (e.id === id ? { ...e, ...(typeof patch === 'function' ? patch(e) : patch) } : e)) })
    sinUndo ? mutar(f) : cambiar(f)
  }
  const addEl = el => {
    cambiar(d => {
      const arr = [...d.elementos]
      // una zona nueva queda por defecto debajo de lo que no es zona (se puede cambiar con "Orden")
      const i = el.t === 'zone' ? arr.findIndex(e => e.t !== 'zone') : -1
      arr.splice(i < 0 ? arr.length : i, 0, el)
      return { elementos: arr }
    })
    setSel(el.id)
  }
  // Orden de superposición: el último de la lista se dibuja arriba
  const moverOrden = (id, modo) => cambiar(d => {
    const a = [...d.elementos]
    const i = a.findIndex(e => e.id === id)
    if (i < 0) return {}
    const [e] = a.splice(i, 1)
    const j = modo === 'frente' ? a.length : modo === 'fondo' ? 0 : modo === 'subir' ? Math.min(a.length, i + 1) : Math.max(0, i - 1)
    a.splice(j, 0, e)
    return { elementos: a }
  })
  const delEl = id => {
    const e = docRef.current.elementos.find(x => x.id === id)
    if (e?.bloq) { avisar('🔒 Está bloqueado: desbloquealo para borrarlo'); return }
    cambiar(d => ({ elementos: d.elementos.filter(x => x.id !== id) })); setSel(null)
  }
  const idsAcc = tool === 'multi' ? multi : (sel ? [sel] : [])
  const elsDe = ids => docRef.current.elementos.filter(e => ids.includes(e.id))
  const fijar = (ids, v) => cambiar(d => ({ elementos: d.elementos.map(e => (ids.includes(e.id) ? { ...e, bloq: v ? true : undefined } : e)) }))
  const toggleMulti = id => setMulti(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]))
  const visible = e => !capasOff[capaDe(e)]
  const selTodo = () => setMulti(docRef.current.elementos.filter(e => visible(e) && !e.bloq).map(e => e.id))
  const selIguales = () => {
    const ref = elsDe(multi)[0]
    if (!ref) return
    const igual = e => e.t === ref.t && (ref.t === 'sym' ? e.simbolo === ref.simbolo : ref.t === 'zone' ? e.tipo === ref.tipo : ref.t === 'line' ? e.estilo === ref.estilo : true)
    setMulti(m => [...new Set([...m, ...docRef.current.elementos.filter(e => visible(e) && !e.bloq && igual(e)).map(e => e.id)])])
  }
  const borrarVarios = () => {
    const els = elsDe(multi)
    const libres = els.filter(e => !e.bloq).map(e => e.id)
    if (!libres.length) { avisar('🔒 Todo lo elegido está bloqueado'); return }
    if (libres.length > 1 && !window.confirm(`¿Borrar ${libres.length} elementos?`)) return
    cambiar(d => ({ elementos: d.elementos.filter(e => !libres.includes(e.id)) }))
    setMulti(els.filter(e => e.bloq).map(e => e.id))
    if (libres.length < els.length) avisar('Los bloqueados no se borraron')
  }
  const movibles = ids => elsDe(ids).filter(e => !e.bloq)
  const nombreGuia = e => (e.t === 'zone' ? (e.nombre || 'la zona') : nombreEl(e) === 'Punto libre' ? (e.t === 'line' ? 'una línea' : e.t === 'cota' ? 'una cota' : 'el texto') : nombreEl(e))
  const armarStatics = ids => docRef.current.elementos
    .filter(e => !ids.includes(e.id) && visible(e) && !(e.t === 'zone' && e.tipo === 'pasillo'))
    .map(e => ({ e, c: cajaDe(e), zona: e.t === 'zone', nombre: nombreGuia(e) }))
    .filter(k => k.c)
  function alinear(modo) {
    const els = movibles(multi)
    if (els.length < 2) { avisar('Elegí al menos 2 elementos sin bloquear'); return }
    const cs = els.map(e => ({ e, c: cajaDe(e) })).filter(k => k.c)
    const minx = Math.min(...cs.map(k => k.c.minx)), maxx = Math.max(...cs.map(k => k.c.maxx))
    const miny = Math.min(...cs.map(k => k.c.miny)), maxy = Math.max(...cs.map(k => k.c.maxy))
    const mapa = new Map(cs.map(k => [k.e.id, k.c]))
    cambiar(d => ({
      elementos: d.elementos.map(e => {
        const c = mapa.get(e.id)
        if (!c) return e
        let dx = 0, dy = 0
        if (modo === 'izq') dx = minx - c.minx
        else if (modo === 'cx') dx = (minx + maxx) / 2 - (c.minx + c.maxx) / 2
        else if (modo === 'der') dx = maxx - c.maxx
        else if (modo === 'arr') dy = miny - c.miny
        else if (modo === 'cy') dy = (miny + maxy) / 2 - (c.miny + c.maxy) / 2
        else if (modo === 'aba') dy = maxy - c.maxy
        return trasladar(e, dx, dy)
      }),
    }))
  }
  function distribuir(eje, sep) {
    const els = movibles(multi)
    const fija = sep != null
    if (els.length < (fija ? 2 : 3)) { avisar(fija ? 'Elegí al menos 2 elementos sin bloquear' : 'Para repartir iguales elegí al menos 3 elementos sin bloquear'); return }
    const h = eje === 'h'
    const cs = els.map(e => ({ e, c: cajaDe(e) })).filter(k => k.c)
    const mn = k => (h ? k.c.minx : k.c.miny), mx = k => (h ? k.c.maxx : k.c.maxy)
    cs.sort((a, b) => (mn(a) + mx(a)) - (mn(b) + mx(b)))
    const ini = mn(cs[0])
    const fin = Math.max(...cs.map(mx))
    const total = cs.reduce((t, k) => t + (mx(k) - mn(k)), 0)
    const gap = fija ? sep : (fin - ini - total) / (cs.length - 1)
    let pos = ini
    const delta = new Map()
    cs.forEach(k => { delta.set(k.e.id, pos - mn(k)); pos += mx(k) - mn(k) + gap })
    cambiar(d => ({ elementos: d.elementos.map(e => (delta.has(e.id) ? trasladar(e, h ? delta.get(e.id) : 0, h ? 0 : delta.get(e.id)) : e)) }))
  }
  function copiarEnFila(ids) {
    const els = elsDe(ids)
    const caja = els.length ? cajaTotal(els, null) : null
    if (!caja) return
    const cols = Math.max(1, Math.min(60, Math.round(filaCfg.cols) || 1))
    const rows = Math.max(1, Math.min(60, Math.round(filaCfg.rows) || 1))
    if (cols * rows < 2) { avisar('Poné 2 o más columnas o filas'); return }
    if (cols * rows * els.length > 400) { avisar('Son demasiadas copias (máx. 400 elementos)'); return }
    const stepX = (caja.maxx - caja.minx + filaCfg.gx) * filaCfg.dx
    const stepY = (caja.maxy - caja.miny + filaCfg.gy) * filaCfg.dy
    const nNombrados = Math.max(1, els.filter(e => e.nombre).length)
    const nuevos = []
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (!i && !j) continue
      const k = j * cols + i
      for (const e of els) {
        let c = trasladar(clon(e), stepX * i, stepY * j)
        c.id = uid(); delete c.bloq
        if (filaCfg.numerar && c.nombre) {
          const m = String(e.nombre).match(/(\d+)\s*$/)
          const base = String(e.nombre).replace(/\s*\d+\s*$/, '').trim()
          c.nombre = `${base} ${(m ? +m[1] : 1) + k * nNombrados}`.trim()
        }
        nuevos.push(c)
      }
    }
    cambiar(d => ({ elementos: [...d.elementos, ...nuevos] }))
    setTool('multi'); setSel(null); setMulti([...ids, ...nuevos.map(n => n.id)])
    avisar(`✔ ${nuevos.length} copias creadas`)
  }
  // rótulo del PDF (plantilla y campos)
  const rot = rotuloDe(doc)
  const setRot = patch => setDoc(d => { const r = rotuloDe(d); return { ...d, rotulo: { ...r, ...patch } } })
  const setCampo = (id, on) => setRot({ campos: { ...rot.campos, [id]: on } })
  const setValor = (id, v) => setRot({ valores: { ...rot.valores, [id]: v } })
  const setTitulo = (id, v) => setRot({ titulos: { ...rot.titulos, [id]: v } })
  // tipos de zona editables
  const baseTipos = d => d.tiposZona || clon(TIPOS_ZONA)
  const editarTipo = (k, patch) => mutar(d => { const b = baseTipos(d); return { tiposZona: { ...b, [k]: { ...b[k], ...patch } } } })
  const nuevoTipo = () => cambiar(d => ({ tiposZona: { ...baseTipos(d), ['t' + uid()]: { nombre: 'Nuevo tipo', color: '#ffe082', capa: 'ZONAS' } } }))
  const borrarTipo = k => {
    const n = docRef.current.elementos.filter(e => e.t === 'zone' && e.tipo === k).length
    if (n && !window.confirm(`Hay ${n} zona(s) de este tipo: pasan a "${tipos.otro.nombre}". ¿Seguir?`)) return
    cambiar(d => { const b = { ...baseTipos(d) }; delete b[k]; return { tiposZona: b, elementos: d.elementos.map(e => (e.t === 'zone' && e.tipo === k ? { ...e, tipo: 'otro' } : e)) } })
  }
  const restaurarTipos = () => {
    if (!window.confirm('¿Volver a los tipos de zona de fábrica? Las zonas de tipos que vos creaste pasan a "Otro".')) return
    cambiar(d => ({ tiposZona: null, elementos: d.elementos.map(e => (e.t === 'zone' && !TIPOS_ZONA[e.tipo] ? { ...e, tipo: 'otro' } : e)) }))
  }

  const elSel = useMemo(() => doc.elementos.find(e => e.id === sel) || null, [doc.elementos, sel])

  // ---------------------------------------------------------------- tamaño y zoom
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = e => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const px = e.clientX - r.left, py = e.clientY - r.top
      const v = viewRef.current
      const f = Math.exp(-e.deltaY * 0.0015)
      const s = Math.max(2, Math.min(220, v.s * f))
      const wx = (px - v.x) / v.s, wy = (py - v.y) / v.s
      setView({ s, x: px - wx * s, y: py - wy * s })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  function zoomCentro(f) {
    const v = viewRef.current
    const cx = size.w / 2, cy = size.h / 2
    const s = Math.max(2, Math.min(220, v.s * f))
    const wx = (cx - v.x) / v.s, wy = (cy - v.y) / v.s
    setView({ s, x: cx - wx * s, y: cy - wy * s })
  }
  function ajustarVista() {
    const c = cajaTotal(docRef.current.elementos, docRef.current.fondo)
    if (!c) { setView({ x: 50, y: 50, s: 24 }); return }
    const bw = Math.max(1, c.maxx - c.minx), bh = Math.max(1, c.maxy - c.miny)
    const s = Math.max(2, Math.min(80, Math.min((size.w - 80) / bw, (size.h - 80) / bh)))
    setView({ s, x: (size.w - bw * s) / 2 - c.minx * s, y: (size.h - bh * s) / 2 - c.miny * s })
  }
  useEffect(() => { if (size.w > 100 && docRef.current.elementos.length) ajustarVista() }, [size.w > 100]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- puntos
  function aMundo(e) {
    const r = svgRef.current.getBoundingClientRect()
    const px = e.clientX - r.left, py = e.clientY - r.top
    const v = viewRef.current
    return { px, py, x: (px - v.x) / v.s, y: (py - v.y) / v.s }
  }
  function puntoSnap(wx, wy, desde, libre) {
    let x = wx, y = wy
    if (desde && ortho) { if (Math.abs(x - desde[0]) >= Math.abs(y - desde[1])) y = desde[1]; else x = desde[0] }
    if (!libre) {
      const tol = 10 / viewRef.current.s
      let mejor = null, bd = tol
      for (const e of docRef.current.elementos) for (const p of vertsDe(e)) {
        const d = Math.hypot(p[0] - x, p[1] - y)
        if (d < bd) { bd = d; mejor = p }
      }
      if (mejor) return [mejor[0], mejor[1]]
    }
    return libre ? [Math.round(x * 100) / 100, Math.round(y * 100) / 100] : [snapV(x, snapOn), snapV(y, snapOn)]
  }

  function hit(wx, wy) {
    const tol = 9 / viewRef.current.s
    const els = docRef.current.elementos
    const vis = e => !capasOff[capaDe(e)]
    for (let i = els.length - 1; i >= 0; i--) {
      const e = els[i]
      if (!vis(e)) continue
      if (e.t === 'sym') {
        const c = esquinas(e)
        if (pointInPoly([wx, wy], c) || c.some((p, k) => distPuntoSeg([wx, wy], p, c[(k + 1) % 4]) < tol)) return e
      } else if (e.t === 'poi') { if (Math.hypot(wx - e.x, wy - e.y) < tol * 1.6) return e }
      else if (e.t === 'text') { const w = ((e.texto || '').length * (e.tam || 0.8) * 0.6) / 2; if (Math.abs(wx - e.x) < w + tol && Math.abs(wy - e.y) < (e.tam || 0.8) + tol) return e }
      else if (e.t === 'cota') { if (distPuntoSeg([wx, wy], e.a, e.b) < tol) return e }
      else if (e.t === 'line') { if (tramos(e.pts, e.cerrado).some(t => distPuntoSeg([wx, wy], t.a, t.b) < tol)) return e }
      else if (e.t === 'zone') { if (tramos(e.pts, true).some(t => distPuntoSeg([wx, wy], t.a, t.b) < tol) || pointInPoly([wx, wy], e.pts)) return e }
    }
    return null
  }

  // ---------------------------------------------------------------- dibujo
  function terminarDraft(cerrado) {
    const pts = draft
    if (tool === 'line') {
      if (pts.length < 2) { setDraft([]); return }
      addEl({ id: uid(), t: 'line', pts, cerrado: !!cerrado && pts.length > 2, ...estilo })
    } else if (tool === 'zone' || tool === 'pasillo') {
      if (pts.length < 3) { setDraft([]); return }
      const tipo = tool === 'pasillo' ? 'pasillo' : (tipos[tipoZona] ? tipoZona : 'otro')
      addEl({ id: uid(), t: 'zone', tipo, nombre: tipo === 'pasillo' ? 'Pasillo' : '', pts })
    }
    setDraft([])
  }
  function cancelarDraft() { setDraft([]); setRectIni(null); setRuta(null); setMedida(null); setCalib([]) }

  function agregarTramo() {
    const ult = draft[draft.length - 1]
    const l = parseM(largoTxt)
    if (!ult || Number.isNaN(l) || l <= 0) return
    let ang = 0
    if (cursor) ang = Math.atan2(cursor[1] - ult[1], cursor[0] - ult[0])
    if (ortho || !cursor) ang = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2)
    setDraft([...draft, [Math.round((ult[0] + l * Math.cos(ang)) * 1000) / 1000, Math.round((ult[1] + l * Math.sin(ang)) * 1000) / 1000]])
    setLargoTxt('')
  }

  function elegirPunto(w) {
    const e = hit(w.x, w.y)
    if (e && e.t !== 'zone' && e.t !== 'line') return { id: e.id, el: e, p: centroEl(e), nombre: nombreEl(e) }
    const p = puntoSnap(w.x, w.y, null, false)
    return { id: null, el: null, p, nombre: 'Punto libre' }
  }

  function manejarToque(w, px, py) {
    const ahora = Date.now()
    const doble = ahora - lastTap.current.t < 350 && Math.hypot(px - lastTap.current.px, py - lastTap.current.py) < 12
    lastTap.current = { t: ahora, px, py }
    if (tool === 'select') { const e = hit(w.x, w.y); setSel(e ? e.id : null); if (e) setTab('props'); return }
    if (tool === 'borrar') { const e = hit(w.x, w.y); if (e) delEl(e.id); return }
    if (tool === 'line' || tool === 'zone' || tool === 'pasillo') {
      if (doble && draft.length >= 2) { terminarDraft(false); return }
      const p = puntoSnap(w.x, w.y, draft[draft.length - 1] || null, false)
      if (tool !== 'line' && draft.length >= 3 && Math.hypot((p[0] - draft[0][0]) * viewRef.current.s, (p[1] - draft[0][1]) * viewRef.current.s) < 14) { terminarDraft(true); return }
      if (draft.length && dist(p, draft[draft.length - 1]) < 0.001) return
      setDraft([...draft, p])
      return
    }
    if (tool === 'cota') {
      const p = puntoSnap(w.x, w.y, draft[0] || null, false)
      if (!draft.length) setDraft([p])
      else { if (dist(p, draft[0]) > 0.01) addEl({ id: uid(), t: 'cota', a: draft[0], b: p }); setDraft([]) }
      return
    }
    if (tool === 'texto') {
      const t = window.prompt('Texto:')
      if (t && t.trim()) addEl({ id: uid(), t: 'text', x: snapV(w.x, snapOn), y: snapV(w.y, snapOn), texto: t.trim(), tam: 0.8 })
      return
    }
    if (tool === 'poi') {
      const n = window.prompt('Nombre del punto (ej: OMS-2):')
      if (n && n.trim()) addEl({ id: uid(), t: 'poi', x: snapV(w.x, snapOn), y: snapV(w.y, snapOn), nombre: n.trim() })
      return
    }
    if (tool === 'recorrido' || tool === 'medir') {
      const pt = elegirPunto(w)
      const prev = tool === 'recorrido' ? ruta : medida
      if (!prev || prev.res || prev.fin) { tool === 'recorrido' ? (setRuta({ A: pt }), setMedida(null)) : (setMedida({ A: pt }), setRuta(null)); return }
      if (tool === 'recorrido') {
        const res = calcRecorrido(docRef.current.elementos, prev.A.p, pt.p)
        setRuta({ A: prev.A, B: pt, res })
        setTab('rutas'); mostrarDer()
      } else {
        const d = prev.A.el && pt.el ? distEntre(prev.A.el, pt.el) : { centros: dist(prev.A.p, pt.p), bordes: dist(prev.A.p, pt.p) }
        setMedida({ A: prev.A, B: pt, res: d, fin: true })
        setTab('rutas'); mostrarDer()
      }
      return
    }
    if (tool === 'calib') {
      const p = puntoSnap(w.x, w.y, null, true)
      setCalib(c => (c.length >= 2 ? [p] : [...c, p]))
      return
    }
    if (tool.startsWith('sym:')) {
      const id = tool.slice(4)
      const b = SIMBOLOS[id]
      addEl({ id: uid(), t: 'sym', simbolo: id, x: snapV(w.x * 2, snapOn) / 2, y: snapV(w.y * 2, snapOn) / 2, w: b.w, h: b.h, rot: 0, nombre: '' })
      setTab('props'); mostrarDer()
    }
  }

  // ---------------------------------------------------------------- punteros
  function onDown(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const w = aMundo(e)
    pointers.current.set(e.pointerId, { x: w.px, y: w.py })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gest.current = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, c0: [(a.x + b.x) / 2, (a.y + b.y) / 2], v0: { ...viewRef.current } }
      return
    }
    const base = { px: w.px, py: w.py, v0: { ...viewRef.current }, movido: false }
    if (tool === 'select') {
      if (elSel && !elSel.bloq) {
        const vs = vertsDe(elSel)
        if (elSel.t !== 'sym' && elSel.t !== 'poi') {
          const i = vs.findIndex(p => Math.hypot((p[0] - w.x) * viewRef.current.s, (p[1] - w.y) * viewRef.current.s) < 14)
          if (i >= 0) { gest.current = { ...base, type: 'vertice', id: elSel.id, i, deshecho: false }; return }
        }
      }
      const h = hit(w.x, w.y)
      if (h && e.shiftKey) { setTool('multi'); setMulti([...new Set([...(sel ? [sel] : []), h.id])]); setSel(null); gest.current = null; return }
      if (h) {
        setSel(h.id); setTab('props')
        // un elemento bloqueado no se arrastra: el gesto mueve la vista
        gest.current = h.bloq ? { ...base, type: 'tap' } : { ...base, type: 'mover', id: h.id, w0: [w.x, w.y], orig: clon(h), deshecho: false, statics: armarStatics([h.id]) }
        return
      }
      gest.current = { ...base, type: 'tap' }
      return
    }
    if (tool === 'multi') {
      const h = hit(w.x, w.y)
      if (h) {
        if (multi.includes(h.id) && !h.bloq) {
          const origs = {}
          multi.forEach(id => { const el = docRef.current.elementos.find(x => x.id === id); if (el && !el.bloq) origs[id] = clon(el) })
          gest.current = { ...base, type: 'moverMulti', id: h.id, w0: [w.x, w.y], origs, deshecho: false, statics: armarStatics(Object.keys(origs)) }
        } else gest.current = { ...base, type: 'tapMulti', id: h.id }
      } else gest.current = { ...base, type: 'marquee', ini: [w.x, w.y] }
      return
    }
    if (tool === 'rect') {
      const p = puntoSnap(w.x, w.y, null, false)
      setRectIni(p)
      gest.current = { ...base, type: 'rect', ini: p }
      return
    }
    gest.current = { ...base, type: 'tap' }
  }

  function onMove(e) {
    const w = aMundo(e)
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: w.px, y: w.py })
    const g = gest.current
    if (g?.type === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1
      const c = [(a.x + b.x) / 2, (a.y + b.y) / 2]
      const s = Math.max(2, Math.min(220, g.v0.s * (d / g.d0)))
      const wx = (g.c0[0] - g.v0.x) / g.v0.s, wy = (g.c0[1] - g.v0.y) / g.v0.s
      setView({ s, x: c[0] - wx * s, y: c[1] - wy * s })
      return
    }
    // cursor (solo para vista previa)
    if (!g || !pointers.current.size) {
      const p = puntoSnap(w.x, w.y, draft[draft.length - 1] || (rectIni ? null : null), tool === 'calib')
      setCursor(c => (c && c[0] === p[0] && c[1] === p[1] ? c : p))
    }
    if (!g) return
    if (!g.movido && Math.hypot(w.px - g.px, w.py - g.py) > 6) g.movido = true
    if (g.type === 'tap' && g.movido) {
      setView({ ...g.v0, x: g.v0.x + (w.px - g.px), y: g.v0.y + (w.py - g.py) })
    } else if (g.type === 'rect') {
      const p = puntoSnap(w.x, w.y, null, false)
      setCursor(p)
    } else if (g.type === 'vertice' && g.movido) {
      if (!g.deshecho) { guardarUndo(); g.deshecho = true }
      const p = puntoSnap(w.x, w.y, null, false)
      const { id, i } = g
      mutar(d => ({
        elementos: d.elementos.map(el => {
          if (el.id !== id) return el
          if (el.t === 'cota') return i === 0 ? { ...el, a: p } : { ...el, b: p }
          return { ...el, pts: el.pts.map((q, k) => (k === i ? p : q)) }
        }),
      }))
    } else if (g.type === 'moverMulti' && g.movido) {
      if (!g.deshecho) { guardarUndo(); g.deshecho = true }
      let dx = w.x - g.w0[0], dy = w.y - g.w0[1]
      if (snapOn) { dx = Math.round(dx * 2) / 2; dy = Math.round(dy * 2) / 2 } else { dx = Math.round(dx * 100) / 100; dy = Math.round(dy * 100) / 100 }
      if (!e.altKey && (guiasOn || distOn)) { const r = calcularGuias(g.statics, Object.values(g.origs), dx, dy, 8 / viewRef.current.s, { guias: guiasOn, dist: distOn }); dx = r.dx; dy = r.dy; setGuias(r) } else setGuias(null)
      mutar(d => ({ elementos: d.elementos.map(el => (g.origs[el.id] ? trasladar(g.origs[el.id], dx, dy) : el)) }))
    } else if (g.type === 'marquee' && g.movido) {
      setMarquee({ a: g.ini, b: [w.x, w.y] })
    } else if (g.type === 'mover' && g.movido) {
      if (!g.deshecho) { guardarUndo(); g.deshecho = true }
      let dx = w.x - g.w0[0], dy = w.y - g.w0[1]
      if (snapOn) { dx = Math.round(dx * 2) / 2; dy = Math.round(dy * 2) / 2 } else { dx = Math.round(dx * 100) / 100; dy = Math.round(dy * 100) / 100 }
      const o = g.orig
      if (!e.altKey && (guiasOn || distOn)) { const r = calcularGuias(g.statics, [o], dx, dy, 8 / viewRef.current.s, { guias: guiasOn, dist: distOn }); dx = r.dx; dy = r.dy; setGuias(r) } else setGuias(null)
      mutar(d => ({ elementos: d.elementos.map(el => (el.id === g.id ? trasladar(o, dx, dy) : el)) }))
    }
  }

  function onUp(e) {
    const w = aMundo(e)
    pointers.current.delete(e.pointerId)
    const g = gest.current
    if (g?.type === 'pinch') { if (pointers.current.size < 2) gest.current = null; return }
    gest.current = null
    setGuias(null)
    if (!g) return
    if (g.type === 'rect') {
      const a = g.ini, b = puntoSnap(w.x, w.y, null, false)
      setRectIni(null)
      if (Math.abs(a[0] - b[0]) > 0.05 && Math.abs(a[1] - b[1]) > 0.05) {
        const pts = [a, [b[0], a[1]], b, [a[0], b[1]]]
        if (rectModo === 'zona') addEl({ id: uid(), t: 'zone', tipo: tipos[tipoZona] ? tipoZona : 'otro', nombre: '', pts })
        else addEl({ id: uid(), t: 'line', pts, cerrado: true, ...estilo })
      }
      return
    }
    if (g.type === 'tap' && !g.movido) manejarToque(w, w.px, w.py)
    else if ((g.type === 'tapMulti' || g.type === 'moverMulti') && !g.movido) toggleMulti(g.id)
    else if (g.type === 'marquee') {
      setMarquee(null)
      if (!g.movido) { setMulti([]); return }
      const x0 = Math.min(g.ini[0], w.x), x1 = Math.max(g.ini[0], w.x), y0 = Math.min(g.ini[1], w.y), y1 = Math.max(g.ini[1], w.y)
      const dentro = docRef.current.elementos.filter(el => {
        if (!visible(el) || el.bloq) return false
        const c = cajaDe(el)
        return c && c.minx >= x0 && c.maxx <= x1 && c.miny >= y0 && c.maxy <= y1
      }).map(el => el.id)
      setMulti(m => [...new Set([...m, ...dentro])])
    }
  }
  function onCancel(e) { pointers.current.delete(e.pointerId); gest.current = null; setRectIni(null); setMarquee(null); setGuias(null) }

  // teclado
  useEffect(() => {
    const onKey = e => {
      const tag = (e.target?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (e.key === 'Escape') { cancelarDraft(); setTool('select'); setMulti([]) }
      else if (e.key === 'Enter') { if (draft.length) terminarDraft(false) }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'multi' && multi.length) borrarVarios()
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) delEl(sel)
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); rehacer() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function elegirHerr(t) {
    cancelarDraft()
    if (t === 'multi') setMulti(m => (sel ? [sel] : tool === 'multi' ? m : []))
    else setMulti([])
    setTool(t)
    if (t !== 'select') setSel(null)
    setPanelIzq(false)
  }

  // ---------------------------------------------------------------- fondo
  async function subirFondo(file) {
    if (!file) return
    setErrFondo(''); setSubiendo(true)
    try {
      const { url, public_id } = await onSubirFondo(file)
      const dim = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => rej(new Error('No se pudo leer la imagen')); im.src = url })
      const ancho = 40
      cambiar(() => ({ fondo: { url, public_id, x: 0, y: 0, ancho, alto: (ancho * dim.h) / dim.w, opacidad: 0.5 } }))
      setTimeout(ajustarVista, 50)
    } catch (err) {
      setErrFondo(err.message || 'No se pudo subir el plano')
    }
    setSubiendo(false)
  }
  function aplicarCalibracion(real) {
    const f0 = docRef.current.fondo
    if (!f0 || calib.length < 2 || !(real > 0)) return
    const k = real / dist(calib[0], calib[1])
    const A = calib[0]
    cambiar(d => ({ fondo: { ...d.fondo, x: A[0] + (d.fondo.x - A[0]) * k, y: A[1] + (d.fondo.y - A[1]) * k, ancho: d.fondo.ancho * k, alto: d.fondo.alto * k } }))
    setCalib([]); setTool('select')
    setMsg('✔ Escala calibrada')
    setTimeout(() => setMsg(''), 2500)
  }

  function guardarRecorrido() {
    if (!ruta?.res || ruta.res.error) return
    cambiar(d => ({ recorridos: [...d.recorridos, { id: uid(), nombre: `${ruta.A.nombre} → ${ruta.B.nombre}`, pts: ruta.res.pts, largo: ruta.res.largo, giros: ruta.res.giros }] }))
    setRuta(null)
  }

  function exportar(tipo) {
    try {
      if (tipo === 'pdf') exportarLayoutPDF(docRef.current, { usuario, formato })
      else exportarLayoutDXF(docRef.current)
    } catch (err) { alert(err.message) }
  }

  // ---------------------------------------------------------------- render
  const { x: vx, y: vy, s } = view
  const paso = s >= 14 ? 1 : s >= 4 ? 5 : 10
  const tile = paso * s
  const q = busca.trim().toLowerCase()
  const grupos = CATEGORIAS.map(c => ({ c, ids: SIMBOLO_IDS.filter(id => SIMBOLOS[id].cat === c && (!q || SIMBOLOS[id].nombre.toLowerCase().includes(q))) })).filter(g => g.ids.length)
  const catActiva = tool.startsWith('sym:') ? SIMBOLOS[tool.slice(4)]?.cat : null
  const estiloVisible = estiloAbierto || tool === 'line' || tool === 'rect' || elSel?.t === 'line'
  const dirty = estado === 'sin-guardar'
  const draftPts = draft.length && cursor && ['line', 'zone', 'pasillo', 'cota'].includes(tool) ? [...draft, cursor] : draft
  const grosorPx = g => (GROSORES.find(x => x.v === g) || GROSORES[1]).px

  const selTramos = elSel && (elSel.t === 'line' || elSel.t === 'zone') ? tramos(elSel.pts, elSel.t === 'zone' || elSel.cerrado) : []

  function setLargoTramo(t, v) {
    if (!(v > 0)) return
    const pts = elSel.pts
    const a = pts[t.i], bi = (t.i + 1) % pts.length
    const b = pts[bi]
    const l = dist(a, b) || 1
    const nb = [Math.round((a[0] + ((b[0] - a[0]) / l) * v) * 1000) / 1000, Math.round((a[1] + ((b[1] - a[1]) / l) * v) * 1000) / 1000]
    updEl(elSel.id, { pts: pts.map((q, k) => (k === bi ? nb : q)) })
  }


  function renderEl(e) {
    if (capasOff[capaDe(e)]) return null
    if (e.t === 'zone') {
      const c = centroide(e.pts)
      return (
        <g key={e.id}>
          <polygon points={e.pts.map(p => p.join(',')).join(' ')} fill={e.tipo === 'pasillo' ? 'url(#lyt-hatch)' : tipoZonaDe(tipos, e.tipo).color} fillOpacity={e.tipo === 'pasillo' ? 1 : 0.8} stroke="#2b3547" strokeWidth={e.tipo === 'pasillo' ? 1.2 : 2.4} strokeDasharray={e.tipo === 'pasillo' ? '6 4' : undefined} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {e.nombre && <text x={c[0]} y={c[1]} fontSize={13 / s} fontWeight="700" textAnchor="middle" fill="#37474f" style={{ pointerEvents: 'none' }}>{e.nombre.toUpperCase()}</text>}
        </g>
      )
    }
    if (e.t === 'line') {
      const pts = e.pts.map(p => p.join(',')).join(' ')
      const dash = (ESTILOS_LINEA[e.estilo] || ESTILOS_LINEA.continua).dash
      const gp = grosorPx(e.grosor)
      const p = { points: pts, fill: 'none', stroke: e.color || '#2b3547', strokeWidth: gp, strokeDasharray: dash ? dash.map(v => v * Math.max(1, gp / 2.6)).join(' ') : undefined, vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round', strokeLinecap: dash ? 'butt' : 'round' }
      return e.cerrado ? <polygon key={e.id} {...p} /> : <polyline key={e.id} {...p} />
    }
    if (e.t === 'sym') {
      const b = SIMBOLOS[e.simbolo]
      if (!b) return null
      const c = cajaDe(e)
      return (
        <g key={e.id}>
          <Prims base={b} el={e} />
          {e.nombre && <text x={(c.minx + c.maxx) / 2} y={c.maxy + 11 / s} fontSize={11 / s} textAnchor="middle" fontWeight="700" fill="#263238" style={{ pointerEvents: 'none' }}>{e.nombre}</text>}
        </g>
      )
    }
    if (e.t === 'cota') {
      const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), t = 6 / s
      return (
        <g key={e.id}>
          <line x1={e.a[0]} y1={e.a[1]} x2={e.b[0]} y2={e.b[1]} stroke="#1a73e8" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          {[e.a, e.b].map((p, i) => <line key={i} x1={p[0] - Math.sin(ang) * t} y1={p[1] + Math.cos(ang) * t} x2={p[0] + Math.sin(ang) * t} y2={p[1] - Math.cos(ang) * t} stroke="#1a73e8" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}
          <Pill x={(e.a[0] + e.b[0]) / 2} y={(e.a[1] + e.b[1]) / 2} s={s} texto={`${fmtM(dist(e.a, e.b))} m`} />
        </g>
      )
    }
    if (e.t === 'text') return <text key={e.id} x={e.x} y={e.y} fontSize={Math.max(e.tam || 0.8, 9 / s)} textAnchor="middle" fill="#1d2433" style={{ pointerEvents: 'none' }}>{e.texto}</text>
    if (e.t === 'poi') {
      return (
        <g key={e.id} style={{ pointerEvents: 'none' }}>
          <circle cx={e.x} cy={e.y} r={7 / s} fill="#f57c00" stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <text x={e.x} y={e.y - 11 / s} fontSize={11 / s} textAnchor="middle" fontWeight="700" fill="#e65100">{e.nombre}</text>
        </g>
      )
    }
    return null
  }

  const clases = 'lyt-root'
  return (
    <div className={clases}>
      <style>{CSS}</style>
      {/* barra superior */}
      <div className="lyt-top">
        <div className="lyt-top1">
          <button className="lyt-b only-m" onClick={() => { setPanelIzq(v => !v); setPanelDer(false) }}>☰ Herramientas</button>
          <input className="lyt-nombre" value={doc.nombre} onChange={e => setDoc(d => ({ ...d, nombre: e.target.value }))} />
          <button className="lyt-b only-m" onClick={() => { setPanelDer(v => !v); setPanelIzq(false) }}>⚙ Propiedades</button>
        </div>
        <div className="lyt-top2">
          <button className="lyt-b" title="Deshacer" disabled={!undo.current.length} onClick={deshacer}>↶</button>
          <button className="lyt-b" title="Rehacer" disabled={!redo.current.length} onClick={rehacer}>↷</button>
          <button className={`lyt-b ${snapOn ? 'on' : ''}`} onClick={() => setSnapOn(v => !v)} title="Ajusta los puntos a la cuadrícula de 1 m">Ajuste 1 m</button>
          <button className={`lyt-b ${ortho ? 'on' : ''}`} onClick={() => setOrtho(v => !v)} title="Fuerza líneas horizontales y verticales">Ortogonal</button>
          <button className={`lyt-b ${guiasOn ? 'on' : ''}`} onClick={() => setGuiasOn(v => !v)} title="Líneas guía y imán al alinear con otros elementos mientras arrastrás (Alt = mover libre)">Guías</button>
          <button className={`lyt-b ${distOn ? 'on' : ''}`} onClick={() => setDistOn(v => !v)} title="Muestra la distancia a los elementos vecinos mientras arrastrás">Distancias</button>
          <button className="lyt-b" onClick={() => zoomCentro(1 / 1.3)}>−</button>
          <button className="lyt-b" onClick={() => zoomCentro(1.3)}>＋</button>
          <button className="lyt-b" onClick={ajustarVista}>Ajustar</button>
          <span className="lyt-grow" />
          <span className={`lyt-estado ${dirty ? 'warn' : ''}`}>{msg || (estado === 'guardando' ? 'Guardando…' : dirty ? 'Sin guardar' : estado === 'error' ? '⚠ No se pudo guardar' : '✓ Guardado')}</span>
          <select className="lyt-sel" value={formato} onChange={e => setFormato(e.target.value)}><option value="a4">A4</option><option value="a3">A3</option></select>
          <button className="lyt-b" onClick={() => exportar('pdf')}>PDF</button>
          <button className="lyt-b" onClick={() => exportar('dxf')}>DXF</button>
          <button className="lyt-b pri" onClick={onGuardar}>💾 Guardar</button>
          <button className={`lyt-b only-d ${derOculto ? '' : 'on'}`} onClick={() => setDerOculto(v => !v)} title={derOculto ? 'Mostrar el panel de propiedades' : 'Ocultar el panel de propiedades para dibujar con más espacio'}>{derOculto ? '◧ Mostrar panel' : '◨ Ocultar panel'}</button>
        </div>
      </div>

      <div className="lyt-body">
        {/* herramientas */}
        <div className={`lyt-izq ${panelIzq ? 'open' : ''}`}>
          <div className="lyt-h">Dibujo</div>
          <div className="lyt-herr">
            {HERR.map(([id, ic, nom]) => (
              <button key={id} className={`lyt-t ${tool === id ? 'on' : ''}`} onClick={() => elegirHerr(id)}><i>{ic}</i>{nom}</button>
            ))}
          </div>
          {(tool === 'rect') && (
            <div className="lyt-opc">Rectángulo como:
              <button className={`lyt-c ${rectModo === 'linea' ? 'on' : ''}`} onClick={() => setRectModo('linea')}>Línea</button>
              <button className={`lyt-c ${rectModo === 'zona' ? 'on' : ''}`} onClick={() => setRectModo('zona')}>Zona</button>
            </div>
          )}
          {(tool === 'zone' || (tool === 'rect' && rectModo === 'zona')) && (
            <div className="lyt-opc">Tipo de zona:
              <select className="lyt-sel" value={tipoZona} onChange={e => setTipoZona(e.target.value)}>
                {Object.entries(tipos).filter(([k]) => k !== 'pasillo').map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}
              </select>
              <button className="lyt-c" onClick={() => { setTab('plano'); mostrarDer(); setPanelIzq(false) }}>✎ Editar tipos</button>
            </div>
          )}
          <button className="lyt-acc-h" onClick={() => setEstiloAbierto(v => !v)}><span>{estiloVisible ? '▾' : '▸'}</span> Estilo de línea</button>
          {estiloVisible && <>
          <div className="lyt-opc">
            {Object.entries(ESTILOS_LINEA).map(([k, v]) => (
              <button key={k} className={`lyt-c ${estilo.estilo === k ? 'on' : ''}`} onClick={() => { setEstilo(e => ({ ...e, estilo: k })); if (elSel?.t === 'line') updEl(elSel.id, { estilo: k }) }}>{v.nombre}</button>
            ))}
          </div>
          <div className="lyt-opc">
            {GROSORES.map(g => (
              <button key={g.v} className={`lyt-c ${estilo.grosor === g.v ? 'on' : ''}`} onClick={() => { setEstilo(e => ({ ...e, grosor: g.v })); if (elSel?.t === 'line') updEl(elSel.id, { grosor: g.v }) }}>{g.nombre}</button>
            ))}
          </div>
          <div className="lyt-opc">
            {COLORES.map(c => (
              <button key={c.v} className={`lyt-c ${estilo.color === c.v ? 'on' : ''}`} style={{ borderLeft: `10px solid ${c.v}` }} onClick={() => { setEstilo(e => ({ ...e, color: c.v })); if (elSel?.t === 'line') updEl(elSel.id, { color: c.v }) }}>{c.nombre}</button>
            ))}
          </div>
          </>}
          <div className="lyt-h">Baúl de símbolos</div>
          <input className="lyt-busca" placeholder="Buscar símbolo…" value={busca} onChange={e => setBusca(e.target.value)} />
          {!q && <div className="lyt-fila" style={{ gap: 5, margin: '6px 0 2px' }}>
            <button className="lyt-c" onClick={() => setAbiertas(Object.fromEntries(CATEGORIAS.map(c => [c, true])))}>Abrir todo</button>
            <button className="lyt-c" onClick={() => setAbiertas({})}>Cerrar todo</button>
          </div>}
          {!grupos.length && <div className="lyt-nota">No hay símbolos que coincidan con “{busca}”.</div>}
          {grupos.map(g => {
            const abierto = !!q || !!abiertas[g.c] || catActiva === g.c
            return (
              <div key={g.c} className="lyt-acc">
                <button className={`lyt-acc-h ${abierto ? 'on' : ''}`} onClick={() => setAbiertas(a => ({ ...a, [g.c]: !abierto }))}>
                  <span>{abierto ? '▾' : '▸'}</span> {g.c} <em>{g.ids.length}</em>
                </button>
                {abierto && (
                  <div className="lyt-sims">
                    {g.ids.map(id => {
                      const b = SIMBOLOS[id]
                      const k = 40 / Math.max(b.w, b.h)
                      return (
                        <button key={id} className={`lyt-sim ${tool === 'sym:' + id ? 'on' : ''}`} onClick={() => elegirHerr('sym:' + id)} title={b.nombre}>
                          <svg width="48" height="40" viewBox="-0.5 -0.5 49 41"><g transform={`translate(${(48 - b.w * k) / 2} ${(40 - b.h * k) / 2}) scale(${k})`}><Prims base={b} el={{ x: b.w / 2, y: b.h / 2, w: b.w, h: b.h, rot: 0 }} /></g></svg>
                          <span>{b.nombre}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* lienzo */}
        <div className="lyt-centro" ref={wrapRef}>
          <svg
            ref={svgRef} width={size.w} height={size.h}
            style={{ touchAction: 'none', background: '#fff', display: 'block', userSelect: 'none', WebkitUserSelect: 'none', cursor: tool === 'select' ? 'default' : 'crosshair' }}
            onDragStart={e => e.preventDefault()}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}
          >
            <defs>
              <pattern id="lyt-p1" patternUnits="userSpaceOnUse" x={vx - tile / 2} y={vy - tile / 2} width={tile} height={tile}><circle cx={tile / 2} cy={tile / 2} r="1.2" fill="#c3cbd9" /></pattern>
              <pattern id="lyt-p5" patternUnits="userSpaceOnUse" x={vx - 2.5 * s} y={vy - 2.5 * s} width={5 * s} height={5 * s}><circle cx={2.5 * s} cy={2.5 * s} r="2.1" fill="#8a96aa" /></pattern>
              <pattern id="lyt-hatch" patternUnits="userSpaceOnUse" width="0.6" height="0.6" patternTransform="rotate(45)"><rect width="0.6" height="0.6" fill="#eceff1" /><line x1="0" y1="0" x2="0" y2="0.6" stroke="#b0bec5" strokeWidth="0.06" /></pattern>
            </defs>
            <rect width={size.w} height={size.h} fill="url(#lyt-p1)" />
            {paso === 1 && <rect width={size.w} height={size.h} fill="url(#lyt-p5)" />}
            <g transform={`translate(${vx} ${vy}) scale(${s})`}>
              {/* ejes de origen */}
              <line x1="-0.4" y1="0" x2="0.4" y2="0" stroke="#90a4ae" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <line x1="0" y1="-0.4" x2="0" y2="0.4" stroke="#90a4ae" strokeWidth="1" vectorEffect="non-scaling-stroke" />

              {doc.fondo && !capasOff.fondo && <image href={doc.fondo.url} x={doc.fondo.x} y={doc.fondo.y} width={doc.fondo.ancho} height={doc.fondo.alto} opacity={doc.fondo.opacidad ?? 0.5} preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />}

              {doc.elementos.map(renderEl)}
              {!capasOff.recorridos && doc.recorridos.map(r => (
                <g key={r.id} style={{ pointerEvents: 'none' }}>
                  <polyline points={r.pts.map(p => p.join(',')).join(' ')} fill="none" stroke="#f57c00" strokeWidth="3" strokeDasharray="8 5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                  <Pill x={r.pts[Math.floor(r.pts.length / 2)][0]} y={r.pts[Math.floor(r.pts.length / 2)][1]} s={s} texto={`${fmtM(r.largo, 1)} m`} color="#f57c00" />
                </g>
              ))}

              {/* recorrido / medida en curso */}
              {ruta?.res && !ruta.res.error && (
                <g style={{ pointerEvents: 'none' }}>
                  <polyline points={ruta.res.pts.map(p => p.join(',')).join(' ')} fill="none" stroke="#f57c00" strokeWidth="5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                  <Pill x={ruta.res.pts[Math.floor(ruta.res.pts.length / 2)][0]} y={ruta.res.pts[Math.floor(ruta.res.pts.length / 2)][1] - 14 / s} s={s} texto={`${fmtM(ruta.res.largo, 1)} m`} color="#e65100" />
                </g>
              )}
              {ruta?.A && <circle cx={ruta.A.p[0]} cy={ruta.A.p[1]} r={9 / s} fill="#f57c00" style={{ pointerEvents: 'none' }} />}
              {ruta?.B && <circle cx={ruta.B.p[0]} cy={ruta.B.p[1]} r={9 / s} fill="#e65100" style={{ pointerEvents: 'none' }} />}
              {medida?.A && <circle cx={medida.A.p[0]} cy={medida.A.p[1]} r={7 / s} fill="#455a64" style={{ pointerEvents: 'none' }} />}
              {medida?.res && (
                <g style={{ pointerEvents: 'none' }}>
                  <line x1={medida.A.p[0]} y1={medida.A.p[1]} x2={medida.B.p[0]} y2={medida.B.p[1]} stroke="#455a64" strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
                  <Pill x={(medida.A.p[0] + medida.B.p[0]) / 2} y={(medida.A.p[1] + medida.B.p[1]) / 2} s={s} texto={`centros ${fmtM(medida.res.centros)} m · bordes ${fmtM(medida.res.bordes)} m`} color="#455a64" />
                </g>
              )}
              {calib.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={7 / s} fill="#e53935" style={{ pointerEvents: 'none' }} />)}
              {calib.length === 2 && (
                <g style={{ pointerEvents: 'none' }}>
                  <line x1={calib[0][0]} y1={calib[0][1]} x2={calib[1][0]} y2={calib[1][1]} stroke="#e53935" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <Pill x={(calib[0][0] + calib[1][0]) / 2} y={(calib[0][1] + calib[1][1]) / 2} s={s} texto={`A–B: ${fmtM(dist(calib[0], calib[1]))} m (medido hoy)`} color="#e53935" />
                </g>
              )}

              {/* trazo en curso */}
              {draftPts.length > 0 && (
                <g style={{ pointerEvents: 'none' }}>
                  {tool !== 'line' && tool !== 'cota' && draftPts.length > 2 && <polygon points={draftPts.map(p => p.join(',')).join(' ')} fill="#1a73e8" fillOpacity=".12" />}
                  <polyline points={draftPts.map(p => p.join(',')).join(' ')} fill="none" stroke="#1a73e8" strokeWidth="2.5" strokeDasharray="7 5" vectorEffect="non-scaling-stroke" />
                  {draft.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4 / s} fill={i === 0 ? '#e53935' : '#1a73e8'} />)}
                  {draft.length > 0 && cursor && (() => { const a = draft[draft.length - 1]; return <Pill x={(a[0] + cursor[0]) / 2} y={(a[1] + cursor[1]) / 2 - 14 / s} s={s} texto={`${fmtM(dist(a, cursor))} m`} /> })()}
                </g>
              )}
              {rectIni && cursor && (
                <g style={{ pointerEvents: 'none' }}>
                  <rect x={Math.min(rectIni[0], cursor[0])} y={Math.min(rectIni[1], cursor[1])} width={Math.abs(cursor[0] - rectIni[0])} height={Math.abs(cursor[1] - rectIni[1])} fill="#1a73e8" fillOpacity=".12" stroke="#1a73e8" strokeWidth="2" strokeDasharray="7 5" vectorEffect="non-scaling-stroke" />
                  <Pill x={(rectIni[0] + cursor[0]) / 2} y={Math.min(rectIni[1], cursor[1]) - 12 / s} s={s} texto={`${fmtM(Math.abs(cursor[0] - rectIni[0]))} × ${fmtM(Math.abs(cursor[1] - rectIni[1]))} m`} />
                </g>
              )}

              {/* guías inteligentes */}
              {guias && (
                <g style={{ pointerEvents: 'none' }}>
                  {guias.v.map((l, i) => <line key={'v' + i} x1={l.pos} y1={l.desde} x2={l.pos} y2={l.hasta} stroke="#e91e63" strokeWidth="1.4" strokeDasharray="7 4" vectorEffect="non-scaling-stroke" />)}
                  {guias.h.map((l, i) => <line key={'h' + i} x1={l.desde} y1={l.pos} x2={l.hasta} y2={l.pos} stroke="#e91e63" strokeWidth="1.4" strokeDasharray="7 4" vectorEffect="non-scaling-stroke" />)}
                  {guias.dist.map((d, i) => {
                    const col = d.igual ? '#e91e63' : '#607d8b'
                    const t = 5 / s
                    const x1 = d.a === 'x' ? d.from : d.o, y1 = d.a === 'x' ? d.o : d.from
                    const x2 = d.a === 'x' ? d.to : d.o, y2 = d.a === 'x' ? d.o : d.to
                    const tx = d.a === 'x' ? 0 : t, ty = d.a === 'x' ? t : 0
                    return (
                      <g key={'d' + i}>
                        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                        <line x1={x1 - tx} y1={y1 - ty} x2={x1 + tx} y2={y1 + ty} stroke={col} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                        <line x1={x2 - tx} y1={y2 - ty} x2={x2 + tx} y2={y2 + ty} stroke={col} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                        <Pill x={(x1 + x2) / 2} y={(y1 + y2) / 2} s={s} texto={`${fmtM(d.val)} m`} color={col} />
                      </g>
                    )
                  })}
                </g>
              )}

              {/* selección múltiple */}
              {tool === 'multi' && multi.map(id => {
                const e = doc.elementos.find(x => x.id === id)
                const c = e && cajaDe(e)
                if (!c) return null
                const pd = 5 / s
                return (
                  <g key={id} style={{ pointerEvents: 'none' }}>
                    <rect x={c.minx - pd} y={c.miny - pd} width={c.maxx - c.minx + 2 * pd} height={c.maxy - c.miny + 2 * pd} fill="#1a73e8" fillOpacity=".08" stroke={e.bloq ? '#c62828' : '#1a73e8'} strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
                    {e.bloq && <text x={c.maxx + pd} y={c.miny - pd} fontSize={13 / s}>🔒</text>}
                  </g>
                )
              })}
              {marquee && (
                <rect x={Math.min(marquee.a[0], marquee.b[0])} y={Math.min(marquee.a[1], marquee.b[1])} width={Math.abs(marquee.a[0] - marquee.b[0])} height={Math.abs(marquee.a[1] - marquee.b[1])} fill="#1a73e8" fillOpacity=".1" stroke="#1a73e8" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" style={{ pointerEvents: 'none' }} />
              )}

              {/* selección */}
              {elSel && (
                <g>
                  {elSel.bloq && (() => { const c = cajaDe(elSel); return c ? <text x={c.maxx + 5 / s} y={c.miny - 5 / s} fontSize={14 / s} style={{ pointerEvents: 'none' }}>🔒</text> : null })()}
                  {elSel.t === 'sym' && <polygon points={esquinas(elSel).map(p => p.join(',')).join(' ')} fill="none" stroke="#1a73e8" strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" style={{ pointerEvents: 'none' }} />}
                  {elSel.t === 'poi' && <circle cx={elSel.x} cy={elSel.y} r={12 / s} fill="none" stroke="#1a73e8" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
                  {elSel.t === 'text' && <circle cx={elSel.x} cy={elSel.y} r={10 / s} fill="none" stroke="#1a73e8" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
                  {(elSel.t === 'line' || elSel.t === 'zone') && (
                    <polygon points={elSel.pts.map(p => p.join(',')).join(' ')} fill="none" stroke="#1a73e8" strokeWidth="3.5" strokeDasharray="9 5" vectorEffect="non-scaling-stroke" style={{ pointerEvents: 'none' }} />
                  )}
                  {selTramos.map(t => <Pill key={t.i} x={(t.a[0] + t.b[0]) / 2} y={(t.a[1] + t.b[1]) / 2} s={s} texto={`${fmtM(t.largo)} m`} />)}
                  {!elSel.bloq && elSel.t !== 'sym' && elSel.t !== 'poi' && vertsDe(elSel).map((p, i) => <rect key={i} x={p[0] - 5 / s} y={p[1] - 5 / s} width={10 / s} height={10 / s} fill="#fff" stroke="#1a73e8" strokeWidth="2" vectorEffect="non-scaling-stroke" style={{ pointerEvents: 'none' }} />)}
                </g>
              )}
            </g>
          </svg>

          {guias?.txt && <div className="lyt-guiatxt">{guias.txt}</div>}
          {/* ayuda y trazo */}
          <div className="lyt-ayuda">{AYUDA[tool.startsWith('sym:') ? 'poi' : tool] && (tool.startsWith('sym:') ? `Tocá donde va: ${SIMBOLOS[tool.slice(4)].nombre}` : AYUDA[tool])}</div>
          {draft.length > 0 && ['line', 'zone', 'pasillo'].includes(tool) && (
            <div className="lyt-draftbar">
              <span>Largo exacto:</span>
              <input value={largoTxt} placeholder="ej: 1,78" inputMode="decimal" onChange={e => setLargoTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') agregarTramo() }} style={{ width: 70 }} />
              <button className="lyt-b" onClick={agregarTramo}>＋ Tramo</button>
              <button className="lyt-b" onClick={() => setDraft(d => d.slice(0, -1))}>↶ Quitar punto</button>
              {tool !== 'line' ? <button className="lyt-b pri" onClick={() => terminarDraft(true)}>✓ Cerrar zona</button> : <><button className="lyt-b" onClick={() => terminarDraft(true)}>Cerrar figura</button><button className="lyt-b pri" onClick={() => terminarDraft(false)}>✓ Terminar</button></>}
              <button className="lyt-b" onClick={cancelarDraft}>✕</button>
            </div>
          )}
          <div className="lyt-pie">
            <span>{cursor ? `x ${fmtM(cursor[0])} m · y ${fmtM(cursor[1])} m` : ''}</span>
            <span>Cuadrícula: {snapOn ? '1 m' : 'libre'} · Zoom {Math.round(s)} px/m</span>
          </div>
        </div>

        {/* propiedades */}
        <div className={`lyt-der ${panelDer ? 'open' : ''} ${derOculto ? 'oculto' : ''}`}>
          <button className="lyt-cerrar" onClick={() => setPanelDer(false)} title="Cerrar">⌄</button>
          <div className="lyt-tabs">
            {[['props', 'Propiedades'], ['rutas', 'Recorridos'], ['plano', 'Rótulo y leyenda'], ['fondo', 'Fondo'], ['capas', 'Capas']].map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}
          </div>

          {tab === 'props' && (
            <div className="lyt-pan">
              {tool === 'multi' && (
                <>
                  <div className="lyt-tit">{multi.length ? `${multi.length} elemento${multi.length > 1 ? 's' : ''} elegido${multi.length > 1 ? 's' : ''}` : 'Selección múltiple'}</div>
                  {!multi.length && <div className="lyt-nota">Tocá los elementos para sumarlos, o arrastrá un recuadro sobre un grupo. Tocá uno ya elegido para sacarlo. Con dos dedos movés o ampliás la vista.</div>}
                  <div className="lyt-fila" style={{ flexWrap: 'wrap', gap: 5 }}>
                    <button className="lyt-b" onClick={selTodo}>Todo</button>
                    <button className="lyt-b" disabled={!multi.length} onClick={selIguales} title="Suma todos los que son del mismo tipo que el primero">+ Iguales</button>
                    <button className="lyt-b" disabled={!multi.length} onClick={() => setMulti([])}>Ninguno</button>
                  </div>
                  {multi.length >= 2 && (
                    <>
                      <div className="lyt-h">Alinear</div>
                      <div className="lyt-grid3">
                        {[['izq', '⇤ Izquierda'], ['cx', '⇔ Centro'], ['der', '⇥ Derecha'], ['arr', '⤒ Arriba'], ['cy', '⇕ Medio'], ['aba', '⤓ Abajo']].map(([k, n]) => <button key={k} className="lyt-b" onClick={() => alinear(k)}>{n}</button>)}
                      </div>
                      <div className="lyt-h">Distribuir</div>
                      <div className="lyt-fila" style={{ gap: 5 }}>
                        <button className="lyt-b" style={{ flex: 1 }} onClick={() => distribuir('h')}>↔ Iguales en horizontal</button>
                        <button className="lyt-b" style={{ flex: 1 }} onClick={() => distribuir('v')}>↕ Iguales en vertical</button>
                      </div>
                      <label className="lyt-f" style={{ marginTop: 8 }}>Separación exacta entre bordes (m)
                        <span className="lyt-fila" style={{ alignItems: 'center' }}>
                          <NumInput value={sepFija} onCommit={setSepFija} width={60} />
                          <button className="lyt-b" onClick={() => distribuir('h', sepFija)}>↔</button>
                          <button className="lyt-b" onClick={() => distribuir('v', sepFija)}>↕</button>
                        </span>
                      </label>
                      <div className="lyt-nota">El primero y el último quedan donde están (salvo en separación exacta, donde queda fijo el primero).</div>
                    </>
                  )}
                  {multi.length > 0 && (
                    <>
                      <div className="lyt-h">Copiar en fila</div>
                      <FilaForm cfg={filaCfg} setCfg={setFilaCfg} onCrear={() => copiarEnFila(multi)} />
                      <div className="lyt-fila" style={{ marginTop: 10, flexWrap: 'wrap', gap: 5 }}>
                        <button className="lyt-b" onClick={() => fijar(multi, true)}>🔒 Bloquear</button>
                        <button className="lyt-b" onClick={() => fijar(multi, false)}>🔓 Desbloquear</button>
                        <button className="lyt-b dan" onClick={borrarVarios}>🗑 Borrar</button>
                      </div>
                    </>
                  )}
                </>
              )}
              {tool !== 'multi' && !elSel && <div className="lyt-vacio">Tocá un elemento con la herramienta <b>Seleccionar</b> para ver y editar sus datos. Con <b>Selección múltiple</b> podés alinear, distribuir y copiar en fila varios a la vez.<br /><br />Elementos: {doc.elementos.length}</div>}
              {tool !== 'multi' && elSel && (
                <>
                  <div className="lyt-tit">{elSel.t === 'zone' ? (elSel.tipo === 'pasillo' ? 'Pasillo' : 'Zona') : elSel.t === 'line' ? 'Línea' : elSel.t === 'sym' ? SIMBOLOS[elSel.simbolo]?.nombre : elSel.t === 'poi' ? 'Punto de interés' : elSel.t === 'cota' ? 'Cota' : 'Texto'}{elSel.bloq ? ' 🔒' : ''}</div>
                  <div className="lyt-fila" style={{ marginBottom: 8, gap: 5 }}>
                    <button className={`lyt-b ${elSel.bloq ? 'on' : ''}`} style={{ flex: 1 }} onClick={() => fijar([elSel.id], !elSel.bloq)} title="Un elemento bloqueado no se mueve ni se edita por accidente">{elSel.bloq ? '🔓 Desbloquear' : '🔒 Bloquear'}</button>
                    <button className="lyt-b" style={{ flex: 1 }} onClick={() => elegirHerr('multi')} title="Sumar más elementos para alinear, distribuir o copiar">☑ Elegir varios</button>
                  </div>
                  <fieldset className="lyt-fs" disabled={!!elSel.bloq}>
                  {(elSel.t === 'zone' || elSel.t === 'sym' || elSel.t === 'poi') && <label className="lyt-f">Nombre<input value={elSel.nombre || ''} onChange={e => updEl(elSel.id, { nombre: e.target.value }, true)} onBlur={() => {}} /></label>}
                  {elSel.t === 'text' && <><label className="lyt-f">Texto<input value={elSel.texto} onChange={e => updEl(elSel.id, { texto: e.target.value }, true)} /></label><label className="lyt-f">Tamaño (m)<NumInput value={elSel.tam || 0.8} min={0.1} onCommit={v => updEl(elSel.id, { tam: v })} /></label></>}
                  {elSel.t === 'zone' && (
                    <>
                      <label className="lyt-f">Tipo<span className="lyt-fila" style={{ alignItems: 'center', gap: 5 }}><select value={tipos[elSel.tipo] ? elSel.tipo : 'otro'} onChange={e => updEl(elSel.id, { tipo: e.target.value })}>{Object.entries(tipos).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}</select><button className="lyt-b" title="Agregar, renombrar o cambiar el color de los tipos de zona" onClick={() => setTab('plano')}>✎</button></span></label>
                      <div className="lyt-kv"><span>Perímetro</span><b>{fmtM(resumenZona(elSel).perimetro)} m</b></div>
                      <div className="lyt-kv"><span>Superficie</span><b>{fmtM(resumenZona(elSel).superficie, 1)} m²</b></div>
                    </>
                  )}
                  {elSel.t === 'line' && (
                    <>
                      <label className="lyt-f">Tipo de línea<select value={elSel.estilo} onChange={e => updEl(elSel.id, { estilo: e.target.value })}>{Object.entries(ESTILOS_LINEA).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}</select></label>
                      <label className="lyt-f">Grosor<select value={elSel.grosor} onChange={e => updEl(elSel.id, { grosor: Number(e.target.value) })}>{GROSORES.map(g => <option key={g.v} value={g.v}>{g.nombre}</option>)}</select></label>
                      <label className="lyt-f">Color<select value={elSel.color} onChange={e => updEl(elSel.id, { color: e.target.value })}>{COLORES.map(c => <option key={c.v} value={c.v}>{c.nombre}</option>)}</select></label>
                      <label className="lyt-f chk"><input type="checkbox" checked={!!elSel.cerrado} onChange={e => updEl(elSel.id, { cerrado: e.target.checked })} /> Figura cerrada</label>
                      <div className="lyt-kv"><span>Largo total</span><b>{fmtM(polyLen(elSel.pts, elSel.cerrado))} m</b></div>
                    </>
                  )}
                  {elSel.t === 'cota' && <div className="lyt-kv"><span>Distancia</span><b>{fmtM(dist(elSel.a, elSel.b))} m</b></div>}
                  {elSel.t === 'sym' && (
                    <>
                      <div className="lyt-fila"><label className="lyt-f">Ancho (m)<NumInput value={elSel.w} min={0.05} onCommit={v => updEl(elSel.id, { w: v })} /></label><label className="lyt-f">Alto (m)<NumInput value={elSel.h} min={0.05} onCommit={v => updEl(elSel.id, { h: v })} /></label></div>
                      <label className="lyt-f">Rotación (°)<span className="lyt-fila"><NumInput value={elSel.rot || 0} onCommit={v => updEl(elSel.id, { rot: v })} /><button className="lyt-b" onClick={() => updEl(elSel.id, { rot: ((elSel.rot || 0) + 90) % 360 })}>↻ 90°</button></span></label>
                    </>
                  )}
                  {(elSel.t === 'sym' || elSel.t === 'poi' || elSel.t === 'text') && (
                    <div className="lyt-fila"><label className="lyt-f">x (m)<NumInput value={elSel.x} onCommit={v => updEl(elSel.id, { x: v })} /></label><label className="lyt-f">y (m)<NumInput value={elSel.y} onCommit={v => updEl(elSel.id, { y: v })} /></label></div>
                  )}
                  {selTramos.length > 0 && (
                    <>
                      <div className="lyt-h">Medida de cada tramo</div>
                      {selTramos.map((t, k) => (
                        <div key={t.i} className="lyt-tramo"><span>Tramo {k + 1}</span><NumInput value={Math.round(t.largo * 100) / 100} min={0.01} onCommit={v => setLargoTramo(t, v)} /><span>m</span></div>
                      ))}
                      <div className="lyt-nota">Cambiar un largo mueve el punto final de ese tramo; escribí la medida exacta (ej: 1,78).</div>
                    </>
                  )}
                  <div className="lyt-h">Orden (superposición)</div>
                  <div className="lyt-fila" style={{ flexWrap: 'wrap' }}>
                    <button className="lyt-b" onClick={() => moverOrden(elSel.id, 'frente')}>⤒ Al frente</button>
                    <button className="lyt-b" onClick={() => moverOrden(elSel.id, 'subir')}>↑ Subir</button>
                    <button className="lyt-b" onClick={() => moverOrden(elSel.id, 'bajar')}>↓ Bajar</button>
                    <button className="lyt-b" onClick={() => moverOrden(elSel.id, 'fondo')}>⤓ Al fondo</button>
                  </div>
                  <div className="lyt-nota">Lo que está más abajo en la lista queda tapado por lo que está arriba.</div>
                  <div className="lyt-fila" style={{ marginTop: 10 }}>
                    <button className="lyt-b" onClick={() => {
                      const c = clon(elSel); c.id = uid(); delete c.bloq
                      if (c.pts) c.pts = c.pts.map(([x, y]) => [x + 1, y + 1]); else if (c.a) { c.a = [c.a[0] + 1, c.a[1] + 1]; c.b = [c.b[0] + 1, c.b[1] + 1] } else { c.x += 1; c.y += 1 }
                      addEl(c)
                    }}>⧉ Duplicar</button>
                    <button className="lyt-b dan" onClick={() => delEl(elSel.id)}>🗑 Borrar</button>
                  </div>
                  </fieldset>
                  <div className="lyt-h">Copiar en fila</div>
                  <FilaForm cfg={filaCfg} setCfg={setFilaCfg} onCrear={() => copiarEnFila([elSel.id])} />
                </>
              )}
            </div>
          )}

          {tab === 'rutas' && (
            <div className="lyt-pan">
              <label className="lyt-f">Velocidad a pie (m/s)<NumInput value={doc.velocidad || 1.2} min={0.1} onCommit={v => setDoc(d => ({ ...d, velocidad: v }))} /></label>
              {!ruta && !medida && <div className="lyt-vacio">Usá <b>Recorrido</b> para medir lo que se camina por los pasillos entre dos elementos, o <b>Medir</b> para ver la distancia entre ellos.</div>}
              {ruta?.A && !ruta.B && <div className="lyt-nota">Origen: <b>{ruta.A.nombre}</b>. Tocá el destino.</div>}
              {ruta?.res?.error && <div className="lyt-err">{ruta.res.error}</div>}
              {ruta?.res && !ruta.res.error && (
                <div className="lyt-ruta">
                  <div className="lyt-kv"><span>Origen</span><b>{ruta.A.nombre}</b></div>
                  <div className="lyt-kv"><span>Destino</span><b>{ruta.B.nombre}</b></div>
                  <div className="lyt-big">{fmtM(ruta.res.largo, 1)} m</div>
                  <div className="lyt-kv"><span>Giros</span><b>{ruta.res.giros}</b></div>
                  <div className="lyt-kv"><span>Tiempo a pie</span><b>≈ {Math.round(ruta.res.largo / (doc.velocidad || 1.2))} s</b></div>
                  <div className="lyt-nota">El primer y el último tramo van en línea recta desde/hasta el pasillo más cercano.</div>
                  <div className="lyt-fila"><button className="lyt-b pri" onClick={guardarRecorrido}>Guardar recorrido</button><button className="lyt-b" onClick={() => setRuta(null)}>Descartar</button></div>
                </div>
              )}
              {medida?.A && !medida.B && <div className="lyt-nota">Primer punto: <b>{medida.A.nombre}</b>. Tocá el segundo.</div>}
              {medida?.res && (
                <div className="lyt-ruta" style={{ background: '#eceff1', borderColor: '#90a4ae' }}>
                  <div className="lyt-kv"><span>De</span><b>{medida.A.nombre}</b></div>
                  <div className="lyt-kv"><span>A</span><b>{medida.B.nombre}</b></div>
                  <div className="lyt-kv"><span>Centro a centro</span><b>{fmtM(medida.res.centros)} m</b></div>
                  <div className="lyt-kv"><span>Borde a borde</span><b>{fmtM(medida.res.bordes)} m</b></div>
                  <button className="lyt-b" onClick={() => setMedida(null)}>Cerrar</button>
                </div>
              )}
              <div className="lyt-h">Recorridos guardados ({doc.recorridos.length})</div>
              {doc.recorridos.map(r => (
                <div key={r.id} className="lyt-tramo" style={{ gridTemplateColumns: '1fr auto auto' }}>
                  <span title={r.nombre}>{r.nombre}</span><b>{fmtM(r.largo, 1)} m</b>
                  <button className="lyt-b dan" onClick={() => cambiar(d => ({ recorridos: d.recorridos.filter(x => x.id !== r.id) }))}>✕</button>
                </div>
              ))}
            </div>
          )}

          {tab === 'plano' && (
            <div className="lyt-pan">
              <div className="lyt-h" style={{ marginTop: 0 }}>Rótulo del PDF</div>
              <div className="lyt-plant">
                {Object.entries(PLANTILLAS_ROTULO).map(([k, v]) => (
                  <button key={k} className={`lyt-pl ${rot.plantilla === k ? 'on' : ''}`} onClick={() => setRot({ plantilla: k })}>
                    <b>{v.nombre}</b><span>{v.desc}</span>
                  </button>
                ))}
              </div>
              {rot.plantilla !== 'ninguno' && (
                <>
                  <RotuloPrev doc={doc} usuario={usuario} />
                  <div className="lyt-h">Campos del rótulo</div>
                  {CAMPOS_ROTULO.filter(c => !c.fijo).map(c => (
                    <div key={c.id} className="lyt-campo">
                      <label className="lyt-f chk" style={{ marginBottom: 2 }}>
                        <input type="checkbox" checked={!!rot.campos[c.id]} onChange={e => setCampo(c.id, e.target.checked)} />
                        {c.libre ? <input className="lyt-tit-in" value={rot.titulos[c.id] ?? c.tit} onChange={e => setTitulo(c.id, e.target.value)} title="Nombre del campo" /> : c.tit}
                      </label>
                      {rot.campos[c.id] && !c.auto && (
                        <input
                          className="lyt-val-in"
                          value={c.id === 'rev' ? (doc.rev ?? 'A') : (rot.valores[c.id] ?? '')}
                          placeholder={c.ayuda || 'Texto del campo'}
                          onChange={e => (c.id === 'rev' ? setDoc(d => ({ ...d, rev: e.target.value })) : setValor(c.id, e.target.value))}
                        />
                      )}
                      {rot.campos[c.id] && c.auto && <div className="lyt-nota" style={{ margin: '2px 0' }}>{c.auto}</div>}
                    </div>
                  ))}
                  <label className="lyt-f" style={{ marginTop: 6 }}>Texto del pie (bajo el nombre del plano)
                    <input value={rot.pie} placeholder="Ej: Empresa · Planta · Medidas en metros" onChange={e => setRot({ pie: e.target.value })} />
                  </label>
                  <div className="lyt-nota">El nombre del plano es el de la barra de arriba. El pie se imprime solo en la plantilla Estándar. Los cambios valen para este layout; “Duplicar” la pestaña los copia.</div>
                  <button className="lyt-b" onClick={() => { if (window.confirm('¿Volver el rótulo a como venía de fábrica?')) setDoc(d => { const x = { ...d }; delete x.rotulo; return x }) }}>↺ Restablecer rótulo</button>
                </>
              )}

              <div className="lyt-h">Tipos de zona</div>
              <div className="lyt-nota">Se usan al dibujar zonas y en la leyenda. Cambiá nombre y color, o agregá los tuyos. Si borrás uno, sus zonas pasan a “{tipos.otro.nombre}”.</div>
              {Object.entries(tipos).map(([k, v]) => k === 'pasillo' ? (
                <div key={k} className="lyt-tipo"><i style={{ background: 'repeating-linear-gradient(45deg,#eceff1,#eceff1 3px,#b0bec5 3px,#b0bec5 4px)' }} /><span>{v.nombre}</span><em>fijo</em></div>
              ) : (
                <div key={k} className="lyt-tipo">
                  <input type="color" value={v.color} onChange={e => editarTipo(k, { color: e.target.value })} title="Color" />
                  <input value={v.nombre} onChange={e => editarTipo(k, { nombre: e.target.value })} />
                  {k !== 'otro' ? <button className="lyt-b dan" onClick={() => borrarTipo(k)} title="Borrar este tipo">✕</button> : <em>base</em>}
                </div>
              ))}
              <div className="lyt-fila" style={{ marginTop: 6, flexWrap: 'wrap', gap: 5 }}>
                <button className="lyt-b pri" onClick={nuevoTipo}>＋ Nuevo tipo</button>
                {doc.tiposZona && <button className="lyt-b" onClick={restaurarTipos}>Volver a los de fábrica</button>}
              </div>

              <div className="lyt-h">Leyenda en el PDF</div>
              <label className="lyt-f chk"><input type="checkbox" checked={doc.leyenda !== false} onChange={e => setDoc(d => ({ ...d, leyenda: e.target.checked }))} /> Incluir leyenda en el PDF</label>
              {(() => {
                const ley = datosLeyenda(doc)
                if (!ley.zonas.length && !ley.simbolos.length) return <div className="lyt-nota">Todavía no hay zonas ni símbolos para listar.</div>
                return (
                  <div className="lyt-ley">
                    {ley.zonas.map(z => <div key={z.id} className="lyt-tipo"><i style={z.pasillo ? { background: 'repeating-linear-gradient(45deg,#eceff1,#eceff1 3px,#b0bec5 3px,#b0bec5 4px)' } : { background: z.color }} /><span>{z.nombre}</span></div>)}
                    {ley.simbolos.map(si => {
                      const b = SIMBOLOS[si.id]
                      const k = 22 / Math.max(b.w, b.h)
                      return (
                        <div key={si.id} className="lyt-tipo">
                          <svg width="26" height="22" viewBox="-0.5 -0.5 27 23"><g transform={`translate(${(26 - b.w * k) / 2} ${(22 - b.h * k) / 2}) scale(${k})`}><Prims base={b} el={{ x: b.w / 2, y: b.h / 2, w: b.w, h: b.h, rot: 0 }} /></g></svg>
                          <span>{si.nombre}</span><em>×{si.n}</em>
                        </div>
                      )
                    })}
                  </div>
                )
              })()}
              <div className="lyt-nota">La leyenda se arma sola con lo que dibujaste y sale en una columna a la derecha del PDF.</div>

              <div className="lyt-h">Notas del plano</div>
              <textarea className="lyt-notas" rows={6} placeholder="Ej: Medidas en metros. Revisión A: propuesta de reubicación de puestos de preformado…" value={doc.notas || ''} onChange={e => setDoc(d => ({ ...d, notas: e.target.value }))} />
              <div className="lyt-nota">Las notas se imprimen en el PDF, debajo de la leyenda.</div>
            </div>
          )}

          {tab === 'fondo' && (
            <div className="lyt-pan">
              {!doc.fondo && (
                <>
                  <div className="lyt-nota">Podés calcar sobre un plano o foto tomada desde arriba. Después calibrás la escala con una distancia que conozcas.</div>
                  <label className="lyt-b pri" style={{ display: 'block', textAlign: 'center', margin: '8px 0' }}>
                    {subiendo ? 'Subiendo…' : '📎 Elegir plano (imagen o PDF)'}
                    <input type="file" accept="image/*,application/pdf" hidden disabled={subiendo} onChange={e => { subirFondo(e.target.files?.[0]); e.target.value = '' }} />
                  </label>
                  {errFondo && <div className="lyt-err">{errFondo}</div>}
                </>
              )}
              {doc.fondo && (
                <>
                  <label className="lyt-f">Transparencia<input type="range" min="0.1" max="1" step="0.05" value={doc.fondo.opacidad ?? 0.5} onChange={e => mutar(d => ({ fondo: { ...d.fondo, opacidad: Number(e.target.value) } }))} /></label>
                  <div className="lyt-fila"><label className="lyt-f">x (m)<NumInput value={doc.fondo.x} onCommit={v => cambiar(d => ({ fondo: { ...d.fondo, x: v } }))} /></label><label className="lyt-f">y (m)<NumInput value={doc.fondo.y} onCommit={v => cambiar(d => ({ fondo: { ...d.fondo, y: v } }))} /></label></div>
                  <label className="lyt-f">Ancho del plano (m)<NumInput value={doc.fondo.ancho} min={0.5} onCommit={v => cambiar(d => ({ fondo: { ...d.fondo, ancho: v, alto: (d.fondo.alto * v) / d.fondo.ancho } }))} /></label>
                  <div className="lyt-h">Calibrar escala</div>
                  {tool !== 'calib' && <button className="lyt-b pri" onClick={() => { cancelarDraft(); setTool('calib'); setPanelIzq(false) }}>Marcar dos puntos conocidos</button>}
                  {tool === 'calib' && calib.length < 2 && <div className="lyt-nota">Tocá el punto A y después el B sobre el plano ({calib.length}/2).</div>}
                  {tool === 'calib' && calib.length === 2 && <Calib medido={dist(calib[0], calib[1])} onAplicar={aplicarCalibracion} onCancelar={() => { setCalib([]); setTool('select') }} />}
                  <button className="lyt-b dan" style={{ marginTop: 12 }} onClick={() => { if (window.confirm('¿Quitar el plano de fondo?')) cambiar(() => ({ fondo: null })) }}>Quitar plano de fondo</button>
                </>
              )}
            </div>
          )}

          {tab === 'capas' && (
            <div className="lyt-pan">
              {CAPAS.map(([k, n]) => <label key={k} className="lyt-f chk"><input type="checkbox" checked={!capasOff[k]} onChange={e => setCapasOff(c => ({ ...c, [k]: !e.target.checked }))} /> {n}</label>)}
              <div className="lyt-nota">Una capa oculta tampoco se puede seleccionar. En el PDF y el DXF salen todas.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function RotuloPrev({ doc, usuario }) {
  const r = rotuloDe(doc)
  const filas = filasRotulo(celdasRotulo(doc, { usuario, escala: '1:100' }), r.plantilla)
  const alto = PLANTILLAS_ROTULO[r.plantilla].alto
  return (
    <div className="lyt-rotprev" style={{ height: Math.max(38, alto * 3.2) }}>
      {filas.map((fila, i) => (
        <div key={i} className="lyt-rotfila">
          {fila.map((c, j) => (
            <div key={j} className="lyt-rotcel" style={{ flex: c.peso }}>
              <small>{c.tit}</small>
              <b className={c.id === 'plano' ? 'g' : ''}>{c.val || ' '}</b>
              {c.id === 'plano' && r.pie && r.plantilla === 'estandar' && <i>{r.pie}</i>}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function FilaForm({ cfg, setCfg, onCrear }) {
  const set = patch => setCfg(c => ({ ...c, ...patch }))
  const dir = (k, v, a, b) => (
    <span className="lyt-seg">
      <button className={cfg[k] === 1 ? 'on' : ''} onClick={() => set({ [k]: 1 })}>{a}</button>
      <button className={cfg[k] === -1 ? 'on' : ''} onClick={() => set({ [k]: -1 })}>{b}</button>
    </span>
  )
  return (
    <div className="lyt-fila-form">
      <div className="lyt-fila">
        <label className="lyt-f">Columnas →<NumInput value={cfg.cols} min={1} width={54} onCommit={v => set({ cols: Math.round(v) })} /></label>
        <label className="lyt-f">Filas ↓<NumInput value={cfg.rows} min={1} width={54} onCommit={v => set({ rows: Math.round(v) })} /></label>
      </div>
      <div className="lyt-fila">
        <label className="lyt-f">Separación horiz. (m)<NumInput value={cfg.gx} width={54} onCommit={v => set({ gx: v })} /></label>
        <label className="lyt-f">Separación vert. (m)<NumInput value={cfg.gy} width={54} onCommit={v => set({ gy: v })} /></label>
      </div>
      <div className="lyt-fila" style={{ alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11.5, color: '#556' }}>Hacia:</span>{dir('dx', 1, '→ derecha', '← izquierda')}{dir('dy', 1, '↓ abajo', '↑ arriba')}
      </div>
      <label className="lyt-f chk"><input type="checkbox" checked={cfg.numerar} onChange={e => set({ numerar: e.target.checked })} /> Numerar los nombres (Puesto 1, 2, 3…)</label>
      <button className="lyt-b pri" onClick={onCrear}>▦ Crear {Math.max(1, Math.round(cfg.cols) || 1) * Math.max(1, Math.round(cfg.rows) || 1) - 1} copia(s)</button>
      <div className="lyt-nota">La separación se mide de borde a borde; 0 deja las copias pegadas. Con varios elementos elegidos se copia todo el grupo.</div>
    </div>
  )
}

function Calib({ medido, onAplicar, onCancelar }) {
  const [txt, setTxt] = useState('')
  return (
    <div className="lyt-ruta" style={{ background: '#fff3e0', borderColor: '#f57c00' }}>
      <div className="lyt-kv"><span>Medido hoy</span><b>{fmtM(medido)} m</b></div>
      <label className="lyt-f">Distancia real entre A y B (m)
        <input value={txt} inputMode="decimal" placeholder="ej: 8" onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') onAplicar(parseM(txt)) }} />
      </label>
      <div className="lyt-fila"><button className="lyt-b pri" onClick={() => onAplicar(parseM(txt))}>Calibrar</button><button className="lyt-b" onClick={onCancelar}>Cancelar</button></div>
    </div>
  )
}

const CSS = `
.lyt-root{-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;display:flex;flex-direction:column;height:calc(100dvh - 58px - var(--lyt-extra,0px));min-height:420px;background:#eef1f6;font-size:13px;color:#1d2433;position:relative}
.lyt-root *{box-sizing:border-box}
.lyt-root input,.lyt-root select,.lyt-root textarea{user-select:text;-webkit-user-select:text}
.lyt-root svg text{user-select:none;-webkit-user-select:none}
.lyt-top{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 8px;background:#fff;border-bottom:1px solid #dde3ee}
.lyt-grow{flex:1}
.lyt-nombre{font-size:14px;font-weight:700;border:1px solid #dde3ee;border-radius:6px;padding:6px 8px;min-width:140px;max-width:240px}
.lyt-b{border:1px solid #cfd6e4;background:#f3f5f9;border-radius:7px;padding:6px 10px;font-size:12.5px;font-weight:600;cursor:pointer;color:#1d2433}
.lyt-b:disabled{opacity:.4;cursor:default}
.lyt-b.on{background:#1a73e8;color:#fff;border-color:#1a73e8}
.lyt-b.pri{background:#1a73e8;color:#fff;border-color:#1a73e8}
.lyt-b.dan{background:#ffebee;color:#c62828;border-color:#ffcdd2}
.lyt-sel,.lyt-root select{border:1px solid #cfd6e4;border-radius:6px;padding:5px 6px;font-size:12.5px;background:#fff;max-width:100%}
.lyt-estado{font-size:12px;color:#2e7d32;font-weight:700}.lyt-estado.warn{color:#e65100}
.lyt-body{flex:1;display:flex;min-height:0}
.lyt-izq{width:210px;flex-shrink:0;background:#fff;border-right:1px solid #dde3ee;overflow-y:auto;padding:8px}
.lyt-der{width:290px;flex-shrink:0;background:#fff;border-left:1px solid #dde3ee;overflow-y:auto}
.lyt-centro{flex:1;min-width:0;position:relative;overflow:hidden}
.lyt-h{font-size:11px;font-weight:700;color:#667;letter-spacing:.5px;text-transform:uppercase;margin:12px 0 6px}
.lyt-herr{display:grid;grid-template-columns:1fr;gap:3px}
.lyt-t{display:flex;align-items:center;gap:7px;padding:7px 8px;border-radius:7px;border:none;background:#f3f5f9;font-size:12.5px;cursor:pointer;text-align:left}
.lyt-t i{font-style:normal;width:16px;text-align:center}
.lyt-t.on{background:#1a73e8;color:#fff;font-weight:700}
.lyt-opc{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;align-items:center;font-size:12px}
.lyt-c{border:1px solid #cfd6e4;background:#fff;border-radius:12px;padding:4px 9px;font-size:11.5px;cursor:pointer}
.lyt-c.on{background:#1a73e8;color:#fff;border-color:#1a73e8}
.lyt-busca{width:100%;border:1px solid #cfd6e4;border-radius:6px;padding:6px 8px;font-size:12.5px}
.lyt-sims{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:6px}
.lyt-sim{display:flex;flex-direction:column;align-items:center;gap:2px;border:1px solid #dde3ee;background:#fafbfd;border-radius:8px;padding:5px 2px;font-size:10.5px;cursor:pointer;text-align:center}
.lyt-sim.on{border-color:#1a73e8;background:#e8f0fe}
.lyt-ayuda{position:absolute;left:10px;top:8px;background:#fffffff2;border-radius:8px;padding:5px 10px;font-size:12px;color:#445;box-shadow:0 1px 3px #0002;pointer-events:none;max-width:60%}
.lyt-ayuda:empty{display:none}
.lyt-draftbar{position:absolute;left:50%;transform:translateX(-50%);bottom:34px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;background:#fff;border-radius:10px;padding:7px 10px;box-shadow:0 2px 8px #0003;font-size:12px;max-width:96%}
.lyt-draftbar input{border:1px solid #cfd6e4;border-radius:6px;padding:5px 7px}
.lyt-pie{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;padding:4px 10px;font-size:11.5px;color:#556;background:#ffffffd9;pointer-events:none}
.lyt-tabs{display:flex;border-bottom:1px solid #dde3ee;position:sticky;top:0;background:#fff;z-index:2}
.lyt-tabs button{flex:1;padding:9px 2px;border:none;background:none;font-size:12px;cursor:pointer;color:#667;border-bottom:2px solid transparent}
.lyt-tabs button.on{color:#1a73e8;font-weight:700;border-bottom-color:#1a73e8}
.lyt-pan{padding:10px}
.lyt-vacio{color:#667;line-height:1.5;font-size:12.5px}
.lyt-tit{font-size:15px;font-weight:700;margin-bottom:8px}
.lyt-f{display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:#556;margin-bottom:8px}
.lyt-f input:not([type=checkbox]):not([type=range]),.lyt-f select{border:1px solid #cfd6e4;border-radius:6px;padding:6px 7px;font-size:13px;color:#1d2433;width:100%}
.lyt-f.chk{flex-direction:row;align-items:center;gap:7px;font-size:12.5px;color:#1d2433}
.lyt-fila{display:flex;gap:8px;align-items:flex-end}.lyt-fila .lyt-f{flex:1}
.lyt-kv{display:flex;justify-content:space-between;padding:3px 0;font-size:12.5px}.lyt-kv span{color:#667}
.lyt-tramo{display:grid;grid-template-columns:70px 1fr 16px;gap:6px;align-items:center;margin-bottom:5px;font-size:12.5px}
.lyt-tramo input{border:1px solid #cfd6e4;border-radius:6px;padding:5px 7px;width:100%}
.lyt-nota{font-size:11.5px;color:#667;background:#f6f8fb;border-radius:6px;padding:6px 8px;margin:6px 0;line-height:1.4}
.lyt-err{font-size:12px;color:#b71c1c;background:#ffebee;border-radius:6px;padding:8px;margin:6px 0}
.lyt-ruta{background:#e8f5e9;border:1.5px solid #43a047;border-radius:8px;padding:10px;margin:8px 0}
.lyt-big{font-size:24px;font-weight:700;color:#2e7d32;text-align:center;padding:4px 0}
.lyt-tabs{flex-wrap:wrap}.lyt-tabs button{flex:1 1 30%}
.lyt-fs{border:0;padding:0;margin:0;min-width:0}.lyt-fs:disabled{opacity:.55}
.lyt-grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px}.lyt-grid3 .lyt-b{padding:6px 2px;font-size:11.5px}
.lyt-tipo{display:flex;align-items:center;gap:7px;margin-bottom:5px;font-size:12.5px}
.lyt-tipo span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lyt-tipo em{font-size:11px;color:#889;font-style:normal}
.lyt-tipo i{width:22px;height:16px;border:1px solid #2b3547;border-radius:3px;flex-shrink:0}
.lyt-tipo input[type=color]{width:30px;height:26px;padding:0;border:1px solid #cfd6e4;border-radius:5px;background:#fff;flex-shrink:0}
.lyt-tipo input:not([type=color]){flex:1;min-width:0;border:1px solid #cfd6e4;border-radius:6px;padding:5px 7px;font-size:13px}
.lyt-ley{background:#f6f8fb;border-radius:8px;padding:8px;margin:6px 0;max-height:260px;overflow-y:auto}
.lyt-notas{width:100%;border:1px solid #cfd6e4;border-radius:6px;padding:7px 8px;font-size:13px;font-family:inherit;resize:vertical}
.lyt-fila-form{background:#f6f8fb;border-radius:8px;padding:8px}
.lyt-seg{display:inline-flex;border:1px solid #cfd6e4;border-radius:7px;overflow:hidden}
.lyt-seg button{border:none;background:#fff;padding:5px 8px;font-size:11.5px;cursor:pointer}
.lyt-seg button.on{background:#1a73e8;color:#fff}
.lyt-top1,.lyt-top2{display:contents}
.lyt-acc{border:1px solid #dde3ee;border-radius:8px;margin-top:5px;overflow:hidden}
.lyt-acc-h{display:flex;align-items:center;gap:7px;width:100%;border:none;background:#f3f5f9;padding:8px 9px;font-size:12.5px;font-weight:700;color:#1d2433;cursor:pointer;text-align:left;border-radius:8px}
.lyt-acc-h.on{background:#e8f0fe;color:#1a56b0;border-radius:8px 8px 0 0}
.lyt-acc-h span{width:12px;color:#667}
.lyt-acc-h em{margin-left:auto;font-style:normal;font-weight:600;font-size:11px;color:#778;background:#fff;border-radius:10px;padding:1px 7px}
.lyt-acc .lyt-sims{margin:0;padding:6px}
.lyt-izq > .lyt-acc-h{margin-top:12px;background:none;padding:2px 0;font-size:11px;letter-spacing:.5px;text-transform:uppercase;color:#667}
.lyt-cerrar{display:none}
.lyt-guiatxt{position:absolute;left:50%;transform:translateX(-50%);bottom:34px;background:#e91e63;color:#fff;font-weight:700;font-size:12px;border-radius:14px;padding:5px 14px;pointer-events:none;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis;z-index:5}
.lyt-plant{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.lyt-pl{display:flex;flex-direction:column;gap:2px;text-align:left;border:1px solid #cfd6e4;background:#fff;border-radius:8px;padding:7px 8px;cursor:pointer;font-size:11px;color:#667}
.lyt-pl b{font-size:12.5px;color:#1d2433}
.lyt-pl.on{border-color:#1a73e8;background:#e8f0fe}
.lyt-rotprev{display:flex;flex-direction:column;border:1.5px solid #2b3547;border-radius:2px;margin:8px 0;background:#fff;overflow:hidden}
.lyt-rotfila{display:flex;flex:1;min-height:0;border-top:1px solid #2b3547}.lyt-rotfila:first-child{border-top:none}
.lyt-rotcel{display:flex;flex-direction:column;justify-content:center;padding:2px 5px;border-left:1px solid #2b3547;min-width:0;overflow:hidden}.lyt-rotcel:first-child{border-left:none}
.lyt-rotcel small{font-size:7px;color:#789}.lyt-rotcel b{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lyt-rotcel b.g{font-size:12px}.lyt-rotcel i{font-size:6.5px;color:#789;font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lyt-campo{margin-bottom:6px}
.lyt-val-in,.lyt-tit-in{width:100%;border:1px solid #cfd6e4;border-radius:6px;padding:5px 7px;font-size:12.5px}
.lyt-tit-in{width:auto;flex:1;min-width:0}
.only-m{display:none}
.lyt-der.oculto{display:none}
@media (max-width:900px){
  .only-d{display:none}
  .lyt-der.oculto{display:none}
  .lyt-der.oculto.open{display:block}
  .lyt-top{flex-direction:column;align-items:stretch;flex-wrap:nowrap;gap:5px;padding:5px 8px}
  .lyt-top1{display:flex;gap:6px;align-items:center}
  .lyt-top1 .lyt-nombre{flex:1;min-width:0;max-width:none}
  .lyt-top2{display:flex;gap:6px;align-items:center;overflow-x:auto;flex-wrap:nowrap;padding-bottom:2px;scrollbar-width:none}
  .lyt-top2::-webkit-scrollbar{display:none}
  .lyt-top2 > *{flex-shrink:0}
  .lyt-grow{display:none}
  .lyt-b{min-height:34px}
  .lyt-c{padding:6px 11px}
  .lyt-herr{grid-template-columns:1fr 1fr}
  .lyt-t{padding:8px 6px;font-size:12px;gap:5px;line-height:1.2}
  .lyt-der{top:auto !important;left:0;right:0;width:auto !important;max-height:52%;border-left:none;border-top:1px solid #c5cddc;border-radius:14px 14px 0 0;box-shadow:0 -4px 16px #0003}
  .lyt-cerrar{display:block;position:sticky;top:0;z-index:3;margin:0 auto;width:44px;height:16px;border:none;background:#fff;border-radius:14px 14px 0 0;cursor:pointer;color:#99a;font-size:14px;line-height:12px;text-align:center}
  .lyt-pan{padding-bottom:24px}
  .lyt-tabs{top:16px}
  .lyt-draftbar{bottom:40px}
  .only-m{display:inline-block}
  .lyt-izq,.lyt-der{position:absolute;top:0;bottom:0;z-index:20;display:none;box-shadow:0 0 12px #0004}
  .lyt-izq{left:0;width:280px;max-width:90%}.lyt-der{right:0;width:300px}
  .lyt-izq.open,.lyt-der.open{display:block}
  .lyt-body{position:relative}
  .lyt-ayuda{max-width:80%}
}
`
