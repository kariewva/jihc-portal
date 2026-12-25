import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { isoDay, plusDays } from '@/core/kit'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthProvider'
import { StudentPick } from '@/features/work/StudentPick'
import { FULL_FORM, Actions, Loaded, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { clockNow } from '@/utils/clock'

export default function LibraryPage() {
  const L = useL()
  const { day } = useFormat()
  const { user } = useAuth()
  const staff = user?.role === 'librarian'
  const books = useOp('books')
  const loans = useOp('loans', {})
  const { act, busy } = useAct(books.reload, loans.reload)
  const [tab, setTab] = useState<'loans' | 'books'>('loans')
  const [q, setQ] = useState('')
  const [issue, setIssue] = useState<{ id: string; title: string } | null>(null)
  const [who, setWho] = useState('')
  const [due, setDue] = useState(plusDays(isoDay(clockNow()), 30))
  const [form, setForm] = useState<{ title: string; author: string; year: string; copies: string } | null>(null)
  const find = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase())
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'loans', label: staff ? L('На руках', 'Берілгендер', 'On loan') : L('Мои книги', 'Кітаптарым', 'My books') }, { value: 'books', label: L('Каталог', 'Каталог', 'Catalogue') }]} />
        {staff && tab === 'books' && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setForm({ title: '', author: '', year: '', copies: '1' })}>{L('Добавить книгу', 'Кітап қосу', 'Add a book')}</Button>}
      </div>
      <div className="max-w-md"><Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Найти', 'Табу', 'Find')} aria-label={L('Найти', 'Табу', 'Find')} /></div>
      <div>
        {tab === 'loans' ? (
          <Loaded state={loans} empty={L('Книг на руках нет', 'Берілген кітап жоқ', 'No books on loan')}>
            {(rows) => (
              <Table stack head={[L('Книга', 'Кітап', 'Book'), ...(staff ? [L('У кого', 'Кімде', 'Who has it'), L('Группа', 'Топ', 'Group')] : []), L('Вернуть до', 'Қайтару мерзімі', 'Due'), '']}>
                {rows.filter((l) => find(`${l.title} ${l.fullName}`)).map((l) => (
                  <tr key={l.id}>
                    <td className="font-medium">{l.title}</td>{staff && <><td>{l.fullName}</td><td>{l.groupName}</td></>}
                    <td className={l.overdue ? 'font-medium text-error' : 'text-muted'}>{l.returnedOn ? L(`возвращена ${day(l.returnedOn)}`, `${day(l.returnedOn)} қайтарылды`, `returned ${day(l.returnedOn)}`) : day(l.dueOn)}{l.overdue && `, ${L('просрочена', 'мерзімі өтті', 'overdue')}`}</td>
                    <Actions>
                    {staff && !l.returnedOn && <Button size="sm" variant="secondary" loading={busy} onClick={() => act('returnBook', { id: l.id }, L('Книга принята', 'Кітап қабылданды', 'Returned'))}>{L('Принять', 'Қабылдау', 'Take back')}</Button>}
                    </Actions>
                  </tr>
                ))}
              </Table>
            )}
          </Loaded>
        ) : (
          <Loaded state={books} empty={L('Каталог пуст', 'Каталог бос', 'The catalogue is empty')}>
            {(rows) => (
              <Table stack head={[L('Книга', 'Кітап', 'Book'), L('Автор', 'Авторы', 'Author'), L('Год', 'Жылы', 'Year'), L('Свободно', 'Бос', 'Free'), ...(staff ? [''] : [])]}>
                {rows.filter((b) => find(`${b.title} ${b.author}`)).map((b) => (
                  <tr key={b.id}>
                    <td className="font-medium">{b.title}</td><td>{b.author}</td><td className="tabular text-muted">{b.year}</td>
                    <td className={b.free ? 'tabular' : 'tabular text-muted'}>{L(`${b.free} из ${b.copies}`, `${b.copies} ішінен ${b.free}`, `${b.free} of ${b.copies}`)}</td>
                    {staff && <Actions>
                    {staff && b.free > 0 && <Button size="sm" variant="secondary" onClick={() => { setIssue(b); setWho('') }}>{L('Выдать', 'Беру', 'Lend')}</Button>}
                    </Actions>}
                  </tr>
                ))}
              </Table>
            )}
          </Loaded>
        )}
      </div>
      <Modal open={!!issue} onClose={() => setIssue(null)} size="sm" title={L('Выдать книгу', 'Кітап беру', 'Lend a book')} description={issue?.title}>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (issue && (await act('issueBook', { bookId: issue.id, studentId: who, dueOn: due }, L('Книга выдана', 'Кітап берілді', 'Lent')))) setIssue(null) }}>
          <Field label={L('Кому', 'Кімге', 'To whom')} htmlFor="lib-who"><StudentPick id="lib-who" value={who} onChange={setWho} /></Field>
          <Field label={L('Вернуть до', 'Қайтару мерзімі', 'Due date')} htmlFor="lib-due"><Input id="lib-due" type="date" required value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <Button type="submit" loading={busy}>{L('Выдать', 'Беру', 'Lend')}</Button>
        </form>
      </Modal>
      <Modal open={!!form} onClose={() => setForm(null)} title={L('Новая книга', 'Жаңа кітап', 'New book')}>
        {form && (
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('addBook', { title: form.title, author: form.author, year: Number(form.year), copies: Number(form.copies) }, L('Книга добавлена', 'Кітап қосылды', 'Book added'))) setForm(null) }}>
            <Field label={L('Название', 'Атауы', 'Title')} htmlFor="bk-t"><Input id="bk-t" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label={L('Автор', 'Авторы', 'Author')} htmlFor="bk-a"><Input id="bk-a" required value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} /></Field>
            <div className={FULL_FORM}>
              <Field label={L('Год', 'Жылы', 'Year')} htmlFor="bk-y"><Input id="bk-y" inputMode="numeric" required value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label={L('Экземпляров', 'Дана саны', 'Copies')} htmlFor="bk-n"><Input id="bk-n" inputMode="numeric" required value={form.copies} onChange={(e) => setForm({ ...form, copies: e.target.value.replace(/\D/g, '') })} /></Field>
            </div>
            <Button type="submit" loading={busy}>{L('Добавить', 'Қосу', 'Add')}</Button>
          </form>
        )}
      </Modal>
    </div>
  )
}
