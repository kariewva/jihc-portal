/** Photos of JIHC Life: made smaller before sending, read back with the session of the reader */
import { api } from './api/client'

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_PHOTOS = 10
const LONGEST = 1600
const FILE = 'file:'

export const isStored = (src?: string) => !!src?.startsWith(FILE)

/** A phone photo becomes a JPEG up to 1600 px. The redrawn picture carries no place or camera data. */
export async function shrinkPhoto(file: File): Promise<string> {
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(picture.width * scale))
  canvas.height = Math.max(1, Math.round(picture.height * scale))
  const pen = canvas.getContext('2d')!
  // a transparent PNG gets a white ground instead of a black one
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}

const sent = new Map<string, string>()
/** Sends the pictures one by one; after a failure the ones already sent are not sent again */
export async function uploadPhotos(pictures: string[]): Promise<string[]> {
  const ids: string[] = []
  for (const [i, picture] of pictures.entries()) {
    let id = sent.get(picture)
    if (!id) {
      const [head, data] = picture.split(',')
      id = (await api.post<{ id: string }>('/files', { name: `photo-${i + 1}.jpg`, mime: head.slice(5, head.indexOf(';')), data })).id
      sent.set(picture, id)
    }
    ids.push(id)
  }
  return ids
}
export const forgetUploads = () => sent.clear()

const opened = new Map<string, Promise<string>>()
/** The address of a stored picture for <img>: the server gives it only to those who may read the post */
export function openPhoto(src: string): Promise<string> {
  let url = opened.get(src)
  if (!url) {
    url = api
      .get<{ mime: string; data: string }>(`/files/${src.slice(FILE.length)}`)
      .then((f) => URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], { type: f.mime })))
    url.catch(() => opened.delete(src))
    opened.set(src, url)
  }
  return url
}
