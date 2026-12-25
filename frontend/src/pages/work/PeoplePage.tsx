import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import type { Permission, UserRow } from '@/core/db'
import { PERMISSIONS, ROLES } from '@/core/ops/office'
import type { OpResult } from '@/core/routes'
import type { Role } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { FULL_FORM, Actions, Loaded, Section, Table, useAct, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'

type Person = OpResult<'people'>[number]

function usePermissionNames(): Record<Permission, string> {
  const L = useL()
  return { reports: L('Сохранять отчёты', 'Есептерді сақтау', 'Save reports'), books: L('Добавлять книги', 'Кітап қосу', 'Add books'), certificate_templates: L('Менять тексты справок', 'Анықтама мәтінін өзгерту', 'Edit certificate texts'), rooms: L('Менять помещения', 'Бөлмелерді өзгерту', 'Edit rooms') }
}
/** Accounts, roles and rights; the administrator only */
export default function PeoplePage() {
  const L = useL()
  const { t } = useI18n()
  const permissions = usePermissionNames()
  const state = useOp('people')
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [edit, setEdit] = useState<Person | 'new' | null>(null)
  const status = { active: [L('Работает', 'Белсенді', 'Active'), 'success'], invited: [L('Приглашён', 'Шақырылған', 'Invited'), 'primary'], blocked: [L('Отключён', 'Өшірілген', 'Blocked'), 'error'] } as const
  const scope = (p: Person) => [p.scopes.curator.length && L(`куратор ${p.scopes.curator.join(', ')}`, `куратор ${p.scopes.curator.join(', ')}`, `curator of ${p.scopes.curator.join(', ')}`), p.scopes.tutor.length && L(`воспитатель ${p.scopes.tutor.join(', ')}`, `тәрбиеші ${p.scopes.tutor.join(', ')}`, `tutor of ${p.scopes.tutor.join(', ')}`), p.scopes.rooms.length && L(`кабинеты: ${p.scopes.rooms.length}`, `кабинеттер: ${p.scopes.rooms.length}`, `rooms: ${p.scopes.rooms.length}`), p.scopes.children.join(', '), ...p.permissions.map((x) => permissions[x])].filter(Boolean).join(' · ')
  return (
    <Loaded state={state}>
      {(rows) => (
        <Section title={L(`Аккаунтов: ${rows.length}`, `Аккаунттар: ${rows.length}`, `Accounts: ${rows.length}`)} action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit('new')}>{L('Добавить', 'Қосу', 'Add')}</Button>}>
          <div className="my-4 grid gap-2 sm:grid-cols-[minmax(0,360px)_220px]">
            <Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Имя или почта', 'Аты немесе пошта', 'Name or email')} aria-label={L('Поиск', 'Іздеу', 'Search')} />
            <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label={L('Роль', 'Рөл', 'Role')}><option value="">{L('Все роли', 'Барлық рөлдер', 'All roles')}</option>{ROLES.map((r) => <option key={r} value={r}>{t.auth.roles[r][0]}</option>)}</Select>
          </div>
          <Table stack head={[L('Имя', 'Аты-жөні', 'Name'), L('Роль', 'Рөл', 'Role'), L('Почта', 'Пошта', 'Email'), L('За что отвечает', 'Неге жауапты', 'In charge of'), L('Доступ', 'Қолжетімділік', 'Access'), '']}>
            {rows.filter((p) => (!role || p.role === role) && `${p.lastName} ${p.firstName} ${p.email}`.toLowerCase().includes(q.trim().toLowerCase())).map((p) => (
              <tr key={p.id}>
                <td className="font-medium">{p.lastName} {p.firstName}</td>
                <td>{t.auth.roles[p.role][0]}</td>
                <td className="wrap-anywhere text-muted">{p.email}</td>
                <td className="text-muted">{scope(p)}</td>
                <td>{p.status === 'active' ? <span className="text-muted">{status.active[0]}</span> : <Badge tone={status[p.status][1]}>{status[p.status][0]}</Badge>}</td>
                <Actions><Button size="sm" variant="ghost" onClick={() => setEdit(p)}>{L('Изменить', 'Өзгерту', 'Edit')}</Button></Actions>
              </tr>
            ))}
          </Table>
          {edit && <PersonForm person={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onDone={state.reload} />}
        </Section>
      )}
    </Loaded>
  )
}
function PersonForm({ person: p, onClose, onDone }: { person?: Person; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { t } = useI18n()
  const names = usePermissionNames()
  const groups = useOp('groupPicker')
  const { act, busy } = useAct(onDone)
  const [f, setF] = useState<Pick<UserRow, 'firstName' | 'lastName' | 'email' | 'role' | 'status' | 'permissions' | 'position'>>({ firstName: p?.firstName ?? '', lastName: p?.lastName ?? '', email: p?.email ?? '', role: p?.role ?? 'teacher', status: p?.status ?? 'invited', permissions: p?.permissions ?? [], position: p?.position })
  const [curator, setCurator] = useState<string[] | null>(null)
  const mine = curator ?? groups.data?.filter((g) => p?.scopes.curator.includes(g.name)).map((g) => g.id) ?? []
  const input = (key: 'firstName' | 'lastName' | 'email' | 'position', label: string) => <Field label={label} htmlFor={`pf-${key}`}><Input id={`pf-${key}`} required={key !== 'position'} type={key === 'email' ? 'email' : 'text'} value={f[key] ?? ''} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
  return (
    <Modal open onClose={onClose} title={p ? `${p.lastName} ${p.firstName}` : L('Новый пользователь', 'Жаңа пайдаланушы', 'New user')}>
      <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); if (await act('saveUser', { ...f, id: p?.id, curatorOf: curator ? (f.role === 'teacher' ? curator : []) : f.role !== 'teacher' && p?.scopes.curator.length ? [] : undefined }, L('Сохранено', 'Сақталды', 'Saved'))) onClose() }}>
        <div className={FULL_FORM}>
          {input('lastName', L('Фамилия', 'Тегі', 'Last name'))}{input('firstName', L('Имя', 'Аты', 'First name'))}{input('email', L('Почта', 'Пошта', 'Email'))}{input('position', L('Должность', 'Лауазымы', 'Position'))}
          <Field label={L('Роль', 'Рөл', 'Role')} htmlFor="pf-role"><Select id="pf-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ROLES.map((r) => <option key={r} value={r}>{t.auth.roles[r][0]}</option>)}</Select></Field>
          <Field label={L('Доступ', 'Қолжетімділік', 'Access')} htmlFor="pf-st"><Select id="pf-st" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as UserRow['status'] })}><option value="active">{L('Работает', 'Белсенді', 'Active')}</option><option value="invited">{L('Приглашён', 'Шақырылған', 'Invited')}</option><option value="blocked">{L('Отключён', 'Өшірілген', 'Blocked')}</option></Select></Field>
        </div>
        {f.role === 'teacher' && <fieldset><legend className="mb-2 text-[13px] font-medium">{L('Куратор групп', 'Топтардың кураторы', 'Curator of')}</legend><div className="flex flex-wrap gap-4">{groups.data?.map((g) => <Checkbox key={g.id} checked={mine.includes(g.id)} onChange={(on) => setCurator(on ? [...mine, g.id] : mine.filter((x) => x !== g.id))} label={g.name} />)}</div></fieldset>}
        <fieldset><legend className="mb-2 text-[13px] font-medium">{L('Дополнительные права', 'Қосымша құқықтар', 'Extra rights')}</legend><div className="grid gap-2 sm:grid-cols-2">{PERMISSIONS.map((x) => <Checkbox key={x} checked={f.permissions.includes(x)} onChange={(on) => setF({ ...f, permissions: on ? [...f.permissions, x] : f.permissions.filter((y) => y !== x) })} label={names[x]} />)}</div></fieldset>
        <Button type="submit" loading={busy}>{L('Сохранить', 'Сақтау', 'Save')}</Button>
      </form>
    </Modal>
  )
}
