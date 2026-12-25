import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { demoScale, formats, scaleText, type Format } from '@/pages/teacher/gradeScale'

export function GradeScalePicker({ format, setFormat }: { format: Format; setFormat: (format: Format) => void }) {
  const { locale } = useI18n()
  const scale = scaleText[locale]
  return <div className="text-[15px]">
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-muted">{scale.title}</span>
      <div role="group" aria-label={scale.title} className="flex flex-wrap gap-x-5">
        {Object.entries(formats).map(([key, name]) => (
          <button key={key} aria-pressed={format === key} onClick={() => setFormat(key as Format)}
            className={cn('border-b-2 py-1', format === key ? 'border-ink font-semibold' : 'border-transparent text-muted hover:text-ink')}>
            {name}
          </button>
        ))}
      </div>
    </div>
    <details className="mt-2 text-[14px]">
      <summary className="w-fit cursor-pointer text-primary">{scale.info}</summary>
      <table className="mt-3 w-full max-w-md text-center tabular">
        <thead><tr>{Object.values(formats).map(label => <th key={label} className="py-2">{label}</th>)}</tr></thead>
        <tbody>{demoScale.map(band => (
          <tr key={band.min} className="border-t border-line-soft">
            <td className="py-1">≥ {band.min}</td><td>{band.letter}</td><td>{band.points.toFixed(2)}</td><td>{band.five}</td>
          </tr>
        ))}</tbody>
      </table>
    </details>
    {format !== 'raw' && <p className="mt-2 text-muted">{scale.note}</p>}
  </div>
}
