import { useState } from 'react'
import { ExternalLink, Trash2 } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { lifeService } from '@/services/life.service'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { formatDate } from '@/utils'
import { PostMedia } from './PostMedia'
import { storyDate } from './story'

function Story({ post, photo, canEdit, onDeleted }: { post: LifePost; photo: number; canEdit: boolean; onDeleted: () => void }) {
  const { t } = useI18n()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    setBusy(true)
    try {
      await lifeService.deletePost(post.id)
      toast({ kind: 'info', title: t.life.deleted, text: post.title })
      onDeleted()
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) })
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <PostMedia post={post} start={photo} className="h-[min(56vh,460px)] rounded-[14px] md:h-[min(68vh,600px)]" />
      <div className="flex flex-col items-start gap-5">
        <p className="text-[15px] leading-relaxed whitespace-pre-line">{post.text}</p>
        {post.instagramUrl && (
          <a
            href={post.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            {t.life.toInstagram} <ExternalLink className="size-4" />
          </a>
        )}
        {canEdit &&
          (asking ? (
            <div className="mt-auto flex flex-wrap items-center gap-2 text-[13px]">
              {t.life.confirmDelete}
              <Button size="sm" variant="danger" loading={busy} onClick={remove}>
                {t.life.delete}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
                {t.common.cancel}
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" className="mt-auto -ml-3.5" icon={<Trash2 className="size-4" />} onClick={() => setAsking(true)}>
              {t.life.delete}
            </Button>
          ))}
      </div>
    </div>
  )
}

export interface OpenStory {
  post: LifePost
  photo: number
}

export function StoryViewer({
  story,
  canEdit,
  onClose,
  onDeleted,
}: {
  story: OpenStory | null
  canEdit: boolean
  onClose: () => void
  onDeleted: () => void
}) {
  const { t, locale } = useI18n()
  const post = story?.post
  return (
    <Modal
      open={!!post}
      onClose={onClose}
      size="xl"
      title={post?.title}
      description={post && `${post.author} · ${formatDate(post.publishedAt, locale, storyDate)} · ${t.life.categories[post.category]}`}
    >
      {story && <Story key={story.post.id} post={story.post} photo={story.photo} canEdit={canEdit} onDeleted={onDeleted} />}
    </Modal>
  )
}
