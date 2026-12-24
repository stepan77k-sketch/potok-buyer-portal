import { summarize, type Line, type Order } from './order'

export const stages = ['received', 'matching', 'review', 'approved'] as const
export type Stage = (typeof stages)[number]
export const defaultStage: Stage = 'matching'

export function parseStage(value: string | null): Stage {
  return stages.find((stage) => stage === value) ?? defaultStage
}

export const steps = {
  received: {
    label: 'Принята',
    title: 'Заявка принята',
    history: 'Получили список товаров и реквизиты покупателя.',
  },
  matching: {
    label: 'Подбор товаров',
    title: 'Подбираем товары',
    history: 'Проверяем цены, наличие и сроки отгрузки у поставщиков.',
  },
  review: {
    label: 'Согласование',
    title: 'Проверьте предложение',
    history: 'Вы можете согласовать найденные товары или дождаться остальных.',
  },
  approved: {
    label: 'Согласована',
    title: 'Предложение согласовано',
    history: 'Фиксируем состав предложения. Остальные позиции подбираем отдельно.',
  },
} satisfies Record<Stage, { label: string; title: string; history: string }>

function requestOnly({ id, clientName, quantity, unit }: Line): Line {
  return {
    id,
    clientName,
    quantity,
    unit,
    status: 'pending',
    supplierName: null,
    supplierSku: null,
    shippingEta: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
  }
}

// The PDF describes the nine matched lines. Never attach it to a different set.
export function snapshot(order: Order, stage: Stage) {
  const items = stage === 'received' ? order.items.map(requestOnly) : order.items
  const bill = stage === 'received' ? null : { ...order.invoice, payment: order.paymentStatus }
  return { stage, items, bill, summary: summarize(items) }
}

export type Snapshot = ReturnType<typeof snapshot>
