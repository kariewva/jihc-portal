import { describe, expect, it } from 'vitest'
import { parseCsv, sheetDate, sheetMoney, toXlsx, readSheet } from '@/utils/sheet'

describe('files from the accounting program', () => {
  it('reads a CSV with quotes, semicolons and Windows line ends', () => {
    expect(parseCsv('\uFEFFДоговор;Долг\r\n"Д-1; доп.";"12 500,00"\r\n')).toEqual([['Договор', 'Долг'], ['Д-1; доп.', '12 500,00']])
  })
  it('writes a real XLSX workbook with text and numeric cells', async () => {
    const data = [['Студент', 'Долг'], ['=safe & <text>', 12500]]
    const bytes = toXlsx(data)
    const file = { name: 'report.xlsx', arrayBuffer: async () => bytes } as File
    expect(await readSheet(file)).toEqual([data[0], [data[1][0], '12500']])
  })
  it('reads sums as people write them', () => {
    expect(sheetMoney('12 500,00')).toBe(12500)
    expect(sheetMoney('180\u00a0000 ₸')).toBe(180000)
  })
  it('reads dates of both kinds', () => {
    expect(sheetDate('25.12.2026')).toBe('2026-12-25')
    expect(sheetDate('2026-12-25')).toBe('2026-12-25')
  })
})

