import type { LifePost } from '@/types'
import { addDays } from '@/utils'
import { clockNow } from '@/utils/clock'

/**
 * Demo stories of JIHC Life. They only retell what the demo already has (the concert, the volleyball
 * tournament, the reading room, evenings in the dorm): no results, numbers or Instagram links are made up.
 */
export function seedLife(): LifePost[] {
  const ago = (d: number) => addDays(clockNow(), -d).toISOString()
  return [
    {
      id: 'lp-council',
      title: 'Каким будет следующий киновечер?',
      text: 'Студсовет собирает предложения для киновечера. Принеси на встречу название фильма и пару слов о том, почему его стоит посмотреть вместе.',
      category: 'council',
      publishedAt: ago(2),
      author: 'JIHC Student Council',
    },
    {
      id: 'lp-achievement',
      title: 'От первой строчки кода до работающего проекта',
      text: 'Команда студентов показала свой первый прототип на встрече разработчиков. Теперь ребята собирают отзывы и готовят следующую версию.',
      category: 'achievement',
      publishedAt: ago(3),
      author: 'JIHC Life',
    },
    {
      id: 'lp-1',
      title: 'Готовимся к новогоднему концерту',
      text: 'Репетиции идут в актовом зале. Кто хочет выступить с номером, подойдите к организаторам концерта.',
      category: 'culture',
      publishedAt: ago(1),
      author: 'Пресс-служба',
    },
    {
      id: 'lp-2',
      title: 'Турнир по волейболу: запись команд',
      text: 'Команды групп записываются у своих тьюторов. Игры пройдут в спортзале.',
      category: 'sport',
      publishedAt: ago(2),
      author: 'Пресс-служба',
    },
    {
      id: 'lp-3',
      title: 'Кинотайм по вечерам',
      text: 'Тьюторы планируют вечерние кинопросмотры для своих групп. Когда и где — смотрите в разделе «Активити».',
      category: 'dorm',
      publishedAt: ago(4),
      author: 'Пресс-служба',
    },
    {
      id: 'lp-4',
      title: 'Читальный зал снова открыт',
      text: 'После ремонта в читальном зале 40 рабочих мест, розетки у каждого стола и тихая зона.',
      category: 'study',
      publishedAt: ago(6),
      author: 'Пресс-служба',
    },
  ]
}
