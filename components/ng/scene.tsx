import React, { useEffect, useRef } from 'react'

import { grey } from '../../lib/ng/colors'

// The page: its text, given as children, and the world floating over it.
export function Scene({ children }: { children: React.ReactNode }) {
  const pageRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let disposed = false
    let dispose = () => {}

    import('../../lib/ng/world')
      .then(({ createWorld }) =>
        createWorld(containerRef.current!, pageRef.current!),
      )
      .then((world) => {
        if (disposed) world.dispose()
        else dispose = world.dispose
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
    <>
      <main ref={pageRef} style={{ color: grey }}>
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
    </>
  )
}
