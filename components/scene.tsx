import React, { useEffect, useRef, useState } from 'react'
import Head from 'next/head'
import { track } from '@vercel/analytics'

import {
  defaults,
  loadSettings,
  saveSettings,
  Settings,
  themeOf,
} from '../lib/settings'
import { fontFamilies, fontVariables } from './fonts'
import { SettingsButton, SettingsPanel } from './settings-panel'

type World = Awaited<ReturnType<typeof import('../lib/world').createWorld>>

// The page: its text, given as children, and the world floating over it.
// What is given as `below` comes under them, out of the world.
export function Scene({
  children,
  below,
}: {
  children: React.ReactNode
  below?: React.ReactNode
}) {
  const pageRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const worldRef = useRef<World | null>(null)
  const [settings, setSettings] = useState<Settings>(defaults)
  const [open, setOpen] = useState(false)
  // whether an object of the desk was picked up yet
  const [played, setPlayed] = useState(false)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const theme = themeOf(settings)

  useEffect(() => {
    let disposed = false
    const grabbed = new Set<string>()
    setSettings(loadSettings())
    if (new URLSearchParams(window.location.search).has('settings')) {
      setOpen(true)
    }

    import('../lib/world')
      .then(({ createWorld }) =>
        createWorld(
          containerRef.current!,
          pageRef.current!,
          settingsRef.current.desk,
          settingsRef.current.hidden,
          (name) => {
            setPlayed(true)
            // each object is counted once a visit
            if (grabbed.has(name)) return
            grabbed.add(name)
            track('play_with_object', { object: name })
          },
        ),
      )
      .then((world) => {
        if (disposed) return world.dispose()
        worldRef.current = world
        const settings = settingsRef.current
        const theme = themeOf(settings)
        world.setColors(theme.lines, theme.background)
        world.setLooks(settings.objects)
        world.setDesk(settings.desk, settings.hidden)
        world.setLamp(settings.lamp)
        world.setGravity(settings.gravity)
        world.setSpeed(settings.speed)
      })

    // the c key opens the settings panel, unless it is typed somewhere
    const onKeyDown = (event: KeyboardEvent) => {
      const typing = (event.target as Element).closest(
        'input, select, textarea',
      )
      if (event.key === 'Escape') {
        setOpen(false)
      } else if (
        event.key.toLowerCase() === 'c' &&
        !typing &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        setOpen((open) => !open)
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
    const world = worldRef.current
    if (!world) return
    world.setColors(theme.lines, theme.background)
    world.setLooks(settings.objects)
    world.setDesk(settings.desk, settings.hidden)
    world.setLamp(settings.lamp)
    world.setGravity(settings.gravity)
    world.setSpeed(settings.speed)
  }, [settings])

  useEffect(() => {
    if (open) track('settings_opened')
  }, [open])

  function change(next: Settings) {
    setSettings(next)
    saveSettings(next)
  }

  return (
    <div className={fontVariables}>
      <Head>
        <meta name="theme-color" content={theme.background} />
        {/* The page has its background before anything else shows. It wins
            over the one of the rest of the site, which comes after it. */}
        <style>{`html, body { background: ${theme.background} !important; }`}</style>
      </Head>

      <main
        style={{
          color: theme.text,
          fontFamily: fontFamilies[settings.font],
          fontWeight: settings.weight,
          ['--ng-size' as string]: settings.size,
        }}
      >
        {/* the world is laid over the page, and scrolls with it */}
        <div style={{ position: 'relative' }}>
          <div ref={pageRef}>{children}</div>

          <div
            ref={containerRef}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 1,
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          />
        </div>

        {below}
      </main>

      {open && (
        <SettingsPanel
          settings={settings}
          onChange={change}
          onClose={() => setOpen(false)}
        />
      )}

      {/* the way to the settings only shows to those who play with the desk */}
      {played && !open && (
        <SettingsButton
          color={theme.lines}
          font={fontFamilies[settings.font]}
          onClick={() => setOpen(true)}
        />
      )}
    </div>
  )
}
