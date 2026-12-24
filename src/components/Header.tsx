import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, SlidersHorizontal, Smartphone } from 'lucide-react'
import { defaultStage, stages, steps, type Stage } from '../domain/scenarios'

interface HeaderProps {
  buyer: string
  stage: Stage
  onStage: (stage: Stage) => void
  onBuyer: () => void
  onPreview: () => void
}

export function Header({ buyer, stage, onStage, onBuyer, onPreview }: HeaderProps) {
  const [expanded, setExpanded] = useState(false)
  const switcher = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!expanded) return
    const outside = (e: PointerEvent) => {
      if (!switcher.current?.contains(e.target as Node)) setExpanded(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [expanded])

  function close() {
    setExpanded(false)
    trigger.current?.focus()
  }

  return (
    <header className="top-bar">
      <div className="container top-inner">
        <div className="brand">
          <img src={import.meta.env.BASE_URL + 'potok.svg'} alt="" width="39" height="34" />
          Поток
        </div>
        <span className="brand-caption">Кабинет покупателя</span>
        <div className="toolbar">
          <div
            ref={switcher}
            className="switcher"
            onKeyDown={(e) => {
              if (e.key === 'Escape') close()
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false)
            }}
          >
            <button
              ref={trigger}
              className="demo-btn"
              aria-label="Демо-режим"
              aria-expanded={expanded}
              aria-controls="scenario-list"
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal size={17} />
              <span>
                Демо<span className="wide-only">-режим</span>
              </span>
              <ChevronDown size={16} className="chevron" />
            </button>
            <div className="scenarios" id="scenario-list" hidden={!expanded}>
              <p>Показать этап заявки</p>
              {stages.map((key) => (
                <button
                  key={key}
                  aria-pressed={key === stage}
                  onClick={() => {
                    onStage(key)
                    close()
                  }}
                >
                  <span>
                    {steps[key].label}
                    {key === defaultStage && <small>Исходные данные</small>}
                  </span>
                  {key === stage && <Check size={18} />}
                </button>
              ))}
              <div className="preview-link">
                <button
                  onClick={() => {
                    close()
                    onPreview()
                  }}
                  aria-haspopup="dialog"
                >
                  Вид на телефоне <Smartphone size={17} />
                </button>
              </div>
            </div>
          </div>
          <span className="divider" />
          <button
            className="buyer"
            onClick={onBuyer}
            aria-label={'Реквизиты покупателя, ' + buyer}
            aria-haspopup="dialog"
          >
            <span className="avatar">УП</span>
            <span className="buyer-label">Реквизиты</span>
            <span className="wide-only">{buyer}</span>
            <ChevronDown size={17} className="wide-only" />
          </button>
        </div>
      </div>
    </header>
  )
}
