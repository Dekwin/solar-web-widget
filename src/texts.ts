/** All interface texts, including those for screen readers. To add a language, add an entry: dates and numbers follow its code. */
export const solarTexts = {
  ru: {
    name: 'Солнечная станция',
    unit: 'кВт·ч', months: 'Месяцы', days: 'Дни', average: 'в среднем {n} в сутки', monthly: 'за месяц', daily: 'за день', change: '{n} к предыдущему месяцу',
    bestDay: 'Рекорд за день', total: 'Всего с {n}',
    earlier: 'Предыдущий месяц', later: 'Следующий месяц', chart: 'Выработка', output: 'Выработка за {n}',
    error: 'Не удалось загрузить данные станции.', retry: 'Повторить',
    early: 'Данные накапливаются. График появится, когда закончится первый месяц.',
    stale: 'Новые данные временно не поступают. Показаны последние полученные.',
  },
  en: {
    name: 'Solar power system',
    unit: 'kWh', months: 'Months', days: 'Days', average: '{n} per day on average', monthly: 'per month', daily: 'per day', change: '{n} from the previous month',
    bestDay: 'Daily record', total: 'Total since {n}',
    earlier: 'Previous month', later: 'Next month', chart: 'Solar generation', output: 'Generated: {n}',
    error: 'Could not load the station data.', retry: 'Try again',
    early: 'Data is being collected. The chart will appear when the first month ends.',
    stale: 'New data is temporarily unavailable. Showing the latest received.',
  },
  uk: {
    name: 'Сонячна станція',
    unit: 'кВт·год', months: 'Місяці', days: 'Дні', average: 'у середньому {n} на добу', monthly: 'за місяць', daily: 'за день', change: '{n} до попереднього місяця',
    bestDay: 'Рекорд за день', total: 'Усього з {n}',
    earlier: 'Попередній місяць', later: 'Наступний місяць', chart: 'Виробіток', output: 'Виробіток за {n}',
    error: 'Не вдалося завантажити дані станції.', retry: 'Повторити',
    early: 'Дані накопичуються. Графік з’явиться, коли закінчиться перший місяць.',
    stale: 'Нові дані тимчасово не надходять. Показано останні отримані.',
  },
};

export type SolarTexts = { [Key in keyof typeof solarTexts.en]: string };
