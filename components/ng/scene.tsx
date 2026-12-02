import React, { useEffect, useRef, useState } from 'react'
import Head from 'next/head'

import {
  defaults,
  loadSettings,
  saveSettings,
  Settings,
  themes,
} from '../../lib/ng/settings'
import { fontFamilies, fontVariables } from './fonts'
import { SettingsBar } from './settings-bar'

type World = Awaited<
  ReturnType<typeof import('../../lib/ng/world').createWorld>
>

// The page: its text, given as children, and the world floating over it.
export function Scene({ children }: { children: React.ReactNode }) {
  const pageRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const worldRef = useRef<World | null>(null)
  const [settings, setSettings] = useState<Settings>(defaults)
  const [open, setOpen] = useState(false)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const theme = themes[settings.theme]

  useEffect(() => {
    let disposed = false
    setSettings(loadSettings())
    if (new URLSearchParams(window.location.search).has('settings'))
      setOpen(true)

    import('../../lib/ng/world')
      .then(({ createWorld }) =>
        createWorld(
          containerRef.current!,
          pageRef.current!,
          settingsRef.current.desk,
        ),
      )
      .then((world) => {
        if (disposed) return world.dispose()
        worldRef.current = world
        const { theme, desk } = settingsRef.current
        world.setColors(themes[theme].ink, themes[theme].background)
        world.setDeskSize(desk)
      })

    // cmd+, (ctrl+, elsewhere than on a Mac) opens the settings bar
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault()
        setOpen((open) => !open)
      } else if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)

    const background = document.body.style.background
    return () => {
      disposed = true
      window.removeEventListener('keydown', onKeyDown)
      if (worldRef.current) worldRef.current.dispose()
      worldRef.current = null
      document.body.style.background = background
    }
  }, [])

  useEffect(() => {
    document.body.style.background = theme.background
    if (worldRef.current)
      worldRef.current.setColors(theme.ink, theme.background)
  }, [settings.theme])

  useEffect(() => {
    if (worldRef.current) worldRef.current.setDeskSize(settings.desk)
  }, [settings.desk])

  function change(next: Settings) {
    setSettings(next)
    saveSettings(next)
  }

  return (
    <div className={fontVariables}>
      <Head>
        <meta name="theme-color" content={theme.background} />
      </Head>

      <main
        ref={pageRef}
        style={
          {
            color: theme.text,
            fontFamily: fontFamilies[settings.font],
            '--ng-ink': theme.ink,
          } as React.CSSProperties
        }
      >
        {children}
      </main>

      <div
        ref={containerRef}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      />

      {open && (
        <SettingsBar
          settings={settings}
          onChange={change}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}
