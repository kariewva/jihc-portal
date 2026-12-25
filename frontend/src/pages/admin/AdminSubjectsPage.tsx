import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { adminService } from '@/services/admin.service'
import { Table } from '@/features/work/ui'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { fmt } from '@/utils'

/** Disciplines of the college: who teaches them, in which groups, how many hours a week */
export default function AdminSubjectsPage() {
  const { t } = useI18n()
  const toast = useToast()
  const [q, setQ] = useState('')
  const subjects = useAsync(() => adminService.getSubjects(), [])
  const groups = useAsync(() => adminService.getGroups(), [])

  const groupName = (id: string) => groups.data?.find((g) => g.id === id)?.name ?? ''
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    const groupName = (id: string) => groups.data?.find((g) => g.id === id)?.name ?? ''
    return (subjects.data ?? []).filter(
      (x) => !s || x.name.toLowerCase().includes(s) || x.teacher?.toLowerCase().includes(s) || x.groupIds.some((id) => groupName(id).toLowerCase().includes(s)),
    )
  }, [q, subjects.data, groups.data])

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[15px] text-muted">{subjects.data ? fmt(t.admin.subjectsCount, { n: subjects.data.length }) : '\u00a0'}</p>
        <div className="flex gap-2">
          <div className="flex-1 lg:w-80">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.admin.subjectSearch} icon={<Search />} />
          </div>
          <Button icon={<Plus className="size-4" />} onClick={() => toast({ kind: 'info', title: t.admin.addSubject, text: t.admin.inviteText })}>
            <span className="hidden sm:inline">{t.admin.addSubject}</span>
          </Button>
        </div>
      </div>

      {subjects.loading ? (
        <SkeletonRows />
      ) : rows.length === 0 ? (
        <EmptyState title={t.ui.nothingFound} />
      ) : (
        <Table stack head={[t.ui.subject, t.ui.teacher, t.ui.groups, t.admin.hoursCol]}>
          {rows.map((s) => (
            <tr key={s.id}>
              <td className="font-medium">{s.name}</td>
              <td>{s.teacher ?? '—'}</td>
              <td>{s.groupIds.map(groupName).join(', ')}</td>
              <td className="tabular">{fmt(t.ui.hoursWeek, { n: s.hoursPerWeek })}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  )
}
