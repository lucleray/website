import React, { useEffect, useRef, useState } from 'react'

import { grey } from '../../lib/ng/colors'

const hintStyle: React.CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 12,
  zIndex: 2,
  margin: 0,
  padding: '4px 8px',
  borderRadius: 4,
  background: 'rgba(0, 0, 0, 0.7)',
  fontSize: 13,
  fontWeight: 300,
  color: grey,
  userSelect: 'none',
}

// The page: its text, given as children, and the world floating over it.
export function Scene({ children }: { children: React.ReactNode }) {
  const pageRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const resetRef = useRef(() => {})
  const [touched, setTouched] = useState(false)
  const [finger, setFinger] = useState(false)

  useEffect(() => {
    let disposed = false
    let dispose = () => {}

    import('../../lib/ng/world')
      .then(({ createWorld }) =>
        createWorld(containerRef.current!, pageRef.current!, {
          onChange: setTouched,
        }),
      )
      .then((world) => {
        if (disposed) return world.dispose()
        resetRef.current = world.reset
        dispose = world.dispose
      })

    setFinger(window.matchMedia('(pointer: coarse)').matches)
    const background = document.body.style.background
    document.body.style.background = '#000'

    return () => {
      disposed = true
      dispose()
      document.body.style.background = background
    }
  }, [])

  return (
    <>
      <main
        ref={pageRef}
        style={{
          padding: 'clamp(24px, 4vw, 48px)',
          paddingBottom: '25vh',
          color: grey,
        }}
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
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
      />

      {touched ? (
        <a
          role="button"
          tabIndex={0}
          style={{
            ...hintStyle,
            cursor: 'pointer',
            textDecoration: 'underline',
          }}
          onClick={() => resetRef.current()}
          onKeyUp={(event) => {
            if (['Enter', ' '].includes(event.key)) resetRef.current()
          }}
        >
          reset
        </a>
      ) : (
        <p style={{ ...hintStyle, pointerEvents: 'none' }}>
          {finger ? 'swipe sideways to draw' : 'draw something'}
        </p>
      )}
    </>
  )
}
