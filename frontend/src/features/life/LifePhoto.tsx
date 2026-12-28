import { useCallback, useEffect, useState, type ComponentProps } from 'react'
import { isStored, openPhoto } from '@/services/photo'

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/** <img> that also opens pictures kept on the server; those are asked for when they come close to the screen */
export function LifePhoto({ src, ref, onError, loading, ...rest }: ComponentProps<'img'>) {
  const stored = isStored(src)
  const [el, setEl] = useState<HTMLImageElement | null>(null)
  const [ready, setReady] = useState<{ src: string; url: string }>()
  const attach = useCallback(
    (node: HTMLImageElement | null) => {
      setEl(node)
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )
  useEffect(() => {
    if (!stored || !src || !el) return
    let live = true
    const load = () =>
      openPhoto(src).then(
        (url) => live && setReady({ src, url }),
        () => live && el.dispatchEvent(new Event('error')),
      )
    if (loading !== 'lazy' || typeof IntersectionObserver === 'undefined') {
      void load()
      return () => {
        live = false
      }
    }
    const near = new IntersectionObserver(
      (seen) => {
        if (!seen.some((x) => x.isIntersecting)) return
        near.disconnect()
        void load()
      },
      { rootMargin: '600px' },
    )
    near.observe(el)
    return () => {
      live = false
      near.disconnect()
    }
  }, [stored, src, el, loading])
  return <img ref={attach} src={stored ? (ready?.src === src ? ready?.url : BLANK) : src} loading={stored ? undefined : loading} onError={onError} {...rest} />
}
