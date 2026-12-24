import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './oberflaeche/thema.css'
import './oberflaeche/stil.css'
import { App } from './oberflaeche/App'
import { meldeOfflineAn } from './oberflaeche/AppUpdate'

meldeOfflineAn()

createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)
