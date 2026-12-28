import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarRange, KeyRound, ShieldCheck, UserCog, UserRoundCheck, UserRoundX, Users, BookOpen, Activity } from 'lucide-react'
import { Loaded, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { formatDate } from '@/utils'
import { USE_MOCKS } from '@/services/config'
import { PERMISSIONS, ROLES } from '@/core/ops/office'
import type { OpResult } from '@/core/routes'

const usersPath = '/app/admin/users'
const box = 'rounded-xl border border-line bg-white p-5'
const title = 'mb-4 text-base font-semibold'
const linkStyle = 'inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline'

export default function AdminDashboard() {
  const L = useL()
  const { t } = useI18n()
  const people = useOp('people')
  const overview = useOp('adminOverview')
  const activity = useOp('adminActivity')
  const year = useOp('yearPreview')
  return (
    <div className="space-y-6">
      <Loaded state={people}>{rows => {
        const active = rows.filter(p=>p.status==='active').length
        const invited = rows.filter(p=>p.status==='invited').length
        const blocked = rows.filter(p=>p.status==='blocked').length
        const figures = [
          {name:L('Все аккаунты','Барлық аккаунттар','All accounts'),value:rows.length,sub:L(`Активных: ${active}`,`Белсенді: ${active}`,`Active: ${active}`),to:usersPath,icon:Users},
          {name:L('Активность сегодня','Бүгінгі белсенділік','Active today'),value:activity.data?.at(-1)?.total ?? '—',sub:L('Уникальные посетители','Бірегей келушілер','Unique visitors'),to:'#admin-activity',icon:Activity},
          {name:L('Ожидают активации','Белсендіруді күтуде','Awaiting activation'),value:invited,sub:L('Приглашённые аккаунты','Шақырылған аккаунттар','Invited accounts'),to:usersPath+'?status=invited',icon:UserRoundCheck},
          {name:L('Заблокированы','Бұғатталған','Blocked accounts'),value:blocked,sub:L('Доступ отключён','Қолжетімділік өшірілген','Access disabled'),to:usersPath+'?status=blocked',icon:UserRoundX},
        ]
        return <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {figures.map(({name,value,sub,to,icon:Icon})=>{
              const content=<><div className="flex items-start justify-between gap-2"><span className="text-sm text-muted">{name}</span><Icon className="size-4 shrink-0 text-primary"/></div><p className="mt-2 text-2xl font-semibold tabular">{value}</p><p className="mt-1 text-xs text-muted">{sub}</p></>
              return to.startsWith('#') ? <a key={name} href={to} className={box+' min-w-0 hover:border-primary/40'}>{content}</a> : <Link key={name} to={to} className={box+' min-w-0 hover:border-primary/40'}>{content}</Link>
            })}
          </div>
          <div className="flex flex-wrap gap-2" aria-label={L('Быстрые действия','Жылдам әрекеттер','Quick actions')}>
            {[
              [L('Изменить роль','Рөлді өзгерту','Change role'),usersPath+'?action=role',UserCog],
              ...(USE_MOCKS ? [[L('Сбросить пароль','Құпиясөзді қалпына келтіру','Reset password'),usersPath+'?action=reset',KeyRound]] : []),
              [L('Управлять доступом','Қолжетімділікті басқару','Manage access'),usersPath+'?action=access',ShieldCheck],
              [L('Учебный год','Оқу жылы','Academic year'),'/app/admin/year',CalendarRange],
            ].map(([label,to,Icon])=>{const Glyph=Icon as typeof Users;return <Link key={String(to)} to={String(to)} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:text-primary"><Glyph className="size-4 text-primary"/>{String(label)}</Link>})}
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <section id="admin-activity" className={box+' scroll-mt-20'}>
              <h2 className={title}>{L('Активность за 7 дней','7 күндегі белсенділік','Activity over 7 days')}</h2>
              <Loaded state={activity}>{days=><ActivityBars days={days}/>}</Loaded>
              <p className="mt-3 text-xs text-muted">{L('Уникальные посетители всех ролей за день. В демо — тестовые посещения.','Күн сайын барлық рөлдердің бірегей келушілері. Демода — сынақ кірулер.','Daily unique visitors across all roles. Demo includes test visits.')}</p>
            </section>
            <section className={box}>
              <h2 className={title}>{L('Пользователи по ролям','Рөлдер бойынша пайдаланушылар','Users by role')}</h2>
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-2">
                {ROLES.map(role=>({role,count:rows.filter(p=>p.role===role).length})).sort((a,b)=>b.count-a.count).map(({role,count})=><Link key={role} to={usersPath+'?role='+role} className="block rounded-md hover:text-primary">
                  <div className="flex justify-between gap-2 text-sm"><span>{t.auth.roles[role][0]}</span><span className="font-semibold tabular">{count}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-light"><div className="h-full rounded-full bg-primary" style={{width:`${rows.length?count/rows.length*100:0}%`}}/></div>
                </Link>)}
              </div>
              <Link to={usersPath} className={linkStyle+' mt-4'}>{L('Все пользователи','Барлық пайдаланушылар','All users')} <ArrowUpRight className="size-3.5"/></Link>
            </section>
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <section className={box}>
              <h2 className={title}>{L('Роли и права доступа','Рөлдер мен құқықтар','Roles and permissions')}</h2>
              <div className="divide-y divide-line-soft">
                <div className="flex items-center justify-between gap-3 py-3 text-sm"><span>{L('Ролей в системе','Жүйедегі рөлдер','System roles')}</span><strong>{ROLES.length}</strong></div>
                <div className="flex items-center justify-between gap-3 py-3 text-sm"><span>{L('Типов дополнительных прав','Қосымша құқық түрлері','Extra permission types')}</span><strong>{PERMISSIONS.length}</strong></div>
                <div className="flex items-center justify-between gap-3 py-3 text-sm"><span>{L('Аккаунтов с дополнительными правами','Қосымша құқығы бар аккаунттар','Accounts with extra permissions')}</span><strong>{rows.filter(p=>p.permissions.length>0).length}</strong></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2"><Link className={linkStyle} to={usersPath+'?action=role'}>{L('Управлять ролями','Рөлдерді басқару','Manage roles')} <ArrowUpRight className="size-3.5"/></Link><Link className={linkStyle} to="/app/audit">{L('Журнал действий','Әрекеттер журналы','Activity log')} <ArrowUpRight className="size-3.5"/></Link></div>
            </section>
            <section className={box}>
              <h2 className={title}>{L('Учебная структура','Оқу құрылымы','Academic structure')}</h2>
              <Loaded state={overview}>{o=><div className="grid grid-cols-2 gap-3">
                <Link to="/app/admin/groups" className="rounded-lg border border-line p-3 hover:border-primary/40"><Users className="mb-2 size-4 text-primary"/><p className="text-sm text-muted">{t.ui.groups}</p><strong className="text-xl tabular">{o.groups}</strong></Link>
                <Link to="/app/admin/subjects" className="rounded-lg border border-line p-3 hover:border-primary/40"><BookOpen className="mb-2 size-4 text-primary"/><p className="text-sm text-muted">{t.ui.subjects}</p><strong className="text-xl tabular">{o.subjects}</strong></Link>
              </div>}</Loaded>
              <Loaded state={year}>{y=><div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"><div><p className="font-medium">{L('Учебный год','Оқу жылы','Academic year')}: {y.done?y.toYear:y.fromYear}</p><p className="mt-1 text-xs text-muted">{y.done?L('Переход выполнен','Ауысу аяқталды','Transition completed'):y.open?L('Переход доступен','Ауысуға болады','Transition available'):L('Переход пока закрыт','Ауысу әлі жабық','Transition not open yet')}</p></div><Link className={linkStyle} to="/app/admin/year">{L('Управлять','Басқару','Manage')} <ArrowUpRight className="size-3.5"/></Link></div>}</Loaded>
            </section>
          </div>
        </>
      }}</Loaded>
    </div>
  )
}

function ActivityBars({days}:{days:OpResult<'adminActivity'>}) {
  const {locale}=useI18n()
  const L=useL()
  const max=Math.max(1,...days.map(d=>d.total))
  return <div>
    <div className="flex items-baseline gap-2"><strong className="text-2xl tabular">{days.at(-1)?.total??0}</strong><span className="text-sm text-muted">{L('сегодня','бүгін','today')}</span></div>
    <div className="mt-5 grid grid-cols-7 gap-2 sm:gap-4" role="list" aria-label={L('Посетители по дням','Күн бойынша келушілер','Visitors by day')}>
      {days.map((d,i)=><div key={d.date} role="listitem" className="flex min-w-0 flex-col items-center gap-1.5" title={`${d.date}: ${d.total}`}>
        <div className="flex h-32 w-full flex-col items-center justify-end gap-1"><span className="text-xs tabular font-medium">{d.total}</span><div className={'w-full max-w-10 rounded-t-md '+(i===days.length-1?'bg-primary':'bg-primary/35')} style={{height:`${d.total/max*100}px`}}/></div>
        <span className="text-xs text-muted">{formatDate(d.date,locale,{weekday:'short'})}</span>
      </div>)}
    </div>
  </div>
}
