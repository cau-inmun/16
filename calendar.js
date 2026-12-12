(() => {
  'use strict';

  // Treat Seoul dates as civil dates. UTC arithmetic keeps the same day in every browser time zone.
  const day = 86400000;
  const iso = d => d.toISOString().slice(0, 10);
  const parse = s => new Date(s + 'T00:00:00Z');
  const valid = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= '0001-01-01' &&
    !isNaN(+parse(s)) && iso(parse(s)) === s;
  const min = +parse('0001-01-01'), max = +parse('9999-12-31');
  const bounded = d => new Date(Math.max(min, Math.min(max, +d)));
  const month = d => iso(d).slice(0, 7);
  function moveMonth(d, count) {
    const result = new Date(+d);
    result.setUTCMonth(result.getUTCMonth() + count, 1);
    const end = new Date(+result);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    result.setUTCDate(Math.min(d.getUTCDate(), end.getUTCDate()));
    return bounded(result);
  }
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = 'uy-cal__' + cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(cls, text, label) {
    const b = el('button', cls, text);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
  }

  window.mountCalendar = function mountCalendar(container, {lang, today, events = [], selected, onSelect} = {}) {
    const en = /^en\b/i.test(lang || '');
    const t = (ko, english) => en ? english : ko;
    const locale = t('ko-KR', 'en-US');
    const fmt = options => new Intl.DateTimeFormat(locale, {timeZone: 'UTC', ...options});
    const titleFormat = fmt({year: 'numeric', month: 'long'});
    const labelFormat = fmt({year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'});
    const weekdayFormat = fmt({weekday: 'long'});
    const items = new Map();
    for (const event of events) {
      if (!valid(event.date)) continue;
      if (!items.has(event.date)) items.set(event.date, []);
      items.get(event.date).push(event.label || t('일정', 'Event'));
    }
    if (!valid(today)) today = iso(new Date(Date.now() + 9 * 3600000));
    let active = valid(selected) ? selected : '';
    let cursor = parse(active || today);
    const root = el('section');
    root.className = 'uy-cal';
    root.lang = t('ko', 'en');
    root.setAttribute('aria-label', t('일정 달력', 'Event calendar'));

    const bar = el('div', 'bar');
    const prev = button('arrow', '‹', t('이전 달', 'Previous month'));
    const next = button('arrow', '›', t('다음 달', 'Next month'));
    const heading = el('div', 'heading');
    heading.setAttribute('aria-live', 'polite');
    heading.setAttribute('aria-atomic', 'true');
    bar.append(prev, heading, next);

    const grid = el('table', 'grid');
    grid.setAttribute('role', 'grid');
    const weekdays = en ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : [...'일월화수목금토'];
    const header = grid.createTHead().insertRow();
    weekdays.forEach((name, i) => {
      const th = el('th', '', name);
      th.scope = 'col';
      th.abbr = weekdayFormat.format(new Date(Date.UTC(2023, 0, 1 + i)));
      header.append(th);
    });
    const body = grid.createTBody();

    const footer = el('div', 'footer');
    const now = button('action', t('오늘', 'Today'));
    const reset = button('action', t('전체 일정', 'All dates'));
    const legend = el('span', 'legend', t('일정 있음', 'Events'));
    footer.append(legend, now, reset);
    const status = el('span', 'sr');
    status.setAttribute('role', 'status');
    root.append(bar, grid, footer, status);

    function paint(focusDay) {
      const shown = month(cursor);
      const title = titleFormat.format(cursor);
      if (heading.textContent !== title) heading.textContent = title;
      grid.setAttribute('aria-label', title);
      prev.disabled = shown === '0001-01';
      next.disabled = shown === '9999-12';
      reset.setAttribute('aria-pressed', String(!active));
      now.setAttribute('aria-pressed', String(active === today));
      body.replaceChildren();
      const start = parse(shown + '-01');
      const end = new Date(+start);
      end.setUTCMonth(end.getUTCMonth() + 1, 0);
      const offset = start.getUTCDay(), last = end.getUTCDate();
      let row, target;
      for (let i = 0; i < Math.ceil((offset + last) / 7) * 7; i++) {
        if (!(i % 7)) row = body.insertRow();
        const cell = row.insertCell();
        const n = i + 1 - offset;
        if (n < 1 || n > last) {
          cell.setAttribute('aria-disabled', 'true');
          continue;
        }
        const date = new Date(+start + (n - 1) * day);
        const key = iso(date), titles = items.get(key);
        const label = labelFormat.format(date);
        const b = button('day', '', titles ? label + ', ' + titles.join(', ') : label);
        b.append(el('span', 'number', n));
        b.dataset.date = key;
        b.tabIndex = -1;
        if (n === cursor.getUTCDate()) {
          b.tabIndex = 0;
          target = b;
        }
        if (key === today) b.setAttribute('aria-current', 'date');
        if (titles) {
          b.title = titles.join('\n');
          b.classList.add('uy-cal__event');
        }
        cell.setAttribute('aria-selected', String(key === active));
        b.setAttribute('aria-pressed', String(key === active));
        cell.append(b);
      }
      if (focusDay) target.focus({preventScroll:true});
    }
    function select(key, focusDay) {
      if (key) cursor = parse(key);
      const changed = key !== active;
      active = key;
      paint(focusDay);
      status.textContent = key ? labelFormat.format(cursor) + t(' 선택됨', ' selected') : t('전체 일정', 'All dates');
      if (changed && typeof onSelect === 'function') onSelect(key);
    }
    prev.onclick = () => { cursor = moveMonth(cursor, -1); paint(false); };
    next.onclick = () => { cursor = moveMonth(cursor, 1); paint(false); };
    now.onclick = () => select(today, false);
    reset.onclick = () => select('', false);
    body.onclick = e => {
      const b = e.target.closest('button[data-date]');
      if (b) select(b.dataset.date, true);
    };
    body.onkeydown = e => {
      const b = e.target.closest('button[data-date]');
      if (!b || e.altKey || e.ctrlKey || e.metaKey) return;
      const date = parse(b.dataset.date);
      const offsets = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7,
        Home:-date.getUTCDay(), End:6-date.getUTCDay()};
      if (Object.prototype.hasOwnProperty.call(offsets, e.key)) {
        cursor = bounded(+date + offsets[e.key] * day);
      } else if (e.key === 'PageUp' || e.key === 'PageDown') {
        cursor = moveMonth(date, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1));
      } else return;
      e.preventDefault();
      paint(true);
    };
    paint(false);
    container.replaceChildren(root);
  };
})();
