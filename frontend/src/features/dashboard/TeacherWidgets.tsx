import { Link } from 'react-router-dom'
import type { Group, Subject } from '@/types'
import { SkeletonRows } from '@/components/ui/Feedback'
import { Section, Table, useL, useOp } from '@/features/work/ui'
import { MoreLink } from '@/features/dashboard/LessonWidgets'
import { useI18n } from '@/locales'
import { cn, fmt } from '@/utils'

/** What waits for the curator in their group */
export function CuratorCard() {
  const L = useL()
  const appeals = useOp('appeals')
  const excuses = useOp('excuses', {})
  const group = useOp('curatorGroup')
  const rows = [
    [L('Обращения без ответа', 'Жауапсыз өтініштер', 'Unanswered requests'), appeals.data?.filter((a) => a.status === 'new').length],
    [L('Причины пропусков', 'Сабақ босату себептері', 'Reasons for absences'), excuses.data?.filter((e) => e.status === 'pending').length],
    [L('Нужно внимание', 'Назар аудару керек', 'Need attention'), group.data?.filter((s) => s.attention).length],
  ] as const
  const name = group.data?.[0]?.groupName
  return (
    <Section
      title={name ? L(`Моя группа ${name}`, `Менің тобым ${name}`, `My group ${name}`) : L('Группа под кураторством', 'Кураторлық тобым', 'The group I curate')}
      action={<MoreLink to="/app/curator">{L('Открыть группу', 'Топты ашу', 'Open the group')}</MoreLink>}
    >
      <ul className="divide-y divide-line-soft text-[15px]">
        {rows.map(([label, n]) => (
          <li key={label} className="flex items-baseline justify-between gap-3 py-3">
            {label} <b className={cn('tabular font-semibold', n ? 'text-warning' : 'text-muted')}>{n ?? '…'}</b>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export function MyGroups({ groups, loading }: { groups?: Group[]; loading: boolean }) {
  const { t } = useI18n()
  return (
    <Section title={t.dashboard.myGroups}>
      {loading ? (
        <SkeletonRows rows={3} className="pt-3" />
      ) : (
        <Table stack head={[t.common.group, t.admin.specialty, t.admin.studentsCol, '']}>
          {groups?.map((g) => (
            <tr key={g.id}>
              <td className="font-semibold">{g.name}</td>
              <td>{g.specialty}</td>
              <td className="tabular">
                {g.studentsCount}
                <span className="sm:hidden"> {t.dashboard.students}</span>
              </td>
              <td className="text-right max-sm:text-left">
                <Link to={`/app/teacher/journal?group=${g.id}`} aria-label={`${t.nav.journal} ${g.name}`} className="font-medium text-primary hover:text-deep">
                  {t.nav.journal}
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Section>
  )
}

export function MySubjects({ subjects, groups, loading }: { subjects?: Subject[]; groups?: Group[]; loading: boolean }) {
  const { t } = useI18n()
  return (
    <Section title={t.dashboard.mySubjects}>
      {loading ? (
        <SkeletonRows rows={3} className="pt-3" />
      ) : (
        <ul className="divide-y divide-line-soft">
          {subjects?.map((s) => (
            <li key={s.id} className="py-3 text-[15px]">
              <p className="font-medium">{s.name}</p>
              <p className="text-[14px] text-muted">
                {s.groupIds
                  .map((id) => groups?.find((g) => g.id === id)?.name)
                  .filter(Boolean)
                  .join(', ')}
                , {fmt(t.ui.hoursWeek, { n: s.hoursPerWeek })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
