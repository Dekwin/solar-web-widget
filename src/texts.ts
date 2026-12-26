/** All interface texts, including those for screen readers. To add a language, add an entry: dates and numbers follow its code. */
export const solarTexts = {
  ru: {
    name: 'Солнечная станция',
    unit: 'кВт·ч', months: 'Месяцы', days: 'Дни', average: 'В среднем {n} кВт·ч в день', missing: 'Нет данных', whole: 'Показать весь месяц', monthly: 'за месяц', daily: 'за день', change: '{n} к предыдущему месяцу',
    bestDay: 'Рекорд за день', total: 'Всего с {n}',
    earlier: 'Предыдущий месяц', later: 'Следующий месяц', chart: 'Выработка', output: 'Выработка за {n}',
    error: 'Не удалось загрузить данные станции.', retry: 'Повторить',
    early: 'Данные накапливаются. График появится позже.',
    stale: 'Новые данные временно не поступают. Показаны последние полученные.',
  },
  en: {
    name: 'Solar power system',
    unit: 'kWh', months: 'Months', days: 'Days', average: '{n} kWh per day on average', missing: 'No data', whole: 'Show the whole month', monthly: 'per month', daily: 'per day', change: '{n} from the previous month',
    bestDay: 'Daily record', total: 'Total since {n}',
    earlier: 'Previous month', later: 'Next month', chart: 'Solar generation', output: 'Generated: {n}',
    error: 'Could not load the station data.', retry: 'Try again',
    early: 'Data is being collected. The chart will appear later.',
    stale: 'New data is temporarily unavailable. Showing the latest received.',
  },
  uk: {
    name: 'Сонячна станція',
    unit: 'кВт·год', months: 'Місяці', days: 'Дні', average: 'У середньому {n} кВт·год на день', missing: 'Немає даних', whole: 'Показати весь місяць', monthly: 'за місяць', daily: 'за день', change: '{n} до попереднього місяця',
    bestDay: 'Рекорд за день', total: 'Усього з {n}',
    earlier: 'Попередній місяць', later: 'Наступний місяць', chart: 'Виробіток', output: 'Виробіток за {n}',
    error: 'Не вдалося завантажити дані станції.', retry: 'Повторити',
    early: 'Дані накопичуються. Графік з’явиться пізніше.',
    stale: 'Нові дані тимчасово не надходять. Показано останні отримані.',
  },
};

export type SolarTexts = { [Key in keyof typeof solarTexts.en]: string };
