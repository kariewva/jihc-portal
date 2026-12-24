import type { OpResult } from '@/core/routes'
import { Tabs } from '@/components/ui/Tabs'

/** A parent with several children picks one; with one child there is nothing to pick */
export function ChildPicker({ list, value, onChange }: { list: OpResult<'family'>; value: string; onChange: (id: string) => void }) {
  if (list.length < 2) return null
  return <Tabs value={value} onChange={onChange} items={list.map((c) => ({ value: c.studentId, label: c.fullName }))} />
}
