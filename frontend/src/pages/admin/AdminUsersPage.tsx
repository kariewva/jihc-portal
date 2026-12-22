import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, UserPlus } from 'lucide-react'
import type { Role } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { adminService } from '@/services/admin.service'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { Avatar } from '@/components/shared/Avatar'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { fmt, relativeTime } from '@/utils'

type RoleFilter = Role | 'all'
const PAGE = 12
const statusTone = { active: 'success', invited: 'primary', blocked: 'error' } as const

export default function AdminUsersPage() {
  const { t, locale } = useI18n()
  const toast = useToast()
  const [role, setRole] = useState<RoleFilter>('all')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(q)
      setPage(0)
    }, 250)
    return () => clearTimeout(id)
  }, [q])

  const { data = [], loading } = useAsync(() => adminService.getUsers({ role, search }), [role, search])
  const pages = Math.max(1, Math.ceil(data.length / PAGE))
  const slice = data.slice(page * PAGE, page * PAGE + PAGE)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs<RoleFilter>
          value={role}
          onChange={(r) => {
            setRole(r)
            setPage(0)
          }}
          items={[
            { value: 'all', label: t.common.all },
            { value: 'student', label: t.ui.students },
            { value: 'teacher', label: t.ui.teachers },
            { value: 'tutor', label: t.auth.roles.tutor[0] },
          ]}
        />
        <div className="flex gap-2">
          <div className="flex-1 lg:w-72">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.admin.userSearch} icon={<Search />} />
          </div>
          <Button
            icon={<UserPlus className="size-4" />}
            aria-label={t.admin.invite}
            onClick={() => toast({ kind: 'info', title: t.admin.inviteTitle, text: t.admin.inviteText })}
          >
            <span className="hidden sm:inline">{t.admin.invite}</span>
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={8} className="p-5" />
        ) : slice.length === 0 ? (
          <EmptyState title={t.admin.noUsers} />
        ) : (
          <>
            {/* phones and tablets: one card per user, everything visible without sideways scrolling */}
            <ul className="divide-y divide-line-soft lg:hidden">
              {slice.map((u) => (
                <li key={u.id} className="flex items-start gap-3 px-4 py-3.5">
                  <Avatar name={u.fullName} size={38} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-medium">{u.fullName}</p>
                        <p className="truncate text-[12.5px] text-muted">{u.email}</p>
                      </div>
                      <Badge tone={statusTone[u.status]} dot>
                        {t.admin.userStatus[u.status]}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-[12.5px] text-muted">
                      {[t.auth.roles[u.role][0], u.group, u.lastSeen ? relativeTime(u.lastSeen, locale) : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[720px] text-[14px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] font-semibold tracking-wide text-faint uppercase">
                    <th className="px-5 py-3">{t.admin.user}</th>
                    <th className="px-3 py-3">{t.ui.role}</th>
                    <th className="px-3 py-3">{t.common.group}</th>
                    <th className="px-3 py-3">{t.ui.status}</th>
                    <th className="px-5 py-3 text-right">{t.admin.lastSeen}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {slice.map((u) => (
                    <tr key={u.id} className="transition-colors hover:bg-bg">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.fullName} size={34} />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{u.fullName}</p>
                            <p className="truncate text-[12.5px] text-muted">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted">{t.auth.roles[u.role][0]}</td>
                      <td className="px-3 py-3">{u.group ?? '—'}</td>
                      <td className="px-3 py-3">
                        <Badge tone={statusTone[u.status]} dot>
                          {t.admin.userStatus[u.status]}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right text-[13px] text-muted">{u.lastSeen ? relativeTime(u.lastSeen, locale) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="flex items-center justify-between border-t border-line-soft px-5 py-3 text-[13px] text-muted">
          <span>
            {data.length
              ? fmt(t.admin.range, { from: page * PAGE + 1, to: Math.min(data.length, (page + 1) * PAGE), total: data.length })
              : '0'}
          </span>
          <div className="flex gap-1">
            <IconButton label={t.ui.prev} disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">
              <ChevronLeft className="size-4" />
            </IconButton>
            <IconButton
              label={t.ui.forward}
              disabled={page >= pages - 1}
              onClick={() => setPage((p) => p + 1)}
              className="disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        </div>
      </Card>
    </div>
  )
}
