import { useState } from 'react'
import { BookOpen, Code2, Film, Medal, Mic2, Users, Volleyball, type LucideIcon } from 'lucide-react'
import type { LifeCategory, CollegeEvent } from '@/types'
import { cn } from '@/utils'
import { LifePhoto } from './LifePhoto'

type Topic = LifeCategory | CollegeEvent['category']
const covers: Record<Topic, [string, LucideIcon, string]> = {
  culture: ['1501386761578-eac5c94b800a', Mic2, 'from-indigo-900 to-fuchsia-500'],
  sport: ['1612872087720-bb876e2e67d1', Volleyball, 'from-teal-900 to-emerald-400'],
  dorm: ['1489599849927-2ee91cede3ba', Film, 'from-rose-950 to-orange-400'],
  study: ['1521587760476-6c12a4b040da', BookOpen, 'from-cyan-900 to-blue-400'],
  achievement: ['1523580494863-6f3031224c94', Medal, 'from-amber-800 to-yellow-400'],
  council: ['1529156069898-49953e39b3ac', Users, 'from-blue-950 to-blue-500'],
  academic: ['1517694712202-14dd9538aa97', Code2, 'from-cyan-950 to-cyan-500'],
  career: ['1511578314322-379afb476865', Users, 'from-slate-900 to-sky-500'],
  events: ['1511578314322-379afb476865', Users, 'from-blue-900 to-violet-500'],
}

export function LifeCover({ topic, photo, className, featured = false, small = false, whole = false }: {
  topic: Topic; photo?: string; className: string; featured?: boolean; small?: boolean
  /** show the college's own photo uncropped over its blurred copy */
  whole?: boolean
}) {
  const [id, Icon, color] = covers[topic]
  const src = photo || 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=' + (small ? 320 : featured ? 1280 : 800) + '&q=80'
  const poster = whole && !!photo
  const [failed, setFailed] = useState('')
  return <div aria-hidden className={cn('relative grid place-items-center overflow-hidden bg-gradient-to-br', color, className)}>
    <Icon className="size-1/3 text-white/70" strokeWidth={1.3} />
    {poster && failed !== src && <LifePhoto src={src} alt="" loading={featured ? 'eager' : 'lazy'} className="absolute inset-0 size-full scale-125 object-cover blur-xl brightness-50" />}
    {failed !== src && <LifePhoto src={src} alt="" loading={featured ? 'eager' : 'lazy'} referrerPolicy="no-referrer"
      className={cn('absolute inset-0 size-full', poster ? 'object-contain' : 'object-cover transition-transform duration-500 motion-safe:group-hover:scale-105')}
      onError={() => setFailed(src)} />}
  </div>
}
