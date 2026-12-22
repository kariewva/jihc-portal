export const demoScale = [
  { min: 95, letter: 'A', points: 4, five: 5 },
  { min: 90, letter: 'A-', points: 3.67, five: 5 },
  { min: 85, letter: 'B+', points: 3.33, five: 4 },
  { min: 80, letter: 'B', points: 3, five: 4 },
  { min: 75, letter: 'B-', points: 2.67, five: 4 },
  { min: 70, letter: 'C+', points: 2.33, five: 4 },
  { min: 65, letter: 'C', points: 2, five: 3 },
  { min: 60, letter: 'C-', points: 1.67, five: 3 },
  { min: 55, letter: 'D+', points: 1.33, five: 3 },
  { min: 50, letter: 'D', points: 1, five: 3 },
  { min: 0, letter: 'F', points: 0, five: 2 },
] as const

export const formats = { raw: '0–100', letter: 'A–F', points: 'GPA', five: '1–5' }
export type Format = keyof typeof formats

export function displayGrade(score: number | null, format: Format) {
  if (score === null || !Number.isFinite(score) || score < 0 || score > 100) return '—'
  if (format === 'raw') return String(score)
  const band = demoScale.find(row => score >= row.min)!
  return format === 'points' ? band.points.toFixed(2) : String(band[format])
}

export const scaleText = {
  ru: { title: 'Шкала итога', info: 'Демо · Пороги оценок', note: 'Пример до согласования с колледжем. GPA здесь показывает баллы за один предмет. Среднее группы и фильтр используют шкалу 0–100.' },
  kz: { title: 'Бағалау шкаласы', info: 'Демо · Баға шектері', note: 'Колледж әлі бекітпеген үлгі. Мұнда GPA бір пәннің ұпайын көрсетеді. Топтың орташа балы мен сүзгі 0–100 шкаласын қолданады.' },
  en: { title: 'Result scale', info: 'Demo · Grade thresholds', note: 'Illustrative thresholds pending college approval. GPA shows points for one subject. Group average and filtering use 0–100.' },
}
