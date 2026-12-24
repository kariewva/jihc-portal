import type { ApprovalRow } from '@/core/db'
import { Badge } from '@/components/ui/Badge'
import { useL } from './ui'

export function ApprovalBadge({ status }: { status: ApprovalRow['status'] }) {
  const L = useL()
  if (status === 'approved') return <Badge tone="success">{L('Утверждено', 'Бекітілді', 'Approved')}</Badge>
  if (status === 'sent') return <Badge tone="primary">{L('У директора', 'Директорда', 'With the director')}</Badge>
  if (status === 'returned') return <Badge tone="warning">{L('Вернули на доработку', 'Толықтыруға қайтарылды', 'Returned')}</Badge>
  return <Badge>{L('Черновик', 'Жоба', 'Draft')}</Badge>
}
