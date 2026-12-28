import { currentLocale } from '@/services/config'

/**
 * Demo data in Kazakh and English.
 * The mock data is written in Russian; this table translates it when the user switches the language,
 * so a demo in kz or en does not show Russian subjects, news or comments.
 * The real backend sends the text in the language of Accept-Language, so this is mock-only.
 */
type Pair = [kz: string, en: string]

const DICT: Record<string, Pair> = {
  // topics of lessons
  'Работа с API': ['API-мен жұмыс', 'Working with APIs'],
  'Реляционная модель': ['Реляциялық модель', 'Relational model'],
  'Запросы SQL': ['SQL сұраныстары', 'SQL queries'],
  'Связи и ключи': ['Байланыстар және кілттер', 'Keys and relationships'],
  'Пределы функций': ['Функция шектері', 'Limits of functions'],
  'Производные': ['Туындылар', 'Derivatives'],
  'Линейные уравнения': ['Сызықтық теңдеулер', 'Linear equations'],
  'Техническая лексика': ['Техникалық лексика', 'Technical vocabulary'],
  'Деловая переписка': ['Іскерлік хат алмасу', 'Business correspondence'],
  'Презентация': ['Таныстырылым', 'Presentation'],
  'Работа с текстом': ['Мәтінмен жұмыс', 'Text analysis'],
  'Профессиональная лексика': ['Кәсіби лексика', 'Professional vocabulary'],
  'Грамматика': ['Грамматика', 'Grammar'],
  'Письменная речь': ['Жазбаша сөйлеу', 'Written language'],
  'Файловая система': ['Файлдық жүйе', 'File systems'],
  'Управление процессами': ['Процестерді басқару', 'Process management'],
  'Оперативная память': ['Жедел жады', 'Memory management'],
  'Права доступа': ['Қолжетімділік құқықтары', 'Access permissions'],
  'Общая физическая подготовка': ['Жалпы дене дайындығы', 'General fitness'],
  'Командные упражнения': ['Командалық жаттығулар', 'Team exercises'],
  'Координация': ['Үйлесімділік', 'Coordination'],
  'Спортивные игры': ['Спорт ойындары', 'Sports games'],
  // homework
  'Сверстайте страницу каталога для телефона и компьютера. Приложите снимок экрана.': ['Каталог бетін телефон мен компьютерге арнап беттеңіз. Экран суретін тіркеңіз.', 'Lay out the catalogue page for phones and computers. Attach a screenshot.'],
  'Приведите таблицу заказов к третьей нормальной форме.': ['Тапсырыстар кестесін үшінші қалыпты формаға келтіріңіз.', 'Bring the orders table to the third normal form.'],
  'Опишите свой проект на английском, 150–200 слов.': ['Жобаңызды ағылшын тілінде сипаттаңыз, 150–200 сөз.', 'Describe your project in English, 150–200 words.'],
  'Решите задачи 12–18 из раздела «Определённый интеграл».': ['«Анықталған интеграл» бөлімінен 12–18 есептерді шығарыңыз.', 'Solve problems 12–18 of the chapter “Definite integral”.'],
  'Замените div на подходящие теги и объясните выбор.': ['div орнына лайықты тегтерді қойып, таңдауыңызды түсіндіріңіз.', 'Replace div with fitting tags and explain your choice.'],
  'Соберите список задач с добавлением и удалением.': ['Қосу және жою мүмкіндігі бар тапсырмалар тізімін жасаңыз.', 'Build a to-do list with adding and removing.'],
  'Адаптивная вёрстка': ['Бейімделетін беттеу', 'Responsive layout'],
  Нормализация: ['Нормалау', 'Normalisation'],
  'Описание проекта': ['Жобаны сипаттау', 'Project description'],
  Интегралы: ['Интегралдар', 'Integrals'],
  'Семантическая разметка': ['Семантикалық белгілеу', 'Semantic markup'],
  'Компоненты и состояние': ['Компоненттер мен күй', 'Components and state'],
  'Заменила div на header, nav, main и article: так страницу понимают поиск и программы чтения с экрана.': ['div орнына header, nav, main және article қойдым: іздеу мен экранды оқитын бағдарламалар бетті солай түсінеді.', 'I replaced div with header, nav, main and article: search engines and screen readers understand the page this way.'],
  'Хорошо. Добавьте подписи к картинкам.': ['Жақсы. Суреттерге сипаттама қосыңыз.', 'Good. Add descriptions to the images.'],
  'Готово: на телефоне карточки в один столбец, на компьютере в три.': ['Дайын: телефонда карточкалар бір бағанда, компьютерде үш бағанда.', 'Done: one column of cards on a phone, three on a computer.'],
  'Сделано на сетке, меню сворачивается на узком экране.': ['Торда жасалды, тар экранда мәзір жиналады.', 'Made with a grid; the menu folds on a narrow screen.'],
  'Список работает, удаление по кнопке.': ['Тізім жұмыс істейді, жою түймемен.', 'The list works, a button removes an item.'],
  // services of the college
  'Системный администратор': ['Жүйелік әкімші', 'System administrator'],
  Родитель: ['Ата-ана', 'Parent'],
  Абитуриент: ['Талапкер', 'Applicant'],
  'Приёмная комиссия': ['Қабылдау комиссиясы', 'Admissions office'],
  'Руководитель хозчасти': ['Шаруашылық бөлімінің жетекшісі', 'Head of facilities'],
  Бухгалтер: ['Бухгалтер', 'Accountant'],
  Психолог: ['Психолог', 'Psychologist'],
  Медработник: ['Медицина қызметкері', 'Medical worker'],
  Библиотекарь: ['Кітапханашы', 'Librarian'],
  Директор: ['Директор', 'Director'],
  'Завуч по учебной работе': ['Оқу ісінің меңгерушісі', 'Deputy director for studies'],
  Казахстан: ['Қазақстан', 'Kazakhstan'],
  Школа: ['Мектеп', 'School'],
  'Не указано': ['Көрсетілмеген', 'Not given'],
  'Общежитие, декабрь': ['Жатақхана, желтоқсан', 'Dormitory, December'],
  'Обучение, 1 семестр': ['Оқу ақысы, 1 семестр', 'Tuition, semester 1'],
  'Обучение, 2 семестр': ['Оқу ақысы, 2 семестр', 'Tuition, semester 2'],
  'День рождения бабушки': ['Әжемнің туған күні', 'Grandmother’s birthday'],
  'Семейные обстоятельства': ['Отбасы жағдайы', 'Family matters'],
  'Поездка домой': ['Үйге бару', 'A trip home'],
  'Приём у врача': ['Дәрігер қабылдауы', 'Doctor’s appointment'],
  'Не работает проектор, третий день пары идут без экрана.': ['Проектор істемейді, үшінші күн сабақ экрансыз өтіп жатыр.', 'The projector is broken: three days of lessons without a screen.'],
  'Можно ли перенести вечернюю активность в спортивный зал?': ['Кешкі іс-шараны спорт залына ауыстыруға бола ма?', 'Can we move the evening activity to the gym?'],
  'Где можно получить запасной ключ от комнаты?': ['Бөлменің қосалқы кілтін қайдан алуға болады?', 'Where can I get a spare room key?'],
  'Не работает проектор': ['Проектор істемейді', 'The projector is broken'],
  'Можно ли пересдать рубежный контроль по математике?': ['Математикадан аралық бақылауды қайта тапсыруға бола ма?', 'Can I retake the maths midterm?'],
  'Да, подойдите к преподавателю до конца недели.': ['Иә, апта соңына дейін оқытушыға барыңыз.', 'Yes, see the teacher before the end of the week.'],
  'Сломан замок двери': ['Есік құлпы сынған', 'Broken door lock'],
  'Нужен HDMI-кабель': ['HDMI кабелі керек', 'An HDMI cable is needed'],
  'Не работает кондиционер': ['Кондиционер істемейді', 'The air conditioner is broken'],
  'Настроить Wi-Fi': ['Wi-Fi баптау', 'Set up Wi-Fi'],
  'Заменить лампы': ['Шамдарды ауыстыру', 'Replace the lamps'],
  'Дверь не закрывается на ключ.': ['Есік кілтпен жабылмайды.', 'The door does not lock.'],
  'По месту требования': ['Талап етілген жерге', 'Where required'],
  'Приложите фото 3×4': ['3×4 фото тіркеңіз', 'Attach a 3×4 photo'],
  'Чистый код': ['Таза код', 'Clean Code'],
  Алгоритмы: ['Алгоритмдер', 'Algorithms'],
  Учебник: ['Оқулық', 'Textbook'],
  'Учебное пособие': ['Оқу құралы', 'Study guide'],
  'Р. Мартин': ['Р. Мартин', 'R. Martin'],
  'Демонстрационная запись. Настоящих сведений здесь нет.': ['Демонстрациялық жазба. Мұнда нақты мәлімет жоқ.', 'A demonstration record. There is no real information here.'],
  Командировка: ['Іссапар', 'Business trip'],
  'Репетиция концерта': ['Концерт дайындығы', 'Concert rehearsal'],
  Хор: ['Хор', 'Choir'],
  'Пропуски больше 15%': ['15%-дан артық босату', 'Absences above 15%'],
  'Отстающие студенты': ['Үлгермейтін студенттер', 'Students falling behind'],
  'Должники по оплате': ['Төлем бойынша қарызы барлар', 'Payments due'],
  'Заявки старше недели': ['Бір аптадан асқан өтінімдер', 'Requests older than a week'],

  // groups and staff
  'Информационные технологии': ['Ақпараттық технологиялар', 'Information technology'],
  'Учёт и аудит': ['Есеп және аудит', 'Accounting and audit'],
  Преподаватель: ['Оқытушы', 'Teacher'],
  'Заместитель директора по учебной работе': ['Оқу ісі жөніндегі директор орынбасары', 'Deputy director for academic affairs'],

  // subjects
  'Веб-программирование': ['Веб-бағдарламалау', 'Web programming'],
  'Базы данных': ['Деректер қоры', 'Databases'],
  'Алгоритмы и структуры данных': ['Алгоритмдер және деректер құрылымдары', 'Algorithms and data structures'],
  '1С: Бухгалтерия': ['1С: Бухгалтерия', '1C: Accounting'],
  'Высшая математика': ['Жоғары математика', 'Higher mathematics'],
  'Профессиональный английский': ['Кәсіби ағылшын тілі', 'Professional English'],
  'Казахский язык': ['Қазақ тілі', 'Kazakh language'],
  'Операционные системы': ['Операциялық жүйелер', 'Operating systems'],
  'Физическая культура': ['Дене шынықтыру', 'Physical education'],
  'Бухгалтерский учёт': ['Бухгалтерлік есеп', 'Accounting'],
  Аудит: ['Аудит', 'Audit'],
  'Налоги и налогообложение': ['Салықтар және салық салу', 'Taxes and taxation'],
  'Экономика организации': ['Ұйым экономикасы', 'Business economics'],

  // timetable
  Спортзал: ['Спортзал', 'Gym'],
  'Замена преподавателя': ['Оқытушы ауыстырылды', 'Substitute teacher'],
  'Перенос в другую аудиторию': ['Басқа аудиторияға ауыстырылды', 'Moved to another room'],

  // grades and attendance
  'Работа на занятии': ['Сабақтағы жұмыс', 'Class work'],
  Тест: ['Тест', 'Quiz'],
  'Лабораторная работа': ['Зертханалық жұмыс', 'Lab work'],
  Проект: ['Жоба', 'Project'],
  'Рубежный контроль': ['Аралық бақылау', 'Midterm'],
  Экзамен: ['Емтихан', 'Exam'],
  'Домашнее задание': ['Үй тапсырмасы', 'Homework'],
  'Отличная работа, всё выполнено полностью.': ['Өте жақсы жұмыс, бәрі толық орындалған.', 'Excellent work, everything is done.'],
  'Нужно доработать и пересдать до конца месяца.': [
    'Жұмысты толықтырып, ай соңына дейін қайта тапсыру керек.',
    'Needs more work: resubmit by the end of the month.',
  ],
  Справка: ['Анықтама', 'Medical note'],
  'Опоздание 10 мин': ['10 минут кешікті', '10 min late'],

  // announcements
  'Изменение графика промежуточной аттестации': ['Аралық аттестация кестесі өзгерді', 'Change to the midterm exam schedule'],
  'Зимняя сессия для 2–3 курсов начинается на неделю позже. Обновлённое расписание экзаменов доступно в разделе «Расписание».': [
    '2–3 курстардың қысқы сессиясы бір аптаға кейін басталады. Емтихандардың жаңартылған кестесі «Кесте» бөлімінде.',
    'The winter session for years 2–3 starts a week later. The updated exam timetable is in the Schedule section.',
  ],
  'Уважаемые студенты! В связи с корректировкой учебного плана зимняя промежуточная аттестация для 2–3 курсов переносится на одну неделю. Обновлённое расписание экзаменов уже доступно в разделе «Расписание». Консультации проводятся по прежнему графику. По вопросам обращайтесь к кураторам групп.':
    [
      'Құрметті студенттер! Оқу жоспары түзетілуіне байланысты 2–3 курстардың қысқы аралық аттестациясы бір аптаға шегеріледі. Емтихандардың жаңартылған кестесі «Кесте» бөлімінде. Консультациялар бұрынғы кесте бойынша өтеді. Сұрақтар бойынша топ кураторларына жүгініңіз.',
      'Dear students! Because the curriculum was adjusted, the winter midterm exams for years 2–3 move one week later. The updated exam timetable is already in the Schedule section. Consultations keep their usual times. Ask your group curator if you have questions.',
    ],
  'Открыта регистрация на хакатон JIHC Code Week': [
    'JIHC Code Week хакатонына тіркеу ашылды',
    'Registration for the JIHC Code Week hackathon is open',
  ],
  'Команды по 3–4 человека, 48 часов, задачи от преподавателей IT-отделения. Регистрация до конца недели.': [
    '3–4 адамнан тұратын командалар, 48 сағат, тапсырмалар IT бөлімінің оқытушыларынан. Тіркеу апта соңына дейін.',
    'Teams of 3–4, 48 hours, tasks from the IT department teachers. Registration closes at the end of the week.',
  ],
  'Приглашаем студентов всех курсов принять участие во внутреннем хакатоне JIHC Code Week. Формат: команды по 3–4 человека, 48 часов работы над задачами от преподавателей IT-отделения. Регистрация открыта до конца недели у кураторов групп.':
    [
      'Барлық курс студенттерін JIHC Code Week ішкі хакатонына шақырамыз. Форматы: 3–4 адамнан тұратын командалар, IT бөлімі оқытушыларының тапсырмаларымен 48 сағат жұмыс. Тіркеу апта соңына дейін топ кураторларында ашық.',
      'Students of all years are invited to the internal JIHC Code Week hackathon. Format: teams of 3–4, 48 hours on tasks set by the IT department teachers. Sign up with your group curator by the end of the week.',
    ],
  '3F-1: перенос лабораторной по базам данных': ['3F-1: деректер қоры зертханалық жұмысы ауыстырылды', '3F-1: databases lab moved'],
  'Лабораторная работа №6 переносится на среду, аудитория Лаб. 3. Подготовьте ER-диаграммы заранее.': [
    '№6 зертханалық жұмыс сәрсенбіге ауыстырылды, Зертх. 3 аудиториясы. ER-диаграммаларды алдын ала дайындаңыз.',
    'Lab work No. 6 moves to Wednesday, room Lab 3. Prepare your ER diagrams in advance.',
  ],
  'Лабораторная работа №6 по дисциплине «Базы данных» переносится на среду, 4 пара, аудитория Лаб. 3. Подготовьте ER-диаграммы по варианту заранее — они понадобятся в начале занятия.':
    [
      '«Деректер қоры» пәні бойынша №6 зертханалық жұмыс сәрсенбіге, 4-сабаққа, Зертх. 3 аудиториясына ауыстырылды. Нұсқаңыз бойынша ER-диаграммаларды алдын ала дайындаңыз — олар сабақтың басында керек болады.',
      'Lab work No. 6 in Databases moves to Wednesday, period 4, room Lab 3. Prepare the ER diagrams for your variant in advance: you will need them at the start of the class.',
    ],
  'Обновлён читальный зал библиотеки': ['Кітапхананың оқу залы жаңартылды', 'The library reading room has reopened'],
  'После ремонта читальный зал снова открыт: 40 рабочих мест, розетки у каждого стола и тихая зона.': [
    'Жөндеуден кейін оқу залы қайта ашылды: 40 жұмыс орны, әр үстелде розетка және тыныш аймақ.',
    'After repairs the reading room is open again: 40 seats, a socket at every desk and a quiet zone.',
  ],
  'После ремонта читальный зал библиотеки снова работает. Доступно 40 рабочих мест, розетки у каждого стола и отдельная тихая зона для самостоятельной подготовки. Режим работы: будни с 9:00 до 18:00.':
    [
      'Жөндеуден кейін кітапхананың оқу залы қайта жұмыс істейді. 40 жұмыс орны, әр үстелде розетка және өз бетінше дайындалуға арналған бөлек тыныш аймақ бар. Жұмыс уақыты: жұмыс күндері 9:00-ден 18:00-ге дейін.',
      'After repairs the library reading room is working again. There are 40 seats, a socket at every desk and a separate quiet zone for self-study. Open on weekdays from 9:00 to 18:00.',
    ],
  'Консультации перед сессией': ['Сессия алдындағы консультациялар', 'Consultations before the session'],
  'Преподаватели публикуют график консультаций по дисциплинам. Проверьте расписание своей группы.': [
    'Оқытушылар пәндер бойынша консультация кестесін жариялайды. Тобыңыздың кестесін тексеріңіз.',
    'Teachers are publishing the consultation times for each subject. Check your group’s timetable.',
  ],
  'Преподаватели опубликовали график консультаций перед сессией. Расписание консультаций отображается в разделе «Расписание» с пометкой «Консультация».':
    [
      'Оқытушылар сессия алдындағы консультация кестесін жариялады. Консультациялар «Кесте» бөлімінде «Консультация» белгісімен көрсетіледі.',
      'Teachers have published the consultation times before the session. Consultations appear in the Schedule section marked «Consultation».',
    ],
  'Дни открытых дверей для абитуриентов': ['Талапкерлерге арналған ашық есік күндері', 'Open days for applicants'],
  'Студенты-волонтёры могут записаться в команду встречи гостей у своих кураторов.': [
    'Ерікті студенттер қонақтарды қарсы алу командасына кураторларында жазыла алады.',
    'Student volunteers can join the welcome team through their curators.',
  ],
  'Колледж проводит дни открытых дверей для абитуриентов. Студенты, желающие стать волонтёрами и провести экскурсии по лабораториям, могут записаться у кураторов.':
    [
      'Колледж талапкерлерге арналған ашық есік күндерін өткізеді. Ерікті болып, зертханаларға экскурсия жүргізгісі келетін студенттер кураторларында жазыла алады.',
      'The college holds open days for applicants. Students who want to volunteer and show guests around the labs can sign up with their curators.',
    ],
  'Учебная часть': ['Оқу бөлімі', 'Academic office'],
  'Все студенты': ['Барлық студенттер', 'All students'],
  'IT-отделение': ['IT бөлімі', 'IT department'],
  'Пресс-служба': ['Баспасөз қызметі', 'Press office'],
  Все: ['Барлығы', 'Everyone'],
  Вы: ['Сіз', 'You'],
  Демо: ['Демо', 'Demo'],

  // events
  'Хакатон JIHC Code Week': ['JIHC Code Week хакатоны', 'JIHC Code Week hackathon'],
  'Коворкинг, 2 этаж': ['Коворкинг, 2-қабат', 'Coworking, 2nd floor'],
  'Встреча с IT-компаниями региона': ['Өңірдің IT-компанияларымен кездесу', 'Meeting with IT companies of the region'],
  'Актовый зал': ['Мәжіліс залы', 'Assembly hall'],
  'Новогодний концерт': ['Жаңа жылдық концерт', 'New Year concert'],
  'Турнир по волейболу': ['Волейболдан турнир', 'Volleyball tournament'],

  // notifications
  'Новая оценка': ['Жаңа баға', 'New grade'],
  'Веб-программирование — 92/100, лабораторная №7': ['Веб-бағдарламалау — 92/100, №7 зертханалық', 'Web programming — 92/100, lab No. 7'],
  'Замена в расписании': ['Кестеде ауыстыру', 'Timetable change'],
  'Базы данных, ср, 4 пара — Ахметов Б.К.': ['Деректер қоры, ср, 4-сабақ — Ахметов Б.К.', 'Databases, Wed, period 4 — Akhmetov B.K.'],
  'Отмечено опоздание': ['Кешігу белгіленді', 'Marked late'],
  'Высшая математика, 3 пара': ['Жоғары математика, 3-сабақ', 'Higher mathematics, period 3'],

  // spaces and the evening plan
  'Футбольное поле': ['Футбол алаңы', 'Football field'],
  'Тапчан за колледжем': ['Колледж артындағы тапшан', 'Tapchan behind the college'],
  'Тапчан перед колледжем': ['Колледж алдындағы тапшан', 'Tapchan in front of the college'],
  Мангальная: ['Мангал алаңы', 'Barbecue area'],
  'Кофе-зона': ['Кофе аймағы', 'Coffee area'],
  'Знакомство первокурсников со вторым курсом': ['Бірінші курстардың екінші курспен танысуы', 'First-years meet the second year'],
  'Каждый приносит что-то к чаю': ['Әркім шайға бірдеңе әкеледі', 'Everyone brings something for tea'],
  'Подготовка к контрольной по алгоритмам': ['Алгоритмдер бойынша бақылау жұмысына дайындық', 'Getting ready for the algorithms test'],
  'Снэки берём с собой': ['Снектерді өзімізбен аламыз', 'Bring your own snacks'],
  // JIHC Life
  'КТК: пять команд группы A': ['КТК: А тобының бес командасы', 'KTK: the five teams of Group A'],
  'Red Flag, Cachback, Madagascar, Kharizma v Kredit и 6 Qaraqshy снялись для афиши. Их игру назначили на 24 ноября, 19:30.': ['Red Flag, Cachback, Madagascar, Kharizma v Kredit және 6 Qaraqshy афишаға түсті. Олардың ойыны 24 қараша, сағат 19:30-ға белгіленді.', 'Red Flag, Cachback, Madagascar, Kharizma v Kredit and 6 Qaraqshy posed for the poster. Their game was set for November 24 at 19:30.'],
  'КТК открывает сезон': ['КТК маусымашары', 'KTK season opener'],
  'В фотоальбоме JIHC Life — команды первой игры сезона. За кого болеешь?': ['JIHC Life фотоальбомында маусымның алғашқы ойынына қатысатын командалар бар. Кімге жанкүйерсің?', 'Meet the teams in the JIHC Life photo album for the season opener. Who are you rooting for?'],
  'На 27 сентября ReadX запланировал встречу на аллее Жастар в Таразе. В программе две сессии чтения на свежем воздухе и перерыв для знакомства.': ['ReadX 27 қыркүйекте Тараздағы Жастар аллеясында кездесу өткізуді жоспарлады. Бағдарламада ашық аспан астында екі рет кітап оқу және танысуға арналған үзіліс бар.', 'ReadX scheduled two outdoor reading sessions with a break to meet fellow readers on September 27 at Zhastar Alley in Taraz.'],
  'JIHC Life и JIHC Boys пригласили студентов на осенний футбольный турнир. В анонсе организаторы обещали ещё и плов.': ['JIHC Life пен JIHC Boys студенттерді күзгі футбол турниріне шақырды. Ұйымдастырушылар палау да болатынын хабарлады.', 'JIHC Life and JIHC Boys invited students to the autumn football tournament and promised a serving of plov too.'],
  'КТК · Восемь команд на сцене': ['КТК · Сахнада сегіз команда', 'KTK · Eight teams on stage'],
  'Сезон КТК открыли восемь команд. Для третьекурсников это была последняя игра на сцене колледжа.': ['КТК маусымын сегіз команда ашты. Үшінші курс студенттері үшін бұл колледж сахнасындағы соңғы ойын болды.', 'Eight teams opened the KTK season. For third-year students, it was their final game on the college stage.'],
  'На ярмарке клубов студенты выбирали занятия после пар — от волейбола и японского языка до разработки игр и стартапов.': ['Клубтар жәрмеңкесінде студенттер волейбол мен жапон тілінен бастап ойын әзірлеу мен стартаптарға дейін түрлі бағыттармен танысты.', 'At the club fair, students explored activities from volleyball and Japanese to game development and startups.'],
  'Вечер в общежитии': ['Жатақханадағы кеш', 'Evening at the dorm'],
  'Проверь план вечерних активностей своей группы. Тьютор сообщает о занятиях и бронирует помещения.': ['Өз тобыңның кешкі іс-шаралар жоспарын тексер. Тьютор сабақтар туралы хабарлайды және бөлмелерді брондайды.', 'Check your group’s evening activity plan. Your tutor shares updates and books rooms.'],
  'Свободные помещения': ['Бос бөлмелер', 'Available spaces'],
  'В разделе «Помещения» можно посмотреть доступные комнаты и площадки. Если хочешь провести активити, обратись к тьютору.': ['«Бөлмелер» бөлімінен бос бөлмелер мен алаңдарды көре аласың. Іс-шара өткізгің келсе, тьюторға хабарлас.', 'Check available rooms and grounds in Spaces. Ask your tutor if you want to organize an activity.'],
  'Каким будет следующий киновечер?': ['Келесі кино кешінде не көреміз?', 'What should we watch at the next movie night?'],
  'Студсовет собирает предложения для киновечера. Принеси на встречу название фильма и пару слов о том, почему его стоит посмотреть вместе.': ['Студенттік кеңес кино кешіне ұсыныстар жинауда. Кездесуге фильм атауын және оны бірге көруге неге тұратынын айтып кел.', 'The student council is collecting movie night ideas. Bring a film title to the meeting and tell us why we should watch it together.'],
  'От первой строчки кода до работающего проекта': ['Алғашқы код жолынан жұмыс істейтін жобаға дейін', 'From the first line of code to a working project'],
  'Команда студентов показала свой первый прототип на встрече разработчиков. Теперь ребята собирают отзывы и готовят следующую версию.': ['Студенттер тобы әзірлеушілер кездесуінде алғашқы прототипін көрсетті. Енді олар пікір жинап, келесі нұсқасын дайындауда.', 'A student team presented their first prototype at a developer meetup. They are collecting feedback for the next version.'],
  'Готовимся к новогоднему концерту': ['Жаңа жылдық концертке дайындалып жатырмыз', 'Getting ready for the New Year concert'],
  'Репетиции идут в актовом зале. Кто хочет выступить с номером, подойдите к организаторам концерта.': [
    'Дайындық мәжіліс залында өтіп жатыр. Нөмірмен өнер көрсеткісі келетіндер концерт ұйымдастырушыларына келіңіз.',
    'Rehearsals are on in the assembly hall. If you want to perform, talk to the concert organisers.',
  ],
  'Турнир по волейболу: запись команд': ['Волейболдан турнир: командаларды тіркеу', 'Volleyball tournament: team sign-up'],
  'Команды групп записываются у своих тьюторов. Игры пройдут в спортзале.': [
    'Топ командалары өз тьюторларында тіркеледі. Ойындар спортзалда өтеді.',
    'Group teams sign up with their tutors. The games will be in the gym.',
  ],
  'Кинотайм по вечерам': ['Кешкі кинотайм', 'Movie nights'],
  'Тьюторы планируют вечерние кинопросмотры для своих групп. Когда и где — смотрите в разделе «Активити».': [
    'Тьюторлар өз топтарына кешкі кино көруді жоспарлайды. Қашан және қайда екенін «Белсенділік» бөлімінен қараңыз.',
    'Tutors plan movie evenings for their groups. See when and where in the Activities section.',
  ],
  'Читальный зал снова открыт': ['Оқу залы қайта ашылды', 'The reading room is open again'],
  'После ремонта в читальном зале 40 рабочих мест, розетки у каждого стола и тихая зона.': [
    'Жөндеуден кейін оқу залында 40 жұмыс орны, әр үстелде розетка және тыныш аймақ бар.',
    'After repairs the reading room has 40 seats, a socket at every desk and a quiet zone.',
  ],
}

