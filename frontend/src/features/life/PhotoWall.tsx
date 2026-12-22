import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, Pause, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { useMediaQuery } from '@/hooks/useNow'
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '@/services/life.service'
import { cn, formatDate } from '@/utils'
import { LifeCover } from './LifeCover'
import { photosOf, reelOf, storyDay } from './story'
import { rowsOf, shotsOf, type Shot } from './wall'

const EASE = [0.22, 1, 0.36, 1] as const
const SWAP_MS = 3800

/** Real proportions of the photos; the wall is laid out once they are known */
function useRatios(urls: string[]) {
  const [ratios, setRatios] = useState<Record<string, number>>()
  const list = urls.join('\n')
  useEffect(() => {
    let live = true
    const measure = (src: string) =>
      new Promise<[string, number]>((done) => {
        const img = new Image()
        img.onload = () => done([src, img.naturalWidth / img.naturalHeight || 1])
        img.onerror = () => done([src, 0])
        // a slow photo does not hold the others back
        setTimeout(() => done([src, 0]), 1500)
        img.src = src
      })
    void Promise.all(list.split('\n').filter(Boolean).map(measure)).then((all) => live && setRatios(Object.fromEntries(all)))
    return () => {
      live = false
    }
  }, [list])
  return ratios
}

function Tile({ shot, big, onOpen }: { shot: Shot; big?: boolean; onOpen: (s: Shot) => void }) {
  const { t, locale } = useI18n()
  const { post, src, photo } = shot
  const reel = !!reelOf(post)
  const many = photosOf(post).length > 1
  return (
    <button
      type="button"
      onClick={() => onOpen(shot)}
      aria-label={many ? `${post.title} · ${t.life.photo} ${photo + 1}` : post.title}
      className="group relative block size-full overflow-hidden rounded-[14px] bg-ice text-left focus-visible:-outline-offset-4"
    >
      {src ? (
        <img
          src={src}
          alt=""
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out-soft group-hover:scale-[1.07]"
        />
      ) : (
        <LifeCover topic={post.category} className="size-full" />
      )}
      {reel && (
        <span className="absolute top-3 left-3 grid size-10 place-items-center rounded-full bg-white text-ink">
          <Play className="size-4 fill-current" />
        </span>
      )}
      {/* a finger cannot hover: there the first photo of a story is signed at once */}
      <span
        className={cn(
          'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pt-12 pb-3 text-white transition-[opacity,translate] duration-300 ease-out-soft',
          'pointer-fine:translate-y-2 pointer-fine:opacity-0 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-visible:translate-y-0 pointer-fine:group-focus-visible:opacity-100',
          photo > 0 && 'pointer-coarse:hidden',
        )}
      >
        <span className={cn('block leading-snug font-semibold', big ? 'text-xl' : 'line-clamp-2 text-[13px]')}>{post.title}</span>
        <span className="mt-0.5 block text-xs text-white/75">{formatDate(post.publishedAt, locale, storyDay)}</span>
      </span>
    </button>
  )
}

/** Five square photos; every few seconds the next one grows into the large place */
function Lead({ shots, onOpen }: { shots: Shot[]; onOpen: (s: Shot) => void }) {
  const { t } = useI18n()
  const reduce = useReducedMotion()
  const [order, setOrder] = useState(() => shots.map((_, i) => i))
  const [next, setNext] = useState(1)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const still = paused || held || !!reduce

  useEffect(() => {
    if (still) return
    const timer = setInterval(() => {
      if (document.hidden) return
      setOrder((o) => o.map((s, i) => (i === 0 ? o[next] : i === next ? o[0] : s)))
      setNext((next % 4) + 1)
    }, SWAP_MS)
    return () => clearInterval(timer)
  }, [still, next])

  return (
    <div
      className="relative"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {order.map((index, place) => (
          <motion.li
            key={shots[index].key}
            layout={!reduce}
            layoutDependency={order}
            initial={reduce ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE, delay: place * 0.07, layout: { duration: 0.9, ease: EASE } }}
            className={cn('aspect-square', place === 0 ? 'z-10 col-span-2 row-span-2' : place === next && 'z-[5]')}
          >
            <Tile shot={shots[index]} big={place === 0} onOpen={onOpen} />
          </motion.li>
        ))}
      </ul>
      {!reduce && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? t.life.play : t.life.pause}
          className="absolute top-3 left-3 z-20 grid size-10 place-items-center rounded-full bg-white/90 text-ink transition-colors hover:bg-white"
        >
          {paused ? <Play className="size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
        </button>
      )}
    </div>
  )
}

function InstagramTile() {
  const { t } = useI18n()
  return (
    <a
      href={INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="group @container flex size-full min-h-32 flex-col justify-between overflow-hidden rounded-[14px] bg-primary p-4 text-white transition-colors hover:bg-deep md:p-6"
    >
      <ArrowUpRight className="size-7 self-end transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
      <span>
        <span className="block text-[clamp(1.25rem,13cqw,3.5rem)] leading-none font-semibold tracking-[-0.04em]">{INSTAGRAM_HANDLE}</span>
        <span className="mt-2 block text-[13px] leading-snug text-white/85">{t.life.moreInstagram}</span>
      </span>
    </a>
  )
}

/** Every photo of the college on one wall, edge to edge */
export function PhotoWall({ posts, onOpen }: { posts: LifePost[]; onOpen: (post: LifePost, photo: number) => void }) {
  const reduce = useReducedMotion()
  const wide = useMediaQuery('(min-width: 48rem)')
  const ratios = useRatios(useMemo(() => posts.flatMap(photosOf), [posts]))
  const open = (s: Shot) => onOpen(s.post, s.photo)
  if (!ratios) return <div className="skeleton h-[min(70vh,500px)] rounded-[14px]" />

  const shots = shotsOf(posts, ratios)
  const lead = shots.length >= 5 ? shots.slice(0, 5) : []
  const rest: (Shot | { key: string; ratio: number })[] = [...shots.slice(lead.length), { key: 'instagram', ratio: 1 }]

  return (
    <div className="space-y-2 md:space-y-3">
      {lead.length > 0 && <Lead key={lead[0].key} shots={lead} onOpen={open} />}
      {rowsOf(rest, wide ? [2.7, 4.5] : [1.6, 1.2]).map((row) => (
        <ul key={row[0].key} className="flex gap-2 md:gap-3">
          {row.map((tile, i) => {
            const photo = 'post' in tile
            return (
              <motion.li
                key={tile.key}
                initial={reduce ? false : { opacity: 0, y: 36, scale: 0.95 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, margin: '0px 0px -60px' }}
                transition={{ duration: 0.65, ease: EASE, delay: i * 0.08 }}
                className={cn('min-w-0', !photo && row.length === 1 && 'h-40')}
                // equal heights: each tile takes the width its own shape needs
                style={{ flex: `${tile.ratio} 1 0%`, aspectRatio: photo ? tile.ratio : undefined }}
              >
                {photo ? <Tile shot={tile} onOpen={open} /> : <InstagramTile />}
              </motion.li>
            )
          })}
        </ul>
      ))}
    </div>
  )
}
