import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { LifeAgenda } from '@/features/life/LifeAgenda'
import { ButtonLink } from '@/components/ui/Button'
import { studyCopy } from '@/features/study/copy'
export default function RegistrationPage(){
  const {user}=useAuth()
  const {locale}=useI18n(),w=studyCopy[locale]
  const [params]=useSearchParams()
  if(!user)return null
  return <div className="space-y-4"><div className="flex justify-end"><ButtonLink size="sm" variant="outline" to="/app/calendar">{w.calendar}</ButtonLink></div><LifeAgenda student={user} expanded eventId={params.get('event')??undefined}/></div>
}