/** Strings with a number inside */
const RULES: [RegExp, (m: RegExpMatchArray, kz: boolean) => string][] = [
  [/^Тараз, ул\. (Демонстрационная|Примерная), (\d+)$/, (m, kz) => (kz ? `Тараз, ${m[1] === 'Примерная' ? 'Үлгі' : 'Демо'} көшесі, ${m[2]}` : `Taraz, ${m[1] === 'Примерная' ? 'Sample' : 'Demo'} St, ${m[2]}`)],
  [/^(\S+ \S\.): (.+)$/, (m, kz) => (kz ? `${m[1]}: ${word(m[2], 0)}` : `${toLatin(m[1])}: ${word(m[2], 1)}`)],
  [/^Лаб\. (\d+)$/, (m, kz) => (kz ? `Зертх. ${m[1]}` : `Lab ${m[1]}`)],
  [/^(\d+) нед\.$/, (m, kz) => (kz ? `${m[1]} апта` : `Wk ${m[1]}`)],
  [/^(\d{4}–\d{4}), (I+) семестр$/, (m, kz) => (kz ? `${m[1]}, ${m[2]} семестр` : `${m[1]}, semester ${m[2]}`)],
  [/^(.+) №(\d+)$/, (m, kz) => (kz ? `№${m[2]} ${word(m[1], 0).toLowerCase()}` : `${word(m[1], 1)} No. ${m[2]}`)],
]

