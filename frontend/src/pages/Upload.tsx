import { useNavigate } from 'react-router-dom'
import FileDropzone from '../components/FileDropzone'
import useAppStore from '../store/useAppStore'
import { createDocument } from '../api/documents'      // ← добавь

export default function Upload() {
  const setCurrentDoc = useAppStore(s => s.setCurrentDoc)
  const addDoc = useAppStore(s => s.addDoc)            // оставим как маппер UI
  const nav = useNavigate()

  const onText = async (name: string, text: string) => {
    try {
      const serverDoc = await createDocument({ name, text })
      // маппим серверный ответ в UI-вид (id как string, blocks как [{id,text}])
      const uiId = String(serverDoc.id)
      const blocks = serverDoc.blocks.map((t, i) => ({ id: `${serverDoc.id}:${i}`, text: t }))
      addDoc(serverDoc.name, blocks.map(b => b.text).join("\n\n")) // либо сделай addDocFromServer в сторе
      setCurrentDoc(uiId)
      nav('/sandbox')
    } catch (e: any) {
      alert(e.message || "Ошибка создания документа")
    }
  }

  return (
    <div className="grid gap-4">
      <div className="section-title">Загрузка документа</div>
      <FileDropzone onText={onText} />
    </div>
  )
}