import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import type { UserRow } from '@/core/db'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useAct, useL } from '@/features/work/ui'
import { USE_MOCKS } from '@/services/config'

/** The administrator hands a temporary password over in person; it is shown once and is not kept anywhere */
export function TemporaryPassword({ person: p, onClose }: { person: UserRow; onClose: () => void }) {
  const L = useL()
  const { act, busy } = useAct()
  const [password, setPassword] = useState('')
  const [copied, setCopied] = useState(false)
  const first = p.status === 'invited'
  return (
    <Modal open onClose={onClose} title={L('Временный пароль', 'Уақытша құпиясөз', 'Temporary password')} description={`${p.lastName} ${p.firstName} · ${p.email}`}>
      {password ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-4">
            <output className="font-mono text-[22px] tracking-wide select-all">{password}</output>
            <Button
              size="sm"
              variant="outline"
              icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              onClick={() =>
                navigator.clipboard.writeText(password).then(
                  () => setCopied(true),
                  () => undefined,
                )
              }
            >
              {copied ? L('Скопировано', 'Көшірілді', 'Copied') : L('Скопировать', 'Көшіру', 'Copy')}
            </Button>
          </div>
          <p className="mt-4 text-[15px]">
            {L(
              'Передайте пароль лично. Он показан один раз. После входа портал попросит придумать новый.',
              'Құпиясөзді өзіне тікелей беріңіз. Ол бір рет қана көрсетіледі. Кіргеннен кейін портал жаңасын ойлап табуды сұрайды.',
              'Hand the password over in person. It is shown once. After signing in, the person chooses a new one.',
            )}
          </p>
          {USE_MOCKS && (
            <p className="mt-2 text-[14px] text-muted">
              {L('Демо: это пример, войти с ним нельзя.', 'Демо: бұл мысал, онымен кіру мүмкін емес.', 'Demo: this is an example, it does not open an account.')}
            </p>
          )}
          <Button className="mt-5" onClick={onClose}>
            {L('Готово', 'Дайын', 'Done')}
          </Button>
        </>
      ) : (
        <>
          <p className="mb-5 text-[15px]">
            {first
              ? L(
                  'У этого человека ещё нет пароля. Создайте временный, чтобы он мог войти.',
                  'Бұл адамда әлі құпиясөз жоқ. Кіруі үшін уақытша құпиясөз жасаңыз.',
                  'This person has no password yet. Create a temporary one so they can sign in.',
                )
              : L(
                  'Старый пароль перестанет работать, и портал закроется на всех устройствах этого человека.',
                  'Ескі құпиясөз жарамсыз болады, портал бұл адамның барлық құрылғысында жабылады.',
                  'The old password stops working and the person is signed out on every device.',
                )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              loading={busy}
              onClick={async () => {
                const r = await act('resetPassword', { id: p.id })
                if (r) setPassword(r.password)
              }}
            >
              {L('Создать пароль', 'Құпиясөз жасау', 'Create password')}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              {first ? L('Позже', 'Кейінірек', 'Later') : L('Отмена', 'Бас тарту', 'Cancel')}
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}
