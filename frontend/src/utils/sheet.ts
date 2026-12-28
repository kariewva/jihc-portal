/** Reads the first sheet of an .xlsx or a .csv file and writes .csv that Excel opens; no library is needed for plain tables */

const decode = (b: Uint8Array) => new TextDecoder().decode(b)

async function unzip(buf: ArrayBuffer): Promise<Map<string, () => Promise<string>>> {
  const view = new DataView(buf)
  let end = buf.byteLength - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('not a zip')
  const files = new Map<string, () => Promise<string>>()
  let at = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLen = view.getUint16(at + 28, true)
    const local = view.getUint32(at + 42, true)
    const name = decode(new Uint8Array(buf, at + 46, nameLen))
    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
      const raw = new Uint8Array(buf, start, size)
      if (method === 0) return decode(raw)
      const out = new Response(new Response(raw).body!.pipeThrough(new DecompressionStream('deflate-raw')))
      return out.text()
    })
    at += 46 + nameLen + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return files
}

const columnOf = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

async function readXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(buf)
  const xml = async (name: string) => new DOMParser().parseFromString((await files.get(name)?.()) ?? '<x/>', 'application/xml')
  const texts = (e: Element) => [...e.getElementsByTagName('t')].map((t) => t.textContent ?? '').join('')
  const shared = [...(await xml('xl/sharedStrings.xml')).getElementsByTagName('si')].map(texts)
  const first = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0]
  if (!first) throw new Error('no sheet')
  return [...(await xml(first)).getElementsByTagName('row')].map((row) => {
    const cells: string[] = []
    for (const c of row.getElementsByTagName('c')) {
      const v = c.getElementsByTagName('v')[0]?.textContent ?? ''
      const type = c.getAttribute('t')
      cells[columnOf(c.getAttribute('r') ?? 'A1')] = type === 's' ? (shared[Number(v)] ?? '') : type === 'inlineStr' ? texts(c) : v
    }
    return Array.from(cells, (x) => (x ?? '').trim())
  })
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '')
  const head = src.split('\n', 1)[0]
  const sep = [';', '\t', ','].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a))
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (src[i + 1] === '"') { cell += '"'; i++ } else quoted = false
    } else if (c === '"') quoted = true
    else if (c === sep || c === '\n') {
      rows.at(-1)!.push(cell.trim())
      cell = ''
      if (c === '\n') rows.push([])
    } else cell += c
  }
  rows.at(-1)!.push(cell.trim())
  return rows.filter((r) => r.some(Boolean))
}

/** Rows of cells; the caller decides which columns mean what */
export async function readSheet(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) return (await readXlsx(await file.arrayBuffer())).filter((r) => r.some(Boolean))
  const buf = await file.arrayBuffer()
  try {
    return parseCsv(new TextDecoder('utf-8', { fatal: true }).decode(buf))
  } catch {
    return parseCsv(new TextDecoder('windows-1251').decode(buf)) // how Russian Excel saves .csv
  }
}

/** 31.12.2026, 2026-12-31 or the day number Excel stores */
export function sheetDate(v: string | undefined): string | undefined {
  if (!v) return undefined
  const ru = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (ru) return `${ru[3]}-${ru[2].padStart(2, '0')}-${ru[1].padStart(2, '0')}`
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10)
  const n = Number(v)
  return n > 20000 && n < 80000 ? new Date(Math.floor(n - 25569) * 86400000).toISOString().slice(0, 10) : v
}
/** «180 000 ₸», «180000,00» → 180000; anything unclear is NaN */
export const sheetMoney = (v: string | undefined) => {
  const s = (v ?? '').replace(/[\s\u00a0₸]/g, '').replace(',', '.')
  return s === '' ? NaN : Math.round(Number(s))
}

/** a cell that starts like a formula is quoted, so opening the file never runs it */
const cellText = (v: string | number) => {
  const s = String(v)
  const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
export const toCsv = (rows: (string | number)[][]) => '\uFEFF' + rows.map((r) => r.map(cellText).join(';')).join('\r\n')

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}


/** A small, uncompressed OOXML workbook. Text cells are explicit inline strings, never formulas. */
export function toXlsx(rows: (string | number)[][]): ArrayBuffer {
  const xml = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  const col = (i: number): string => i < 26 ? String.fromCharCode(65+i) : col(Math.floor(i/26)-1)+col(i%26)
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const pkg='http://schemas.openxmlformats.org/package/2006/relationships'
  const files: Record<string,string> = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Payments" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${ns}"><sheetData>${rows.map((row,i)=>`<row r="${i+1}">${row.map((v,j)=>`<c r="${col(j)}${i+1}"${typeof v==='number'&&Number.isFinite(v)?`><v>${v}</v>`:` t="inlineStr"><is><t xml:space="preserve">${xml(String(v))}</t></is>`}</c>`).join('')}</row>`).join('')}</sheetData></worksheet>`,
  }
  const encoder=new TextEncoder(), chunks: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = []
  const crc32=(bytes:Uint8Array)=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
  let offset=0, centralSize=0
  for(const [path,value] of Object.entries(files)){
    const name=encoder.encode(path), data=encoder.encode(value), crc=crc32(data)
    const local=new Uint8Array(30+name.length), l=new DataView(local.buffer)
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,name.length,true);local.set(name,30)
    const entry=new Uint8Array(46+name.length), e=new DataView(entry.buffer)
    e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,crc,true);e.setUint32(20,data.length,true);e.setUint32(24,data.length,true);e.setUint16(28,name.length,true);e.setUint32(42,offset,true);entry.set(name,46)
    chunks.push(local,data);central.push(entry);offset+=local.length+data.length;centralSize+=entry.length
  }
  const end=new Uint8Array(22), view=new DataView(end.buffer)
  view.setUint32(0,0x06054b50,true);view.setUint16(8,central.length,true);view.setUint16(10,central.length,true);view.setUint32(12,centralSize,true);view.setUint32(16,offset,true)
  const result=new Uint8Array(offset+centralSize+end.length)
  let at=0;for(const bytes of [...chunks,...central,end]){result.set(bytes,at);at+=bytes.length}
  return result.buffer
}
export function downloadXlsx(name: string, rows: (string | number)[][]) {
  const url=URL.createObjectURL(new Blob([toXlsx(rows)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
