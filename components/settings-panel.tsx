import React, { useEffect, useRef, useState } from 'react'

import {
  addTheme,
  changeTheme,
  defaults,
  deskSizes,
  gravities,
  sizes,
  speeds,
  weights,
  FontName,
  fonts,
  ObjectName,
  objects,
  removeTheme,
  setEveryObject,
  Settings,
  Style,
  styles as looks,
  Theme,
  themeOf,
  themes,
} from '../lib/settings'
import styles from './settings-panel.module.css'

interface Props {
  settings: Settings
  onChange(settings: Settings): void
  onClose(): void
}

interface Position {
  x: number
  y: number
}

const KEY = 'ng-settings-position'
const MARGIN = 16

// The panel to try fonts, themes and how the desk looks, opened with the c
// key or with the button in the corner of the page. It floats over the page and
// can be moved around by its header. On a small screen, it is a drawer.
export function SettingsPanel({ settings, onChange, onClose }: Props) {
  const theme = themeOf(settings)
  const custom = settings.custom[settings.theme]
  const panelRef = useRef<HTMLDivElement | null>(null)
  const grabRef = useRef<Position | null>(null)
  const [position, setPosition] = useState<Position | null>(null)
  const set = (change: Partial<Settings>) =>
    onChange({ ...settings, ...change })

  // keeps the panel on the screen
  function place(wanted: Position) {
    const panel = panelRef.current
    const position = {
      x: Math.max(0, Math.min(wanted.x, window.innerWidth - panel.offsetWidth)),
      y: Math.max(
        0,
        Math.min(wanted.y, window.innerHeight - panel.offsetHeight),
      ),
    }
    setPosition(position)
    return position
  }

  // it starts where it was left, or in the top right corner
  useEffect(() => {
    let wanted = {
      x: window.innerWidth - panelRef.current.offsetWidth - MARGIN,
      y: MARGIN,
    }
    try {
      wanted = JSON.parse(localStorage.getItem(KEY)) || wanted
    } catch (err) {}
    place(wanted)

    const onResize = () =>
      setPosition((position) => position && place(position))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  function onPointerDown(event: React.PointerEvent) {
    if ((event.target as Element).closest('button')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    grabRef.current = {
      x: event.clientX - position.x,
      y: event.clientY - position.y,
    }
  }

  function onPointerMove(event: React.PointerEvent) {
    if (!grabRef.current) return
    place({
      x: event.clientX - grabRef.current.x,
      y: event.clientY - grabRef.current.y,
    })
  }

  function onPointerUp() {
    if (!grabRef.current) return
    grabRef.current = null
    try {
      localStorage.setItem(KEY, JSON.stringify(position))
    } catch (err) {}
  }

  return (
    <>
      <div className={styles.spacer} />
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Settings"
        data-control
        className={styles.panel}
        style={
          {
            left: position ? position.x : 0,
            top: position ? position.y : 0,
            visibility: position ? 'visible' : 'hidden',
            '--background': theme.background,
            '--text': theme.lines,
            '--strong': theme.text,
            '--line': `${theme.text}40`,
          } as React.CSSProperties
        }
      >
        <div
          className={styles.header}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          Settings
          <span>
            <button
              className={styles.button}
              onClick={() => onChange(defaults)}
            >
              reset
            </button>
            <button
              className={styles.button}
              aria-label="Close"
              onClick={onClose}
            >
              ✕
            </button>
          </span>
        </div>

        <label className={styles.field}>
          <span className={styles.label}>Font</span>
          <span className={styles.select}>
            <select
              value={settings.font}
              onChange={(event) =>
                set({ font: event.target.value as FontName })
              }
            >
              {(Object.keys(fonts) as FontName[]).map((name) => (
                <option key={name} value={name}>
                  {fonts[name]}
                </option>
              ))}
            </select>
          </span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>
            Boldness
            <span className={styles.value}>{settings.weight}</span>
          </span>
          <input
            className={styles.range}
            type="range"
            min={weights.min}
            max={weights.max}
            step={50}
            value={settings.weight}
            onChange={(event) => set({ weight: Number(event.target.value) })}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>
            Text size
            <span className={styles.value}>{settings.size.toFixed(2)}</span>
          </span>
          <input
            className={styles.range}
            type="range"
            min={sizes.min}
            max={sizes.max}
            step={0.05}
            value={settings.size}
            onChange={(event) => set({ size: Number(event.target.value) })}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Theme</span>
          <span className={styles.select}>
            <select
              value={settings.theme}
              onChange={(event) =>
                onChange(
                  event.target.value === 'new'
                    ? addTheme(settings)
                    : { ...settings, theme: event.target.value },
                )
              }
            >
              {Object.keys(themes).map((name) => (
                <option key={name} value={name}>
                  {themes[name].label}
                </option>
              ))}
              {Object.keys(settings.custom).map((name) => (
                <option key={name} value={name}>
                  {settings.custom[name].label}
                </option>
              ))}
              <option value="new">+ New theme</option>
            </select>
          </span>
        </label>

        {/* a theme made here can be changed, the other ones cannot */}
        {custom && (
          <div className={styles.rows}>
            {(['background', 'text', 'lines'] as const).map((part) => (
              <label key={part} className={styles.row}>
                {part}
                <span className={styles.color}>
                  <span className={styles.value}>{custom[part]}</span>
                  <input
                    type="color"
                    value={custom[part]}
                    onChange={(event) =>
                      onChange(
                        changeTheme(settings, {
                          [part]: event.target.value,
                        } as Partial<Theme>),
                      )
                    }
                  />
                </span>
              </label>
            ))}
            <button
              className={styles.button}
              onClick={() => onChange(removeTheme(settings))}
            >
              delete theme
            </button>
          </div>
        )}

        <label className={styles.field}>
          <span className={styles.label}>
            Desk size
            <span className={styles.value}>{settings.desk.toFixed(2)}</span>
          </span>
          <input
            className={styles.range}
            type="range"
            min={deskSizes.min}
            max={deskSizes.max}
            step={0.05}
            value={settings.desk}
            onChange={(event) => set({ desk: Number(event.target.value) })}
          />
        </label>

        <div className={styles.field}>
          <span className={styles.label}>Objects</span>
          <div className={styles.rows}>
            <label className={styles.row}>
              All
              <Look
                value=""
                onChange={(style) => onChange(setEveryObject(settings, style))}
              />
            </label>
            {/* unchecked, an object is taken off the desk */}
            {(Object.keys(objects) as ObjectName[]).map((name) => (
              <div key={name} className={styles.row}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={!settings.hidden.includes(name)}
                    onChange={(event) =>
                      set({
                        hidden: event.target.checked
                          ? settings.hidden.filter((other) => other !== name)
                          : settings.hidden.concat(name),
                      })
                    }
                  />
                  {objects[name]}
                </label>
                <Look
                  value={settings.objects[name]}
                  onChange={(style) =>
                    set({ objects: { ...settings.objects, [name]: style } })
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Experiments</span>
          <div className={styles.rows}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={settings.lamp}
                onChange={(event) => set({ lamp: event.target.checked })}
              />
              Lamp light
            </label>
          </div>
        </div>

        <label className={styles.field}>
          <span className={styles.label}>
            Gravity
            <span className={styles.value}>{settings.gravity.toFixed(2)}</span>
          </span>
          <input
            className={styles.range}
            type="range"
            min={gravities.min}
            max={gravities.max}
            step={0.05}
            value={settings.gravity}
            onChange={(event) => set({ gravity: Number(event.target.value) })}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>
            Speed
            <span className={styles.value}>{settings.speed.toFixed(2)}</span>
          </span>
          <input
            className={styles.range}
            type="range"
            min={speeds.min}
            max={speeds.max}
            step={0.05}
            value={settings.speed}
            onChange={(event) => set({ speed: Number(event.target.value) })}
          />
        </label>
      </div>
    </>
  )
}

// the discreet button that opens the settings, with its shortcut
export function SettingsButton(props: {
  color: string
  font: string
  onClick(): void
}) {
  return (
    <button
      className={styles.opener}
      data-control
      style={{ color: props.color, fontFamily: props.font }}
      onClick={props.onClick}
    >
      Customize
      <kbd className={styles.shortcut}>C</kbd>
    </button>
  )
}

// the choice of how an object is shown
function Look(props: { value: Style | ''; onChange(style: Style): void }) {
  return (
    <span className={`${styles.select} ${styles.small}`}>
      <select
        value={props.value}
        onChange={(event) => props.onChange(event.target.value as Style)}
      >
        {props.value === '' && <option value="">-</option>}
        {(Object.keys(looks) as Style[]).map((style) => (
          <option key={style} value={style}>
            {looks[style]}
          </option>
        ))}
      </select>
    </span>
  )
}
