import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../firebase'
import Header from '../../components/Header'
import { useAuth } from '../../context/AuthContext'
import { compressImage } from '../../utils/compressImage'
import LayoutTabs from './LayoutTabs'

// El plano de fondo (foto o PDF) va a Cloudinary, como todas las imágenes de la app.
async function subirFondo(file) {
  const f = file.size > 8 * 1024 * 1024 ? await compressImage(file) : file
  const fd = new FormData()
  fd.append('file', f)
  fd.append('upload_preset', 'tuberia_fotos')
  fd.append('folder', 'layout_fondos')
  const res = await fetch('https://api.cloudinary.com/v1_1/vgia9y4h/image/upload', { method: 'POST', body: fd })
  const data = await res.json()
  if (!data.secure_url) throw new Error(data.error?.message || 'No se pudo subir el plano')
  let url = data.secure_url
  // Un PDF se muestra como imagen de su primera página
  if (/\.pdf$/i.test(url)) url = url.replace('/upload/', '/upload/pg_1,w_2400,f_jpg/').replace(/\.pdf$/i, '.jpg')
  return { url, public_id: data.public_id }
}

// Firestore no admite listas dentro de listas (los puntos del dibujo lo son),
// así que el layout completo se guarda como un solo texto JSON.
const DOC = () => doc(db, 'config', 'layout_planta')

export default function LayoutPage() {
  const { isAdmin, user } = useAuth()
  const navigate = useNavigate()
  const [inicial, setInicial] = useState(null)
  const [estado, setEstado] = useState('guardado')
  const [error, setError] = useState('')
  const ultimo = useRef(null)
  const pendiente = useRef(false)
  const timer = useRef(null)

  useEffect(() => {
    if (!isAdmin) { navigate('/'); return }
    getDoc(DOC())
      .then(s => {
        let d = {}
        try { d = s.exists() && s.data().datos ? JSON.parse(s.data().datos) : {} } catch { d = {} }
        setInicial(d)
      })
      .catch(e => setError('No se pudo leer el layout: ' + e.message))
  }, [isAdmin, navigate])

  async function guardar(d) {
    setEstado('guardando')
    try {
      await setDoc(DOC(), { datos: JSON.stringify({ v: 2, layouts: d.layouts, activo: d.activo }), v: 2, actualizadoEn: serverTimestamp(), actualizadoPor: user?.display || '' })
      pendiente.current = false
      setEstado(e => (pendiente.current ? 'sin-guardar' : 'guardado'))
    } catch (e) {
      console.error(e)
      setEstado('error')
    }
  }
  function onChange(d) {
    ultimo.current = d
    pendiente.current = true
    setEstado('sin-guardar')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => guardar(d), 1800)
  }
  function onGuardar() {
    if (!ultimo.current) { setEstado('guardado'); return }
    clearTimeout(timer.current)
    guardar(ultimo.current)
  }
  // al salir de la pantalla no se pierde lo último
  useEffect(() => () => { clearTimeout(timer.current); if (pendiente.current && ultimo.current) guardar(ultimo.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isAdmin) return null
  return (
    <div className="app">
      <Header title="🗺️ Layout de planta" back="/" />
      {error && <div className="login-error" style={{ margin: 12 }}>⚠️ {error}</div>}
      {!inicial && !error && <div style={{ padding: 20, color: 'var(--text-secondary)' }}>Cargando layout…</div>}
      {inicial && <LayoutTabs inicial={inicial} onData={onChange} estado={estado} onGuardar={onGuardar} usuario={user?.display} onSubirFondo={subirFondo} />}
    </div>
  )
}
