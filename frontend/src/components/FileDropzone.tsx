import React, { useState, useCallback } from 'react'
import Button from './Button'
import { chooseReader } from '../utils/fileParsing'

type Props = {
  onText?: (name: string, text: string) => void
  disabled?: boolean
}

export default function FileDropzone({ onText, disabled = false }: Props) {
  const [hover, setHover] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleFiles = useCallback(async (files: FileList) => {
    if (disabled) return
    setError('')
    setLoading(true)
    try {
      const file = files[0]
      const reader = chooseReader(file)
      const text = await reader(file)
      onText?.(file.name, text)
    } catch (e) {
      console.error(e)
      setError('Не удалось прочитать файл')
    } finally {
      setLoading(false)
    }
  }, [disabled, onText])

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setHover(false)
    if (disabled) return
    if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files)
  }

  return (
    <div
      onDragOver={(e)=>{e.preventDefault(); setHover(true)}}
      onDragLeave={()=>setHover(false)}
      onDrop={onDrop}
      className={`card p-6 text-center ${hover ? 'ring-2 ring-accent' : ''} ${disabled ? 'opacity-60' : ''}`}
    >
      <div className="text-lg font-semibold mb-1">Перетащите файл сюда</div>
      <div className="text-sm text-muted mb-4">Поддержка: TXT, MD, DOCX, PDF</div>
      <div className="flex items-center justify-center gap-2">
        <input id="file" type="file"
          onChange={e => e.target.files && handleFiles(e.target.files)}
          disabled={disabled}
          className="hidden" />
        <label htmlFor="file">
          <Button className="btn-primary cursor-pointer" disabled={disabled || loading}>
            {loading ? 'Чтение…' : 'Выбрать файл'}
          </Button>
        </label>
        {error && <span className="text-danger text-sm">{error}</span>}
      </div>
    </div>
  )
}
