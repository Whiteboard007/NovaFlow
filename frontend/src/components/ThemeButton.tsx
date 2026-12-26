import { useState } from 'react'

export default function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const title = dark ? '切换到日间外观' : '切换到夜间外观'
  function toggle() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    setDark(!dark)
    try {
      localStorage.setItem('novaflow-theme', next)
    } catch {
      // 禁用本地存储时，当前页面仍可切换外观。
    }
  }
  return (
    <button className="theme-button" type="button" title={title} aria-label={title} onClick={toggle}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark ? (
          <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
        ) : (
          <path d="M20.8 14.2A9 9 0 0 1 9.8 3.1 9 9 0 1 0 20.8 14.2ZM17 3v5m-2.5-2.5h5" />
        )}
      </svg>
    </button>
  )
}