import { useState, useRef, useEffect } from 'react'
import { uid } from './layoutGeom'
import LayoutEditor from './LayoutEditor'

const RANGO = { zone: 0, line: 1, sym: 2, cota: 3, text: 4, poi: 5 }

export function nuevoLayout(n = 1, nombre) {
  return { id: uid(), nombre: nombre || `Layout ${n}`, rev: 'A', elementos: [], recorridos: [], fondo: null, velocidad: 1.2 }
}

// Acepta el formato viejo (un solo layout, V317) y el nuevo (varias pestañas)
export function normalizar(d) {
  if (d && Array.isArray(d.layouts) && d.layouts.length) {
    return { layouts: d.layouts.map(l => ({ ...nuevoLayout(1), ...l })), activo: d.layouts.some(l => l.id === d.activo) ? d.activo : d.layouts[0].id }
  }
  if (d && (d.elementos?.length || d.nombre)) {
    // antes se dibujaba por tipo (zonas debajo, símbolos arriba): se conserva ese orden al pasar a "orden libre"
    const elementos = [...(d.elementos || [])].sort((a, b) => (RANGO[a.t] ?? 9) - (RANGO[b.t] ?? 9))
    const l = { ...nuevoLayout(1), ...d, elementos, id: uid() }
    return { layouts: [l], activo: l.id }
  }
  const l = nuevoLayout(1)
  return { layouts: [l], activo: l.id }
}

export default function LayoutTabs({ inicial, onData, estado, onGuardar, usuario, onSubirFondo }) {
  const [data, setData] = useState(() => normalizar(inicial))
  const ref = useRef(data)
  ref.current = data
  const primera = useRef(true)
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    onData?.(data)
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = data.layouts.find(l => l.id === data.activo) || data.layouts[0]

  const alCambiar = doc => setData(d => ({ ...d, layouts: d.layouts.map(l => (l.id === d.activo ? { ...l, ...doc, id: l.id } : l)) }))
  const ir = id => setData(d => ({ ...d, activo: id }))
  const nuevo = () => setData(d => { const l = nuevoLayout(d.layouts.length + 1); return { layouts: [...d.layouts, l], activo: l.id } })
  const duplicar = () => setData(d => {
    const o = d.layouts.find(l => l.id === d.activo)
    const l = { ...JSON.parse(JSON.stringify(o)), id: uid(), nombre: `${o.nombre} (copia)` }
    return { layouts: [...d.layouts, l], activo: l.id }
  })
  const eliminar = () => {
    if (data.layouts.length < 2) { alert('Tiene que quedar al menos un layout.'); return }
    if (!window.confirm(`¿Eliminar el layout "${act.nombre}"? No se puede deshacer.`)) return
    setData(d => { const ls = d.layouts.filter(l => l.id !== d.activo); return { layouts: ls, activo: ls[0].id } })
  }

  return (
    <div style={{ '--lyt-extra': '42px' }}>
      <div className="lyt-tabsbar">
        <style>{CSS}</style>
        {data.layouts.map(l => (
          <button key={l.id} className={`lyt-tab ${l.id === act.id ? 'on' : ''}`} onClick={() => ir(l.id)} title={l.nombre}>{l.nombre || 'Sin nombre'}</button>
        ))}
        <button className="lyt-tab mas" onClick={nuevo} title="Nuevo layout en blanco">＋</button>
        <span style={{ flex: 1 }} />
        <button className="lyt-tab acc" onClick={duplicar} title="Copiar el layout actual (ej: para armar una propuesta)">⧉ Duplicar</button>
        <button className="lyt-tab acc dan" onClick={eliminar}>🗑 Eliminar</button>
      </div>
      <LayoutEditor key={act.id} initial={act} onChange={alCambiar} estado={estado} onGuardar={onGuardar} usuario={usuario} onSubirFondo={onSubirFondo} />
    </div>
  )
}

const CSS = `
.lyt-tabsbar{display:flex;align-items:center;gap:4px;padding:5px 8px 0;background:#dde3ee;overflow-x:auto;height:42px;border-bottom:1px solid #c5cddc}
.lyt-tab{border:1px solid #c5cddc;border-bottom:none;background:#eef1f6;border-radius:8px 8px 0 0;padding:7px 14px;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis;color:#445}
.lyt-tab.on{background:#fff;color:#1a73e8;box-shadow:0 -2px 0 #1a73e8 inset}
.lyt-tab.mas{padding:7px 11px;color:#1a73e8}
.lyt-tab.acc{background:none;border:none;color:#445;font-size:12px}
.lyt-tab.dan{color:#c62828}
`
