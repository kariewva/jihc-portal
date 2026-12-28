import { useI18n } from '@/locales'
import { formatDate } from '@/utils'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const axis = { tickLine: false, axisLine: false, tick: { fontSize: 13, fill: '#7B8494' } }
const tip = { borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }

export function ActivityChart({ data }: { data: { date: string; students: number; teachers: number; others?:number }[] }) {
  const { t, locale } = useI18n()
  const day = (d: string) => formatDate(d, locale, { weekday: 'short' })
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -18 }} barGap={4}>
        <CartesianGrid stroke="#EDF1F7" vertical={false} />
        <XAxis dataKey="date" tickFormatter={day} {...axis} />
        <YAxis {...axis} />
        <Tooltip labelFormatter={(l) => formatDate(String(l), locale, { weekday: 'long', day: 'numeric', month: 'long' })} contentStyle={tip} cursor={{ fill: '#EFF6FF' }} />
        <Legend formatter={(v) => <span className="text-ink">{v}</span>} iconType="square" iconSize={8} wrapperStyle={{ fontSize: 14, paddingTop: 8 }} />
        <Bar dataKey="students" name={t.ui.students} fill="#2563EB" radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        <Bar dataKey="teachers" name={t.ui.teachers} fill="#93BBFF" radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        {data.some(d=>d.others!==undefined) && <Bar dataKey="others" name={{ru:'Другие роли',kz:'Басқа рөлдер',en:'Other roles'}[locale]} fill="#B8C3D0" radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function GroupPerformanceChart({ data }: { data: { group: string; average: number; attendance: number }[] }) {
  const { t } = useI18n()
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -18 }} barGap={4}>
        <CartesianGrid stroke="#EDF1F7" vertical={false} />
        <XAxis dataKey="group" {...axis} />
        <YAxis domain={[0, 100]} {...axis} />
        <Tooltip contentStyle={tip} cursor={{ fill: '#EFF6FF' }} />
        <Legend formatter={(v) => <span className="text-ink">{v}</span>} iconType="square" iconSize={8} wrapperStyle={{ fontSize: 14, paddingTop: 8 }} />
        <Bar dataKey="average" name={t.common.average} fill="#2563EB" radius={[2, 2, 0, 0]} maxBarSize={30} isAnimationActive={false} />
        <Bar dataKey="attendance" name={t.admin.attendancePct} fill="#93BBFF" radius={[2, 2, 0, 0]} maxBarSize={30} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