const word = (ru: string, i: 0 | 1) => DICT[ru]?.[i] ?? ru

/** People's names stay as they are in Kazakh and are written in Latin letters in English */
const NAME_KEYS = new Set([
  'name',
  'fullName',
  'firstName',
  'lastName',
  'middleName',
  'teacher',
  'originalTeacher',
  'bookedBy',
  'plannedBy',
  'tutor',
  'curator',
  'studentName',
  'author',
  'authorName',
  'actorName',
  'byName',
  'recordedBy',
  'createdBy',
  'confirmedBy',
  'assignee',
  'responsible',
  'deputy',
  'parentName',
  'children',
])

const LATIN: Record<string, string> = {
  а: 'a',
  ә: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ғ: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  і: 'i',
  й: 'y',
  к: 'k',
  қ: 'q',
  л: 'l',
  м: 'm',
  н: 'n',
  ң: 'n',
  о: 'o',
  ө: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ұ: 'u',
  ү: 'u',
  ф: 'f',
  х: 'kh',
  һ: 'h',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
}

export function toLatin(s: string) {
  return s.replace(/[\u0400-\u04FF]/g, (ch) => {
    const low = ch.toLowerCase()
    const out = LATIN[low] ?? ch
    return ch === low ? out : out.charAt(0).toUpperCase() + out.slice(1)
  })
}

