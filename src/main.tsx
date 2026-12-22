import { createRoot } from 'react-dom/client'
import '@fontsource-variable/alexandria'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/latin-400.css'
import '@fontsource/ibm-plex-sans-arabic/latin-600.css'
import '@fontsource/amiri-quran/arabic-400.css'
import './style.css'
import { App } from './App.tsx'
import { load } from './lib/store.ts'
import { startSync } from './lib/sync.ts'

createRoot(document.getElementById('root')!).render(<App />)
void load().then(startSync)
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js'))
