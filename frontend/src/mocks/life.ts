import type { LifePost } from '@/types'

// Publication dates in Taraz. Instagram only shows the day, so use local noon.
export function seedLife(): LifePost[] {
  return [
    {
      id: 'lp-1',
      title: 'Red Flag · КТК',
      text: 'Команда Red Flag на афише группы A. Игру назначили на 24 ноября.',
      category: 'culture',
      publishedAt: '2026-11-19T12:00:00+05:00',
      author: '@jihc.life',
      cover: '/life/red-flag.jpg',
      instagramUrl: 'https://www.instagram.com/p/Df65apnDbNb/',
    },
    {
      id: 'lp-2',
      title: 'КТК открывает сезон',
      text: 'В фотоальбоме JIHC Life — команды первой игры сезона. За кого болеешь?',
      category: 'culture',
      publishedAt: '2026-09-30T12:00:00+05:00',
      author: '@jihc.life',
      cover: '/life/season.jpg',
      instagramUrl: 'https://www.instagram.com/p/Dd5xPR3DWUG/',
    },
    {
      id: 'lp-3',
      title: 'ReadX Book Camp',
      text: 'На 27 сентября ReadX запланировал встречу на аллее Жастар в Таразе. В программе две сессии чтения на свежем воздухе и перерыв для знакомства.',
      category: 'study',
      publishedAt: '2026-09-23T12:00:00+05:00',
      author: '@readx.kz',
      cover: '/life/readx.jpg',
      instagramUrl: 'https://www.instagram.com/p/Ddo4fZfDOSv/',
    },
    {
      id: 'lp-4',
      title: 'JIHC Autumn Cup 2026',
      text: 'JIHC Life и JIHC Boys пригласили студентов на осенний футбольный турнир. В анонсе организаторы обещали ещё и плов.',
      category: 'sport',
      publishedAt: '2026-09-16T12:00:00+05:00',
      author: '@jihc.life',
      cover: '/life/cup.jpg',
      instagramUrl: 'https://www.instagram.com/p/DdWnpWQtVh5/',
    },
  ]
}
