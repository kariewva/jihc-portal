import { announcements } from './data'
import type { LifePost } from '@/types'

// Publication dates in Taraz. Instagram only shows the day, so use local noon.
export function seedLife(): LifePost[] {
  const openDay = announcements.find(a => a.id === 'a-6')!
  return [
    {
      id: 'life-ktk-reel',
      title: 'КТК · Восемь команд на сцене',
      text: 'Сезон КТК открыли восемь команд. Для третьекурсников это была последняя игра на сцене колледжа.',
      category: 'culture',
      publishedAt: '2026-10-02T12:00:00+05:00',
      author: '@jihc.kz',
      cover: '/life/ktk.jpg',
      instagramUrl: 'https://www.instagram.com/reel/Dd_mIf-Mgij/',
    },
    {
      id: 'life-clubs-reel',
      title: 'JIHC Club Fair',
      text: 'На ярмарке клубов студенты выбирали занятия после пар — от волейбола и японского языка до разработки игр и стартапов.',
      category: 'events',
      publishedAt: '2026-09-26T12:00:00+05:00',
      author: '@jihc.kz',
      cover: '/life/clubs.jpg',
      instagramUrl: 'https://www.instagram.com/reel/DdwK_NQM2DO/',
    },
    {
      id: 'lp-1',
      gallery: [2, 3, 4, 5].map(i => '/life/red-' + i + '.jpg'),
      title: 'КТК: пять команд группы A',
      text: 'Red Flag, Cachback, Madagascar, Kharizma v Kredit и 6 Qaraqshy снялись для афиши. Их игру назначили на 24 ноября, 19:30.',
      category: 'culture',
      publishedAt: '2026-11-19T12:00:00+05:00',
      author: '@jihc.life',
      cover: '/life/red-flag.jpg',
      instagramUrl: 'https://www.instagram.com/p/Df65apnDbNb/',
    },
    {
      id: 'lp-2',
      gallery: [2, 3, 4].map(i => '/life/season-' + i + '.jpg'),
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
    { id: 'demo-open-day', title: openDay.title, text: openDay.body, category: 'events',
      demo: true, publishedAt: '2026-09-01T12:00:00+05:00', author: 'JIHC Portal' },
    ...(['boys', 'girls'] as const).flatMap(channel => [
      { id: channel + '-guide', channel, category: 'dorm' as const, demo: true,
        title: 'Вечер в общежитии', text: 'Проверь план вечерних активностей своей группы. Тьютор сообщает о занятиях и бронирует помещения.',
        publishedAt: '2026-09-01T12:00:00+05:00', author: channel === 'boys' ? 'JIHC Boys' : 'JIHC Girls' },
      { id: channel + '-rooms', channel, category: 'dorm' as const, demo: true,
        title: 'Свободные помещения', text: 'В разделе «Помещения» можно посмотреть доступные комнаты и площадки. Если хочешь провести активити, обратись к тьютору.',
        publishedAt: '2026-08-31T12:00:00+05:00', author: 'JIHC Portal' },
    ]),
  ]
}
