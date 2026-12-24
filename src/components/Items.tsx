import { Clock3, Search, SearchX, Truck, X } from 'lucide-react'
import { filterLines, positions, rubles, type Filter, type Line } from '../domain/order'
import type { Snapshot } from '../domain/scenarios'

const filterLabels = {
  all: 'Все',
  matched: 'Подобраны',
  pending: 'В подборе',
} as const

// Keep dimensions such as "3000 мм" on one line, without changing search data.
const withUnits = (s: string) => s.replace(/(\d) (мм|м)(?=[,. ]|$)/g, '$1 $2')

function Shipping({ eta }: { eta: string | null }) {
  if (!eta) return <span className="unknown">Уточняется</span>
  const [days, trigger] = eta
    .replace(/(\d)-(\d)/, '$1–$2')
    .replace(/рабочих/, 'раб.')
    .split(' после ')
  return (
    <div className="shipping">
      <span>{days}</span>
      {trigger && <small>после {trigger}</small>}
    </div>
  )
}

function Thumbnail({ sku }: { sku: string }) {
  // Nine decorative illustrations, one small sprite. Ignore unknown SKUs.
  if (!/^DEMO-00[1-9]$/.test(sku)) return null
  const i = Number(sku.slice(-1)) - 1
  const position = (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%'
  return (
    <span aria-hidden="true" className="thumb">
      <span style={{ backgroundPosition: position }} />
    </span>
  )
}

function Product({ line }: { line: Line }) {
  if (line.status === 'pending') {
    return (
      <div className="waiting">
        <span>
          <Clock3 size={16} /> Ожидает подбора
        </span>
        <small>Цена и срок пока неизвестны</small>
      </div>
    )
  }
  return (
    <div className="product">
      <Thumbnail sku={line.supplierSku} />
      <div>
        <span>{withUnits(line.supplierName)}</span>
        <small>Арт. {line.supplierSku}</small>
      </div>
    </div>
  )
}

function ItemRow({ line }: { line: Line }) {
  const hasOffer = line.status === 'matched'
  return (
    <tr className={line.status}>
      <td className="number">
        <span className="mobile-label">№ </span>
        {line.id}
      </td>
      <th scope="row" className="request">
        <span className="mobile-label">Ваша позиция</span>
        {withUnits(line.clientName)}
      </th>
      <td className="offer">
        <span className="mobile-label">Предложение поставщика</span>
        <Product line={line} />
      </td>
      <td className="quantity numeric">
        <span className="mobile-label">Кол-во</span>
        {line.quantity} {line.unit}
      </td>
      <td className="price numeric">
        <span className="mobile-label">Цена за ед.</span>
        {hasOffer ? rubles(line.unitPriceKopecks) : <span className="unknown">—</span>}
      </td>
      <td className="shipping-cell">
        <span className="mobile-label">
          <Truck size={16} /> Отгрузка
        </span>
        {hasOffer ? (
          <Shipping eta={line.shippingEta} />
        ) : (
          <span className="unknown">Уточняется</span>
        )}
      </td>
      <td className="subtotal numeric">
        <span className="mobile-label">Сумма</span>
        {hasOffer ? rubles(line.lineTotalKopecks) : <span className="unknown">—</span>}
      </td>
    </tr>
  )
}

export interface Selection {
  filter: Filter
  query: string
}
export const noFilters: Selection = { filter: 'all', query: '' }

interface ItemsProps {
  view: Snapshot
  selection: Selection
  onChange: (selection: Selection) => void
}

export function Items({ view, selection, onChange }: ItemsProps) {
  const { query, filter } = selection
  const { summary, items } = view
  const visible = filterLines(items, filter, query)
  return (
    <section className="panel items" aria-labelledby="items-title">
      <div className="items-tools">
        <h2 tabIndex={-1} id="items-title">
          Позиции заявки
        </h2>
        <div className="filters" role="group" aria-label="Отбор по статусу">
          {(['all', 'matched', 'pending'] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => onChange({ filter: key, query })}
            >
              {filterLabels[key]} <span>{summary[key]}</span>
            </button>
          ))}
        </div>
        <div className="search">
          <Search size={18} />
          <input
            type="search"
            value={query}
            placeholder="Поиск по позициям"
            aria-label="Поиск по названию или артикулу"
            onChange={(event) => onChange({ filter, query: event.target.value })}
          />
          {query && (
            <button
              className="icon-btn"
              type="button"
              aria-label="Очистить поиск"
              onClick={() => onChange({ filter, query: '' })}
            >
              <X size={17} />
            </button>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        Показано {visible.length} из {items.length}
      </p>
      {visible.length > 0 ? (
        <table aria-labelledby="items-title">
          <thead>
            <tr>
              <th scope="col" className="number">
                №
              </th>
              <th scope="col" className="request">
                Ваша позиция
              </th>
              <th scope="col" className="offer">
                Предложение поставщика
              </th>
              <th scope="col" className="quantity numeric">
                Кол-во
              </th>
              <th scope="col" className="price numeric">
                Цена за ед.
              </th>
              <th scope="col" className="shipping-cell">
                <span>
                  <Truck size={16} /> Отгрузка
                </span>
              </th>
              <th scope="col" className="subtotal numeric">
                Сумма
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((line) => (
              <ItemRow key={line.id} line={line} />
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          <SearchX size={30} />
          <h3>{query.trim() ? 'Ничего не найдено' : 'Таких позиций пока нет'}</h3>
          <button className="text-link" onClick={() => onChange(noFilters)}>
            Показать все позиции
          </button>
        </div>
      )}
      <div className="items-footer">
        <p>
          Показано {visible.length} из {positions(summary.all)}
        </p>
        {summary.matched > 0 ? (
          <p>
            Всего в счёте за {positions(summary.matched)}{' '}
            <strong>{rubles(summary.totalKopecks)}</strong>
          </p>
        ) : (
          <p>Сумма появится после подбора</p>
        )}
      </div>
    </section>
  )
}
