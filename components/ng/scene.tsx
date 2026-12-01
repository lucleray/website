import React, { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'

const hintStyle: React.CSSProperties = {
  position: 'absolute',
  // lines up with the text: 24px on small screens, 48px on the others
  left: 'clamp(24px, calc((100vw - 700px) * 1000), 48px)',
  bottom: 16,
  margin: 0,
  fontSize: 13,
  color: 'rgb(110, 110, 110)',
  userSelect: 'none',
}

export function Scene() {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const resetRef = useRef(() => {})
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    let disposed = false
    let dispose = () => {}

    import('../../lib/ng/world')
      .then(({ createWorld }) =>
        createWorld(containerRef.current!, {
          onChange: setTouched,
          open(href) {
            if (href.startsWith('/')) {
              router.push(href)
              return
            }
            const opened = window.open(href, '_blank')
            if (opened) opened.opener = null
            else window.location.href = href
          },
        }),
      )
      .then((world) => {
        if (disposed) return world.dispose()
        resetRef.current = world.reset
        dispose = world.dispose
      })

    const background = document.body.style.background
    document.body.style.background = '#000'

    return () => {
      disposed = true
      dispose()
      document.body.style.background = background
    }
  }, [])

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        background: '#000',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
    >
      {touched ? (
        <a
          role="button"
          tabIndex={0}
          style={{
            ...hintStyle,
            cursor: 'pointer',
            textDecoration: 'underline',
            zIndex: 1,
          }}
          onClick={() => resetRef.current()}
          onKeyUp={(event) => {
            if (['Enter', ' '].includes(event.key)) resetRef.current()
          }}
        >
          reset
        </a>
      ) : (
        <p style={{ ...hintStyle, pointerEvents: 'none', zIndex: 1 }}>
          draw something
        </p>
      )}
    </div>
  )
}
