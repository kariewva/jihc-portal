import { useAsync } from '@/hooks/useAsync'
import { adminService } from '@/services/admin.service'
import { Loaded, Section, Table } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { fmt } from '@/utils'

export default function AdminGroupsPage() {
  const { t } = useI18n()
  const groups = useAsync(() => adminService.getGroups(), [])
  return (
    <Loaded state={groups}>
      {(list) => (
        <Section title={fmt(t.admin.groupsCount, { n: list.length })}>
          <Table stack head={[t.common.group, t.admin.specialty, t.admin.courseCol, t.admin.studentsCol]}>
            {list.map((g) => (
              <tr key={g.id}>
                <td className="font-semibold">{g.name}</td>
                <td>{g.specialty}</td>
                <td className="tabular max-sm:hidden!">{g.course}</td>
                <td className="tabular">
                  {g.studentsCount}
                  <span className="sm:hidden"> {t.dashboard.students}</span>
                </td>
              </tr>
            ))}
          </Table>
        </Section>
      )}
    </Loaded>
  )
}
