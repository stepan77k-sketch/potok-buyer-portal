import { ArrowDown, Check, ChevronRight, Download, FileClock, Truck } from 'lucide-react'
import box from '../assets/selection.webp'
import { positions, rubles } from '../domain/order'
import { steps, stages, type Snapshot, type Stage } from '../domain/scenarios'

const compact: Record<Stage, string> = {
  received: 'Принята',
  matching: 'Подбор',
  review: 'Ваш ответ',
  approved: 'Согласована',
}

function Progress({ stage }: { stage: Stage }) {
  const index = stages.indexOf(stage)
  return (
    <ol className="progress" aria-label="Этапы заявки">
      {stages.map((key, i) => {
        const completed = i < index || stage === 'approved'
        const status = completed ? 'done' : i === index ? 'current' : 'future'
        return (
          <li key={key} className={status} aria-current={key === stage ? 'step' : undefined}>
            <span className="step-marker">{completed && <Check size={14} strokeWidth={3} />}</span>
            <span className="step-label">
              <span className="sr-only">
                {completed ? 'Завершено' : i === index ? 'Сейчас' : 'Далее'}.{' '}
              </span>
              <span className="full-stage">{steps[key].label}</span>
              <span className="compact-stage">{compact[key]}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

interface StatusProps {
  view: Snapshot
  onPending: () => void
  onReview: () => void
}

export function StatusCard({ view, onPending, onReview }: StatusProps) {
  const {
    stage,
    summary: { matched, all, pending },
  } = view
  const waiting = pending === 1 ? view.items.find((line) => line.status === 'pending') : null
  return (
    <section className="panel status-card" aria-labelledby="status-title">
      <img className="box-art" src={box} alt="" width="660" height="440" />
      <div className="status-body">
        <h2 id="status-title">{steps[stage].title}</h2>
        {stage === 'received' && (
          <p>
            Получили все {positions(all)}. Дальше проверим наличие и цены. Пока от вас ничего не
            требуется.
          </p>
        )}
        {stage === 'matching' && (
          <>
            <p>
              Подобрано{' '}
              <strong>
                {matched} из {positions(all)}
              </strong>
              .<br />
              {pending > 0 &&
                (waiting ? 'Уточняем цену и срок отгрузки.' : 'Уточняем цены и сроки отгрузки.')}
            </p>
            {pending > 0 && (
              <button className="text-link" onClick={onPending}>
                {waiting ? waiting.clientName : 'Что ещё в подборе?'} <ArrowDown size={16} />
              </button>
            )}
            <p className="status-hint">Пока ничего делать не нужно.</p>
          </>
        )}
        {stage === 'review' && (
          <>
            <p>Согласуйте предложение сейчас или дождитесь остальных товаров.</p>
            <button className="primary approve" onClick={onReview} aria-haspopup="dialog">
              Согласовать {positions(matched)}
            </button>
          </>
        )}
        {stage === 'approved' && (
          <p>
            Вы согласовали {positions(matched)}.{' '}
            {pending > 0 &&
              (waiting ? 'Оставшуюся позицию подберём отдельно. ' : 'Остальные позиции подберём отдельно. ')}
            Оплата в демо не требуется.
          </p>
        )}
      </div>
      <Progress stage={stage} />
    </section>
  )
}

export function InvoiceCard({ view, onDetails }: { view: Snapshot; onDetails: () => void }) {
  const { stage, bill, summary } = view
  if (!bill) {
    return (
      <section className="panel invoice-card no-invoice" aria-label="Счёт">
        <FileClock size={32} />
        <h2>Счёт ещё не выставлен</h2>
        <p>Когда поставщики подтвердят цены, здесь появятся сумма и PDF. Пока платить не нужно.</p>
      </section>
    )
  }
  return (
    <section className="panel invoice-card" aria-label="Счёт">
      <div className="invoice-head">
        <h2>Счёт № {bill.number}</h2>
        <span className={'bill-state ' + bill.payment}>
          {bill.payment === 'unpaid' ? 'Не оплачен' : 'Оплачен'}
        </span>
      </div>
      <div className="amount">{rubles(summary.totalKopecks)}</div>
      <p className="invoice-note">
        В счёте {positions(summary.matched)}.{' '}
        {summary.pending > 0 &&
          (stage === 'approved'
            ? 'Дополнительные товары в этот счёт не войдут.'
            : 'Итог заявки может измениться после подбора.')}
      </p>
      <button className="text-link invoice-details" onClick={onDetails} aria-haspopup="dialog">
        <Truck size={18} /> Состав счёта и сроки <ChevronRight size={17} />
      </button>
      <a
        className="primary download"
        href={import.meta.env.BASE_URL + bill.url.slice(1)}
        download={bill.filename}
        aria-describedby="training"
      >
        <Download size={19} strokeWidth={2.2} />
        Скачать счёт
        <span>PDF</span>
      </a>
      <small id="training">Учебный счёт, не для оплаты</small>
    </section>
  )
}
