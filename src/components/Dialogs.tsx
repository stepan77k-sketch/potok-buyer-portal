import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Building2, Check, Clock3, Copy, History, ListChecks, Smartphone, Truck, X } from 'lucide-react'
import { groupByShipping, positions, rubles, type Order } from '../domain/order'
import { stages, steps, type Snapshot, type Stage } from '../domain/scenarios'

interface ModalProps {
  title: string
  children: ReactNode
  icon: ReactNode
  onClose: () => void
}

function Modal({ title, icon, children, onClose }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  // Close while the dialog is still mounted so the browser restores the opener's focus.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-heading"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog-content">
        <div className="dialog-heading">
          {icon}
          <h2 id="modal-heading">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function PayerModal({
  payer,
  onClose,
  onCopy,
  notice,
}: {
  payer: Order['payer']
  notice: string
  onClose: () => void
  onCopy: (text: string) => void
}) {
  const details = [
    ['Плательщик', payer.name],
    ['ИНН', payer.inn],
    ['КПП', payer.kpp],
    ['Адрес', payer.address],
    ['Электронная почта', payer.email],
  ]
  return (
    <Modal title="Реквизиты покупателя" icon={<Building2 />} onClose={onClose}>
      <dl>
        {details.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p role="status" className="dialog-note">
        {notice || payer.note}
      </p>
      <button
        className="secondary block"
        onClick={() => onCopy(details.map((pair) => pair.join(' — ')).join('\n'))}
      >
        <Copy size={17} /> Скопировать реквизиты
      </button>
    </Modal>
  )
}

export function HistoryModal({ stage, onClose }: { stage: Stage; onClose: () => void }) {
  return (
    <Modal title="История заявки" icon={<History />} onClose={onClose}>
      <ol className="history-list">
        {stages.map((key, index) => {
          const done = index < stages.indexOf(stage) || stage === 'approved'
          const current = key === stage && !done
          return (
            <li key={key} className={done ? 'done' : current ? 'current' : 'future'}>
              <span className="step-marker">{done && <Check size={14} strokeWidth={3} />}</span>
              <div>
                <h3>
                  {steps[key].label}
                  <small>{done ? 'Завершено' : current ? 'Сейчас' : 'Далее'}</small>
                </h3>
                <p>{steps[key].history}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Modal>
  )
}

export function InvoiceModal({ view, onClose }: { view: Snapshot; onClose: () => void }) {
  const pending = view.items.filter((line) => line.status === 'pending')
  return (
    <Modal title="Что входит в счёт" icon={<Truck />} onClose={onClose}>
      <h3 id="shipping-title">Отгрузка после оплаты</h3>
      <dl className="breakdown" aria-labelledby="shipping-title">
        {groupByShipping(view.items).map(({ shippingEta, count, totalKopecks }) => (
          <div key={shippingEta}>
            <dt>
              <span>
                {shippingEta?.replace(/ после оплаты$/, '').replace(/(\d)-(\d)/, '$1–$2') ?? 'Срок уточняется'}
              </span>
              <small>{positions(count)}</small>
            </dt>
            <dd>{rubles(totalKopecks)}</dd>
          </div>
        ))}
        <div className="bill-total">
          <dt>
            <span>Всего в счёте</span>
            <small>{positions(view.summary.matched)}</small>
          </dt>
          <dd>{rubles(view.summary.totalKopecks)}</dd>
        </div>
      </dl>
      {pending.length > 0 && (
        <section className="excluded">
          <h3><Clock3 size={17} /> Не входит в счёт</h3>
          {pending.map((line) => (
            <p key={line.id}>{line.clientName} · {line.quantity} {line.unit}</p>
          ))}
          <small>{pending.length === 1 ? 'Уточняем цену и срок отгрузки.' : 'Уточняем цены и сроки отгрузки.'}</small>
        </section>
      )}
    </Modal>
  )
}

export function ApprovalModal({
  view,
  onClose,
  onApprove,
}: {
  view: Snapshot
  onClose: () => void
  onApprove: () => void
}) {
  return (
    <Modal title="Согласовать предложение?" icon={<ListChecks />} onClose={onClose}>
      <p>
        В предложение входят <strong>{positions(view.summary.matched)}</strong> на сумму{' '}
        <strong>{rubles(view.summary.totalKopecks)}</strong>.
      </p>
      {view.items
        .filter((item) => item.status === 'pending')
        .map((item) => (
          <p key={item.id}>
            «{item.clientName}» ({item.quantity} {item.unit}) в сумму не входит. Подбор продолжится
            отдельно.
          </p>
        ))}
      <p className="dialog-note">
        Это демонстрация. Подтверждение не отправляет заказ и не списывает деньги.
      </p>
      <div className="dialog-actions">
        <button className="secondary" onClick={onClose}>
          Отмена
        </button>
        <button className="primary" onClick={onApprove}>
          Подтвердить
        </button>
      </div>
    </Modal>
  )
}

export function DevicePreview({ onClose }: { onClose: () => void }) {
  const [width, setWidth] = useState(390)
  // Keep the frame at the current stage. It never writes to the parent state.
  return (
    <Modal title="Вид на телефоне" icon={<Smartphone />} onClose={onClose}>
      <div className="sizes" role="group" aria-label="Ширина экрана">
        {[320, 390, 430, 768].map((size) => (
          <button key={size} aria-pressed={width === size} onClick={() => setWidth(size)}>
            {size} px
          </button>
        ))}
      </div>
      <iframe
        title="Мобильная версия заявки"
        width={width}
        src={location.pathname + location.search}
      />
    </Modal>
  )
}