const CYRILLIC = /[\u0400-\u04FF]/

/** One demo string in the given language */
export function translateDemo(s: string, locale: 'kz' | 'en', key?: string): string {
  if (!CYRILLIC.test(s)) return s
  const i = locale === 'kz' ? 0 : 1
  const hit = DICT[s]
  if (hit) return hit[i]
  for (const [re, f] of RULES) {
    const m = s.match(re)
    if (m) return f(m, locale === 'kz')
  }
  // a person (Ахметова А.) or a combined label (Жумабеков Е. · 3F-1) in English
  if (locale === 'en' && key && NAME_KEYS.has(key)) return toLatin(s)
  // a name with an initial inside a sentence that is already in English
  return locale === 'en' ? s.replace(/[\u0400-\u04FF]+ [\u0400-\u04FF]\./g, toLatin) : s
}

function deep(v: unknown, locale: 'kz' | 'en', key?: string): unknown {
  if (typeof v === 'string') {
    const out = translateDemo(v, locale, key)
    if (out !== v) originals.set(out, v)
    return out
  }
  if (Array.isArray(v)) return v.map((x) => deep(x, locale, key))
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, locale, k)]))
  }
  return v
}

/** what the screens were given, back to the stored Russian: a room picked as «Lab 2» is saved as «Лаб. 2» */
const originals = new Map<string, string>()
export function demoOriginal<T>(v: T): T {
  if (currentLocale() === 'ru') return v
  if (typeof v === 'string') return (originals.get(v) ?? v) as T
  if (Array.isArray(v)) return v.map(demoOriginal) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, demoOriginal(x)])) as T
  return v
}

/** Demo data of a mock call in the current language (Russian stays untouched) */
export function localizeDemo<T>(v: T): T {
  const locale = currentLocale()
  return locale === 'ru' ? v : (deep(v, locale) as T)
}

/** Wraps a mock service so every answer comes in the current language, as the real API will send it */
export function withDemoLanguage<S extends object>(service: S): S {
  return new Proxy(service, {
    get(target, prop, receiver) {
      const fn = Reflect.get(target, prop, receiver)
      if (typeof fn !== 'function') return fn
      return (...args: unknown[]) => {
        const r = fn.apply(target, args)
        return r instanceof Promise ? r.then(localizeDemo) : localizeDemo(r)
      }
    },
  })
}

