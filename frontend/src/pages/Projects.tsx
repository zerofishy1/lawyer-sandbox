import { Link } from 'react-router-dom'
import { useEffect } from 'react'
import useAppStore from '../store/useAppStore'
import { listDocuments } from '../api/documents'

export default function Projects() {
  const { docs, setCurrentDoc } = useAppStore()
  // ↓ Хук должен быть внутри компонента:
  useEffect(() => {
    let alive = true
    listDocuments()
      .then((res) => { if (alive) console.log('server docs:', res.items) /* TODO: setDocsFromServer(res.items) */ })
      .catch(console.error)
    return () => { alive = false }
  }, [])

  return (
    <div className="grid gap-4">
      <div className="section-title">Проекты / Документы</div>
      {docs.length === 0 && (
        <div className="card p-6 text-muted">
          Пока нет документов. Загрузите первый файл на странице «Загрузка».
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {docs.map(d => (
          <div key={d.id} className="card p-4">
            <div className="font-semibold">{d.name}</div>
            <div className="text-xs text-muted">Клауз: {d.blocks.length}</div>
            <div className="mt-3 flex gap-2">
              <Link to="/sandbox" onClick={() => setCurrentDoc(d.id)} className="btn btn-primary">
                Открыть
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
// ⛔️ никаких useEffect вне компонента!