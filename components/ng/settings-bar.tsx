import React from 'react'

import {
  defaults,
  deskSizes,
  FontName,
  fonts,
  Settings,
  ThemeName,
  themes,
} from '../../lib/ng/settings'
import { fontFamilies } from './fonts'

interface Props {
  settings: Settings
  onChange(settings: Settings): void
  onClose(): void
}

// The bar to try fonts, themes and the size of the desk, opened with cmd+,
export function SettingsBar({ settings, onChange, onClose }: Props) {
  const theme = themes[settings.theme]
  const set = (change: Partial<Settings>) =>
    onChange({ ...settings, ...change })

  const option = (selected: boolean): React.CSSProperties => ({
    padding: '4px 8px',
    border: `1px solid ${selected ? theme.text : 'transparent'}`,
    borderRadius: 6,
    background: 'none',
    color: selected ? theme.text : 'inherit',
    font: 'inherit',
    cursor: 'pointer',
  })

  return (
    <div
      role="dialog"
      aria-label="Settings"
      data-control
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 16,
        zIndex: 2,
        transform: 'translateX(-50%)',
        width: 'max-content',
        maxWidth: 'calc(100vw - 32px)',
        boxSizing: 'border-box',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '8px 20px',
        padding: '10px 14px',
        border: `1px solid ${theme.text}55`,
        borderRadius: 10,
        background: theme.background,
        color: `${theme.text}cc`,
        fontFamily: fontFamilies.inter,
        fontSize: 13,
        lineHeight: 1.2,
      }}
    >
      <Group label="Font">
        {(Object.keys(fonts) as FontName[]).map((name) => (
          <button
            key={name}
            style={{
              ...option(settings.font === name),
              fontFamily: fontFamilies[name],
              fontSize: 15,
            }}
            onClick={() => set({ font: name })}
          >
            {fonts[name]}
          </button>
        ))}
      </Group>

      <Group label="Theme">
        {(Object.keys(themes) as ThemeName[]).map((name) => (
          <button
            key={name}
            style={option(settings.theme === name)}
            onClick={() => set({ theme: name })}
          >
            <span
              style={{
                display: 'inline-block',
                width: 10,
                height: 10,
                marginRight: 6,
                verticalAlign: -1,
                borderRadius: '50%',
                border: `1px solid ${themes[name].text}`,
                background: `linear-gradient(135deg, ${themes[name].background} 50%, ${themes[name].ink} 50%)`,
              }}
            />
            {themes[name].label}
          </button>
        ))}
      </Group>

      <Group label="Desk">
        <input
          type="range"
          aria-label="Desk size"
          min={deskSizes.min}
          max={deskSizes.max}
          step={0.05}
          value={settings.desk}
          onChange={(event) => set({ desk: Number(event.target.value) })}
          style={{ width: 120, accentColor: theme.ink }}
        />
        <span style={{ width: 34, fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(settings.desk * 100)}%
        </span>
      </Group>

      <Group>
        <button style={option(false)} onClick={() => onChange(defaults)}>
          Reset
        </button>
        <button style={option(false)} aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </Group>
    </div>
  )
}

function Group({
  label,
  children,
}: {
  label?: string
  children: React.ReactNode
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 4,
      }}
    >
      {label && <span style={{ marginRight: 4, opacity: 0.7 }}>{label}</span>}
      {children}
    </div>
  )
}
