import { z } from 'zod'
import source from '../data/order.json'

const text = z.string().trim().min(1)
const kopecks = z.int().nonnegative()
const baseLine = z.object({
  id: z.int().positive(),
  clientName: text,
  quantity: z.int().positive(),
  unit: text,
})

// Null is meaningful. A pending request cannot accidentally become a free offer.
const lineSchema = z.discriminatedUnion('status', [
  baseLine.extend({
    status: z.literal('matched'),
    supplierName: text,
    supplierSku: text,
    unitPriceKopecks: kopecks,
    lineTotalKopecks: kopecks,
    shippingEta: text.nullable(),
  }),
  baseLine.extend({
    status: z.literal('pending'),
    supplierName: z.null(),
    supplierSku: z.null(),
    unitPriceKopecks: z.null(),
    lineTotalKopecks: z.null(),
    shippingEta: z.null(),
  }),
])

export type Line = z.infer<typeof lineSchema>
export type Filter = 'all' | Line['status']

export function groupByShipping(items: readonly Line[]) {
  const groups = new Map<string | null, { count: number; totalKopecks: number }>()
  for (const line of items) {
    if (line.status !== 'matched') continue
    const group = groups.get(line.shippingEta) ?? { count: 0, totalKopecks: 0 }
    group.count++
    group.totalKopecks += line.lineTotalKopecks
    groups.set(line.shippingEta, group)
  }
  return Array.from(groups, ([shippingEta, group]) => ({ shippingEta, ...group }))
}

export function summarize(items: readonly Line[]) {
  let totalKopecks = 0
  let matched = 0
  for (const line of items) {
    if (line.status === 'matched') {
      totalKopecks += line.lineTotalKopecks
      matched++
    }
  }
  return { totalKopecks, matched, pending: items.length - matched, all: items.length }
}

export const orderSchema = z
  .object({
    number: text,
    paymentStatus: z.enum(['unpaid', 'paid']),
    processedCount: z.int().nonnegative(),
    totalCount: z.int().positive(),
    currency: z.literal('RUB'),
    totalKopecks: kopecks,
    payer: z.object({
      name: text,
      inn: text,
      kpp: text,
      address: text,
      email: z.email(),
      isFictional: z.literal(true),
      note: text,
    }),
    invoice: z.object({
      number: text,
      filename: z.string().regex(/^[\w-]+\.pdf$/),
      url: text,
      isTraining: z.literal(true),
      note: text,
    }),
    items: z.array(lineSchema).nonempty(),
  })
  .superRefine((data, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
    const summary = summarize(data.items)
    if (new Set(data.items.map((item) => item.id)).size !== summary.all)
      fail('Повтор номера позиции')
    if (data.totalCount !== summary.all || data.processedCount !== summary.matched)
      fail('Ошибка количества позиций')
    for (const line of data.items) {
      if (
        line.status === 'matched' &&
        line.unitPriceKopecks * line.quantity !== line.lineTotalKopecks
      ) {
        fail(`Не сходится сумма позиции № ${line.id}`)
      }
    }
    if (data.totalKopecks !== summary.totalKopecks) fail('Итог не совпадает с суммой позиций')
    if (data.invoice.url !== '/materials/' + data.invoice.filename) fail('Неверный путь к счёту')
  })

export type Order = z.infer<typeof orderSchema>
export const parsedOrder = orderSchema.safeParse(source)

export function filterLines(items: readonly Line[], filter: Filter, query: string) {
  const normalize = (value: string) => value.toLocaleLowerCase('ru').replace(/ё/g, 'е')
  const words = normalize(query).trim().split(/\s+/)
  return items.filter((line) => {
    if (filter !== 'all' && filter !== line.status) return false
    const haystack = normalize([line.clientName, line.supplierName, line.supplierSku].join(' '))
    return words.every((word) => haystack.includes(word))
  })
}

const money = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

export function rubles(kopecks: number) {
  return money.format(kopecks / 100)
}

export function positions(n: number) {
  const form = new Intl.PluralRules('ru').select(n)
  return n + ' ' + (form === 'one' ? 'позиция' : form === 'few' ? 'позиции' : 'позиций')
}
