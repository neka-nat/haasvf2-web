import { useEffect, useState } from 'react'
import { ChevronDown, CircleHelp, Gauge, Maximize, Minimize, Settings2, Volume2, VolumeX } from 'lucide-react'
import { type Pendant } from '../panel/pendant'

// The standalone build embeds this same icon as a data URL.
const millIcon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href

export function Header({ s }: { s: Pendant }) {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const listener = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', listener)
    return () => document.removeEventListener('fullscreenchange', listener)
  }, [])
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      s.inform('このブラウザでは全画面表示を利用できません')
    }
  }
  return (
    <header className="app-header">
      <div className="identity">
        <img className="mill-icon" src={millIcon} alt="" />
        <h1>
          VF-2 <span>Simulator</span>
        </h1>
        <span className="unofficial">非公式</span>
      </div>
      <div role="status" className={'state state-' + (s.viseOpen && s.ok && !s.active ? 'hold' : s.status)}>
        <i />
        {s.statusText}
      </div>
      <nav className="utilities" aria-label="シミュレーター">
        <label className="speed">
          <Gauge />
          <b>{s.speed}×</b>
          <ChevronDown size={14} />
          <select
            title="シミュレーション速度"
            aria-label="シミュレーション速度"
            value={s.speed}
            onChange={(e) => {
              s.speed = Number(e.target.value)
              e.currentTarget.blur()
              s.changed()
            }}
          >
            {[0.25, 0.5, 1, 2, 5, 10, 20].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <button
          className="audio icon-btn"
          title={s.sound ? '消音' : '音を有効にする'}
          aria-label="サウンド"
          aria-pressed={s.sound}
          onClick={() => s.toggleSetting(3)}
        >
          {s.sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button className="icon-btn" aria-label="設定" title="設定" onClick={() => s.open('settings')}>
          <Settings2 />
        </button>
        <span className="separator" />
        <button className="help" aria-label="操作ガイド" onClick={() => s.open('help')}>
          <CircleHelp />
          <span>操作ガイド</span>
        </button>
        {document.fullscreenEnabled && (
          <button
            className="full-btn icon-btn"
            title="全画面表示"
            aria-label="全画面表示"
            onClick={fullscreen}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </nav>
    </header>
  )
}
