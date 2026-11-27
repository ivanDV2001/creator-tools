'use strict';

const calculator = (() => {
  const fields = Object.freeze({
    net: { label: 'Чистый доход в месяц, ₽', initial: 120000, min: 0, max: 1000000000 },
    expenses: { label: 'Расходы в месяц, ₽', initial: 15000, min: 0, max: 1000000000 },
    tax: { label: 'Налог с выручки, %', initial: 6, min: 0, max: 99.99 },
    billable: { label: 'Оплачиваемые часы в месяц', initial: 80, min: 0.01, max: 744 },
    editing: { label: 'Монтаж, ч', initial: 6, min: 0, max: 100000 },
    communication: { label: 'Коммуникации, ч', initial: 1, min: 0, max: 100000 },
    revisions: { label: 'Правки, ч', initial: 1, min: 0, max: 100000 },
    rush: { label: 'Наценка за срочность, %', initial: '', min: 0, max: 10000, optional: true }
  });

  const money = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2
  });
  const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

  function parse(raw, field) {
    const value = String(raw ?? '').trim();
    if (!value) return field.optional ? { value: 0 } : { error: 'Заполните поле.' };
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) {
      return { error: 'Введите число с точностью до двух знаков.' };
    }
    const parsed = Number(value.replace(',', '.'));
    if (parsed < field.min || parsed > field.max) {
      return { error: `Допустимо от ${number.format(field.min)} до ${number.format(field.max)}.` };
    }
    return { value: parsed };
  }

  function calculate(input) {
    const errors = {};
    const values = {};
    for (const [key, field] of Object.entries(fields)) {
      const parsed = parse(input[key], field);
      if (parsed.error) errors[key] = parsed.error;
      else values[key] = parsed.value;
    }
    if (Object.keys(errors).length) return { errors };

    const { net, expenses, tax, billable, editing, communication, revisions, rush } = values;
    const hours = Math.round((editing + communication + revisions) * 100) / 100;
    const revenue = (net + expenses) / (1 - tax / 100);
    const rate = revenue / billable;
    if (hours === 0) return { errors, projectError: 'Укажите время хотя бы на одну работу.', rate };

    const rawBase = rate * hours;
    const base = Math.round(rawBase);
    const total = Math.round(rawBase * (1 + rush / 100));
    if (!Number.isSafeInteger(total)) {
      return { errors, projectError: 'Сумма слишком велика для точного расчёта. Проверьте исходные данные.', rate };
    }
    return { errors, rate, hours, base, extra: total - base, total, values };
  }

  function estimate(result) {
    const { editing, communication, revisions, rush } = result.values;
    return [
      'Смета на монтаж',
      `Монтаж — ${number.format(editing)} ч`,
      `Коммуникации — ${number.format(communication)} ч`,
      `Правки — ${number.format(revisions)} ч`,
      `Всего — ${number.format(result.hours)} ч`,
      `Часовая ставка — ${money.format(result.rate)}/ч`,
      `Цена без срочности — ${money.format(result.base)}`,
      ...(rush ? [`Доплата за срочность (${number.format(rush)}%) — ${money.format(result.extra)}`] : []),
      `Итого — ${money.format(result.total)}`
    ].join('\n');
  }

  return { fields, calculate, estimate, money, number };
})();

if (typeof module !== 'undefined') module.exports = calculator;
