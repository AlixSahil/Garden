import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/cormorant-garamond/300.css'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/600.css'
import './styles/global.css'
import gsap from 'gsap'
import App from './App'

// keep the film locked to real time (and to its soundtrack) even if a frame hitches
gsap.ticker.lagSmoothing(0)

ReactDOM.createRoot(document.getElementById('root')).render(<App />)
