import { useNavigate } from 'react-router-dom'
import FileDropzone from '../components/FileDropzone'
import useAppStore from '../store/useAppStore'
import { createDocument } from '../api/documents'
import { useAuthStore } from '../store/authStore'
import { PERMISSIONS } from '../auth/permissions'

export default function Upload() {
  const setCurrentDoc = useAppStore(s => s.setCurrentDoc)
  const upsertServerDoc = useAppStore(s => s.upsertServerDoc)
  const nav = useNavigate()
  const canCreate = useAuthStore(s => !!s.user?.permissions.includes(PERMISSIONS.DOCUMENT_CREATE))

  const onText = async (name: string, text: string) => {
    if (!canCreate) return
    try {
      const serverDoc = await createDocument({ name, text })
      const localId = upsertServerDoc({
        id: serverDoc.id,
        name: serverDoc.name,
        blocks: serverDoc.blocks,
      })
      setCurrentDoc(localId)
      nav('/sandbox')
    } catch (e: any) {
      alert(e.message || "Ошибка создания документа")
    }
  }

  return (
    <div className="grid gap-4">
      <div className="section-title">Загрузка документа</div>
      {!canCreate && (
        <div className="card p-4 text-danger text-sm">
          У вашей роли нет права на создание документов.
        </div>
      )}
      <FileDropzone onText={onText} disabled={!canCreate} />
    </div>
  )
}
