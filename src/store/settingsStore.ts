import { create } from 'zustand'
import { defaultSettings, getSettings, saveSettings } from '@/lib/db'
import type { Settings } from '@/lib/types'

interface State {
  settings: Settings
  loaded: boolean
  load: () => Promise<void>
  update: (patch: Partial<Settings>) => Promise<void>
}

export const useSettings = create<State>((set, get) => ({
  settings: defaultSettings,
  loaded: false,
  load: async () => set({ settings: await getSettings(), loaded: true }),
  update: async (patch) => {
    const next = { ...get().settings, ...patch }
    set({ settings: next })
    await saveSettings(next)
  },
}))

export function applyTheme(tema: Settings['tema']) {
  const dark = tema === 'escuro' || (tema === 'sistema' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', !!dark)
}
