import { useEffect, useRef, useState } from 'react'
import { Building2, Check, Copy, History } from 'lucide-react'
import { Header } from './components/Header'
import { InvoiceCard, StatusCard } from './components/Summary'
import { ApprovalModal, DevicePreview, HistoryModal, InvoiceModal, PayerModal } from './components/Dialogs'
import { Items, noFilters } from './components/Items'
import type { Order } from './domain/order'
import { defaultStage, parseStage, snapshot, type Stage } from './domain/scenarios'

type Dialog = 'history' | 'buyer' | 'approve' | 'preview' | 'invoice' | null
const readStage = () => parseStage(new URLSearchParams(location.search).get('stage'))

export function App({ order }: { order: Order }) {
  const [stage, setStage] = useState(readStage)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [selection, setSelection] = useState(noFilters)
  const [notice, setNotice] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const view = snapshot(order, stage)
  const close = () => setDialog(null)

  function reset(next: Stage) {
    setStage(next)
    setDialog(null)
    setSelection(noFilters)
    setNotice('')
  }

  useEffect(() => {
    document.title = `Заявка № ${order.number} · Поток`
    const onBack = () => reset(readStage())
    window.addEventListener('popstate', onBack)
    return () => {
      window.removeEventListener('popstate', onBack)
      window.clearTimeout(timer.current)
    }
  }, [order.number])

  function navigate(next: Stage) {
    const url = new URL(location.href)
    if (next === defaultStage) url.searchParams.delete('stage')
    else url.searchParams.set('stage', next)
    if (url.href !== location.href) history.pushState(null, '', url)
    reset(next)
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setNotice('Скопировано')
    } catch {
      setNotice('Выделите и скопируйте данные вручную')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNotice(''), 2400)
  }

  function showPending() {
    setSelection({ filter: 'pending', query: '' })
    const target = document.getElementById('items-title')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <a className="skip" href="#items-title">
        К позициям
      </a>
      <Header
        stage={stage}
        onStage={navigate}
        buyer={order.payer.name}
        onBuyer={() => setDialog('buyer')}
        onPreview={() => setDialog('preview')}
      />
      <main className="container">
        <div className="title-row">
          <h1>Заявка № {order.number}</h1>
          <button
            className="icon-btn copy"
            onClick={() => copy(order.number)}
            aria-label="Скопировать номер заявки"
            title="Скопировать номер заявки"
          >
            {notice === 'Скопировано' && !dialog ? <Check size={19} /> : <Copy size={18} />}
          </button>
          <button
            className="history-trigger"
            onClick={() => setDialog('history')}
            aria-label="История заявки"
            aria-haspopup="dialog"
          >
            <History size={18} />{' '}
            <span>
              История<span className="wide-only"> заявки</span>
            </span>
          </button>
        </div>
        <div className="summary" aria-live="polite">
          <StatusCard view={view} onPending={showPending} onReview={() => setDialog('approve')} />
          <InvoiceCard view={view} onDetails={() => setDialog('invoice')} />
        </div>
        <Items view={view} selection={selection} onChange={setSelection} />
        <section className="panel payer-strip" aria-labelledby="payer-title">
          <Building2 size={22} />
          <div>
            <h2 id="payer-title">Покупатель и плательщик</h2>
            <p>{order.payer.name}</p>
          </div>
          <div>
            <span>ИНН</span>
            <p>{order.payer.inn}</p>
          </div>
          <div>
            <span>КПП</span>
            <p>{order.payer.kpp}</p>
          </div>
          <button className="secondary" onClick={() => setDialog('buyer')} aria-haspopup="dialog">
            Все реквизиты
          </button>
        </section>
      </main>
      <footer className="container page-footer">
        Демонстрационный кабинет. Все данные вымышлены.
      </footer>

      {dialog === 'buyer' && (
        <PayerModal
          payer={order.payer}
          onClose={() => {
            close()
            setNotice('')
          }}
          onCopy={copy}
          notice={notice}
        />
      )}
      {dialog === 'history' && <HistoryModal stage={stage} onClose={close} />}
      {dialog === 'invoice' && view.bill && <InvoiceModal view={view} onClose={close} />}
      {dialog === 'preview' && <DevicePreview onClose={close} />}
      {dialog === 'approve' && (
        <ApprovalModal view={view} onClose={close} onApprove={() => navigate('approved')} />
      )}
      <div className="toast" role="status">
        {!dialog && notice}
      </div>
    </>
  )
}
