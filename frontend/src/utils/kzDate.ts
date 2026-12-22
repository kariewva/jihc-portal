/**
 * Kazakh dates. Chromium has no Kazakh date data and prints "M12 20" and "-5 d", so the words are here.
 */
const MONTHS = [
  ['қаңтар', 'қаң.'],
  ['ақпан', 'ақп.'],
  ['наурыз', 'нау.'],
  ['сәуір', 'сәу.'],
  ['мамыр', 'мам.'],
  ['маусым', 'мау.'],
  ['шілде', 'шіл.'],
  ['тамыз', 'там.'],
  ['қыркүйек', 'қыр.'],
  ['қазан', 'қаз.'],
  ['қараша', 'қар.'],
  ['желтоқсан', 'жел.'],
]
const WEEKDAYS: Record<string, [string, string]> = {
  Sun: ['жексенбі', 'жс'],
  Mon: ['дүйсенбі', 'дс'],
  Tue: ['сейсенбі', 'сс'],
  Wed: ['сәрсенбі', 'ср'],
  Thu: ['бейсенбі', 'бс'],
  Fri: ['жұма', 'жм'],
  Sat: ['сенбі', 'сб'],
}

/** The Russian order of the parts (жексенбі, 20 желтоқсан 2026 ж.) with Kazakh words */
export function formatKzDate(d: Date, opts: Intl.DateTimeFormatOptions) {
  const { timeZone } = opts
  const month = Number(new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone }).format(d)) - 1
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(d)
  return new Intl.DateTimeFormat('ru-RU', opts)
    .formatToParts(d)
    .map((p) => {
      if (p.type === 'month' && !/\d/.test(p.value)) return MONTHS[month][opts.month === 'short' ? 1 : 0]
      if (p.type === 'weekday') return WEEKDAYS[weekday][opts.weekday === 'short' ? 1 : 0]
      return p.type === 'literal' ? p.value.replace('г.', 'ж.').replace(' в ', ', ') : p.value
    })
    .join('')
}

const UNITS = {
  second: ['секунд', 'секундтан'],
  minute: ['минут', 'минуттан'],
  hour: ['сағат', 'сағаттан'],
  day: ['күн', 'күннен'],
}

export function formatKzRelative(value: number, unit: keyof typeof UNITS) {
  if (value === 0) return unit === 'day' ? 'бүгін' : 'қазір'
  if (unit === 'day' && value === -1) return 'кеше'
  if (unit === 'day' && value === 1) return 'ертең'
  const [ago, later] = UNITS[unit]
  return value < 0 ? `${-value} ${ago} бұрын` : `${value} ${later} кейін`
}
