import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import source from '../src/data/order.json'
import { filterLines, groupByShipping, orderSchema, positions, rubles, summarize } from '../src/domain/order'
import { parseStage, snapshot } from '../src/domain/scenarios'

const order = orderSchema.parse(source)

describe('Исходные данные и расчёты', () => {
  it('сохраняет номер, ведущие нули и все 10 строк', () => {
    expect(order.number).toBe('853933')
    expect(order.payer.inn).toBe('0000000000')
    expect(order.payer.kpp).toBe('000000000')
    expect(order.items.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
  it('считает сумму из строк, а не из поля с итогом', () => {
    expect(summarize(order.items)).toEqual({
      all: 10,
      matched: 9,
      pending: 1,
      totalKopecks: 13178600,
    })
    expect(order.items.map((item) => item.lineTotalKopecks)).toEqual([
      1630400,
      2896000,
      492000,
      455000,
      588000,
      371000,
      152000,
      4870000,
      1724200,
      null,
    ])
  })
  it('не превращает отсутствие цены в ноль', () => {
    const row = order.items.at(-1)!
    expect(row).toMatchObject({
      status: 'pending',
      clientName: 'Тройник DN160/110 45°',
      quantity: 4,
      unit: 'шт.',
      supplierName: null,
      shippingEta: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
    })
    expect(() =>
      orderSchema.parse({
        ...order,
        items: [...order.items.slice(0, 9), { ...row, unitPriceKopecks: 0 }],
      }),
    ).toThrow()
  })
  it('учитывает оба срока отгрузки и условие оплаты', () => {
    const times = order.items.map((item) => item.shippingEta)
    expect(times.filter((v) => v === '2-3 рабочих дня после оплаты')).toHaveLength(7)
    expect(times.filter((v) => v === '5-7 рабочих дней после оплаты')).toHaveLength(2)
  })
  it('отбрасывает неверный итог, количество, дубль id и расхождение цены с суммой', () => {
    expect(orderSchema.safeParse({ ...order, totalKopecks: 123 }).success).toBe(false)
    expect(orderSchema.safeParse({ ...order, processedCount: 10 }).success).toBe(false)
    const broken = structuredClone(order)
    broken.items[0]!.id = 2
    expect(orderSchema.safeParse(broken).success).toBe(false)
    broken.items[0]!.id = 1
    broken.items[0]!.quantity++
    expect(orderSchema.safeParse(broken).success).toBe(false)
  })
  it('форматирует рубли и склоняет слово «позиция»', () => {
    expect(rubles(13178600).replace(/\s/g, ' ')).toBe('131 786 ₽')
    expect(rubles(9999)).toContain('99,99')
    expect([1, 2, 11].map(positions)).toEqual(['1 позиция', '2 позиции', '11 позиций'])
  })
  it('использует оригинальный PDF из задания', () => {
    const file = readFileSync('public' + order.invoice.url)
    expect(file.subarray(0, 5).toString()).toBe('%PDF-')
    expect(createHash('sha256').update(file).digest('hex')).toBe(
      '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd',
    )
  })
})

describe('Состав счёта по срокам отгрузки', () => {
  it('объединяет оценённые позиции, пропуская ожидающую строку', () => {
    expect(groupByShipping(order.items)).toEqual([
      { shippingEta: '2-3 рабочих дня после оплаты', count: 7, totalKopecks: 6584400 },
      { shippingEta: '5-7 рабочих дней после оплаты', count: 2, totalKopecks: 6594200 },
    ])
    expect(groupByShipping(snapshot(order, 'received').items)).toEqual([])
  })

  it('сохраняет сумму оценённых строк без срока и отличает их от ожидающей позиции', () => {
    const items = order.items.map((line) =>
      line.id === 1 || line.id === 9 ? { ...line, shippingEta: null } : line,
    )
    const groups = groupByShipping(items)
    expect(groups.find((group) => group.shippingEta === null)).toEqual({
      shippingEta: null, count: 2, totalKopecks: 3354600,
    })
    expect(groups.reduce((sum, group) => sum + group.totalKopecks, 0)).toBe(13178600)
  })
})

describe('Сценарии и представление', () => {
  it('по умолчанию показывает исходное состояние, неизвестный этап безопасен', () => {
    expect(parseStage(null)).toBe('matching')
    expect(parseStage('bad')).toBe('matching')
    expect(snapshot(order, parseStage('matching')).items).toEqual(order.items)
  })
  it('до подбора нет цен, предложений и документа, источник не мутирует', () => {
    const received = snapshot(order, 'received')
    expect(
      received.items.every(
        (l) => l.status === 'pending' && l.unitPriceKopecks === null && l.supplierSku === null,
      ),
    ).toBe(true)
    expect(received.bill).toBeNull()
    expect(snapshot(order, 'matching').summary.matched).toBe(9)
  })
  it('согласование не меняет оплату и состав PDF', () => {
    for (const stage of ['matching', 'review', 'approved'] as const) {
      expect(snapshot(order, stage).bill?.payment).toBe('unpaid')
      expect(snapshot(order, stage).summary.totalKopecks).toBe(13178600)
    }
  })
  it('сочетает фильтр с поиском по заявке, предложению и артикулу', () => {
    const ids = (s: string) => filterLines(order.items, 'all', s).map((i) => i.id)
    expect(ids(' НПВХ ')).toEqual([1, 2])
    expect(ids('sinIkon')).toEqual([1])
    expect(ids('DEMO-009')).toEqual([9])
    expect(ids('45° тройник')).toEqual([5, 10])
    expect(filterLines(order.items, 'pending', 'тройник')[0]?.id).toBe(10)
    expect(filterLines(order.items, 'matched', 'DN160/110')).toEqual([])
  })
})
