import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v4 as uuid } from 'uuid'
import type { Doc, Rules, Issue } from '../types/models'
import { analyzeText } from '../utils/analyzer'              // fallback (локальная эвристика)
import { analyzeDocument } from '../api/documents'           // серверный AI-анализ

interface AppState {
  docs: Doc[]
  issues: Record<string, Issue[]>
  rules: Rules
  currentDocId: string | null

  addDoc: (name: string, text: string) => string
  upsertServerDoc: (payload: { id: number; name: string; blocks: string[] }) => string
  removeDoc: (id: string) => void
  setCurrentDoc: (id: string | null) => void
  setRules: (upd: Partial<Rules>) => void

  analyze: (docId: string) => Promise<void>

  setIssuesForDoc: (docId: string, issues: Issue[]) => void
  appendIssuesForDoc: (docId: string, more: Issue[]) => void
  clearIssuesForDoc: (docId: string) => void
}

const initialRules: Rules = {
  duplicateThreshold: 0.9,
  checkJurisdiction: true,
  checkTerms: true,
  checkPenalty: true,
  checkTermination: true,
  checkForceMajeure: true,
}

const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      docs: [],
      issues: {},
      rules: initialRules,
      currentDocId: null,

      addDoc(name, text) {
        const id = uuid()
        const rawBlocks = text.split(/\n\s*\n/)
        const blocks = rawBlocks
          .map(t => ({ id: uuid(), text: t.trim() }))
          .filter(b => b.text.length > 0)
        const doc: Doc = { id, name, blocks, createdAt: Date.now() }
        set(state => ({ docs: [doc, ...state.docs], currentDocId: id }))
        return id
      },

      upsertServerDoc(payload) {
        const id = String(payload.id)
        const blocks = payload.blocks.map((text, index) => ({ id: `${payload.id}:${index}`, text }))
        set(state => {
          const idx = state.docs.findIndex(d => d.id === id)
          if (idx === -1) {
            const nextDoc: Doc = { id, name: payload.name, blocks, createdAt: Date.now() }
            return { docs: [nextDoc, ...state.docs] }
          }
          const prev = state.docs[idx]
          const next: Doc = { ...prev, name: payload.name, blocks }
          const docs = [...state.docs]
          docs[idx] = next
          return { docs }
        })
        return id
      },

      removeDoc(id) {
        set(state => ({ docs: state.docs.filter(d => d.id !== id) }))
      },

      setCurrentDoc(id) {
        set({ currentDocId: id })
      },

      setRules(upd) {
        set(state => ({ rules: { ...state.rules, ...upd } }))
      },

      async analyze(docId) {
        const doc = get().docs.find(d => d.id === docId)
        if (!doc || !doc.blocks.length) return

        // получить serverId (если блоки уже имеют вид "serverId:index")
        const firstRef = doc.blocks[0]?.id || `${doc.id}:0`
        const serverId = Number(String(firstRef).split(':')[0]) || Number(doc.id)

        try {
          // 1) пробуем серверный AI
          const res = await analyzeDocument(serverId, get().rules)
          set(state => ({ issues: { ...state.issues, [docId]: res.issues as Issue[] } }))
        } catch {
          // 2) fallback на локальную эвристику (не роняем UI)
          const local = await analyzeText(doc.blocks, get().rules)
          set(state => ({ issues: { ...state.issues, [docId]: local as Issue[] } }))
        }
      },

      setIssuesForDoc(docId, nextIssues) {
        set(s => ({ issues: { ...s.issues, [docId]: nextIssues ?? [] } }))
      },

      appendIssuesForDoc(docId, more) {
        const current = get().issues[docId] ?? []
        const byId = new Map<string, Issue>()
        for (const it of current) byId.set(it.id, it)
        for (const it of (more ?? [])) byId.set(it.id, it)
        set(s => ({ issues: { ...s.issues, [docId]: Array.from(byId.values()) } }))
      },

      clearIssuesForDoc(docId) {
        const next = { ...get().issues }
        delete next[docId]
        set({ issues: next })
      },
    }),
    {
      name: 'legal-sandbox-store-ts',
      // если не хочешь хранить результаты анализа в localStorage — выключи их из persist:
      // partialize: (s) => ({ docs: s.docs, rules: s.rules, currentDocId: s.currentDocId }),
    }
  )
)

export default useAppStore
