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
  const kinds = ['council', 'holiday', 'academic'];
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
    if (cls) node.className = cls.split(' ').map(c => 'uy-cal__' + c).join(' ');
    if (text != null) node.textContent = text;
    return node;
  }
  function button(cls, text, label) {
    const b = el('button', cls, text);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
  }
  // Council events take the top lanes so that academic dates never push them out of sight.
  function lanes(segments) {
    const rows = [];
    segments.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || a.first - b.first || b.last - a.last);
    for (const s of segments) {
      s.lane = rows.findIndex(row => row.every(x => x.last < s.first || x.first > s.last));
      if (s.lane < 0) s.lane = rows.push([]) - 1;
      rows[s.lane].push(s);
    }
    return rows.length;
  }

  // entries: [{from, to, kind: 'council' | 'academic' | 'holiday', label, short}], dates as YYYY-MM-DD.
  // onChange receives {month, day} on mount and whenever the visible month or selected day changes.
  window.mountCalendar = function mountCalendar(container, {lang, today, entries = [], selected, onChange} = {}) {
    const en = /^en\b/i.test(lang || '');
    const t = (ko, english) => en ? english : ko;
    const locale = t('ko-KR', 'en-US');
    const fmt = options => new Intl.DateTimeFormat(locale, {timeZone: 'UTC', ...options});
    const titleFormat = fmt({year: 'numeric', month: 'long'});
    const labelFormat = fmt({year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'});
    const weekdayFormat = fmt({weekday: 'long'});
    const kindNames = {council: t('사업', 'Council'), academic: t('학사', 'Academic'), holiday: t('공휴일', 'Holiday')};
    const items = entries.filter(e => valid(e.from) && valid(e.to) && e.from <= e.to && kinds.includes(e.kind));
    if (!valid(today)) today = iso(new Date(Date.now() + 9 * 3600000));
    let active = valid(selected) ? selected : '';
    let cursor = parse(active || today);
    let reported = '';
    const root = el('section');
    root.className = 'uy-cal';
    root.lang = t('ko', 'en');
    root.setAttribute('aria-label', t('일정 달력', 'Event calendar'));

    const bar = el('div', 'bar');
    const mover = el('div', 'mover');
    const prev = button('arrow', '‹', t('이전 달', 'Previous month'));
    const next = button('arrow', '›', t('다음 달', 'Next month'));
    const heading = el('div', 'heading');
    heading.setAttribute('aria-live', 'polite');
    heading.setAttribute('aria-atomic', 'true');
    mover.append(prev, heading, next);
    const legend = el('div', 'legend');
    for (const kind of ['council', 'academic', 'holiday']) legend.append(el('span', 'key ' + kind, kindNames[kind]));
    const actions = el('div', 'actions');
    const now = button('action', t('오늘', 'Today'));
    const reset = button('action', t('이달 전체', 'Whole month'));
    actions.append(now, reset);
    bar.append(legend, mover, actions);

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
    const status = el('span', 'sr');
    status.setAttribute('role', 'status');
    root.append(bar, grid, status);

    const on = key => items.filter(e => e.from <= key && key <= e.to);

    function paint(focusDay) {
      const shown = month(cursor);
      if (active && active.slice(0, 7) !== shown) active = '';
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
      const keyOf = n => iso(new Date(+start + (n - 1) * day));
      let target;
      for (let week = 0; week < Math.ceil((offset + last) / 7); week++) {
        const row = body.insertRow();
        const cells = [];
        for (let i = 0; i < 7; i++) {
          const cell = row.insertCell();
          const n = week * 7 + i + 1 - offset;
          cells.push(cell);
          if (n < 1 || n > last) {
            cell.setAttribute('aria-disabled', 'true');
            continue;
          }
          const key = keyOf(n), found = on(key);
          const names = found.map(e => kindNames[e.kind] + ': ' + e.label);
          const b = button('day', '', [labelFormat.format(parse(key)), ...names].join(', '));
          b.append(el('span', 'number', n));
          const present = ['council', 'academic', 'holiday'].filter(k => found.some(e => e.kind === k));
          if (present.length) {
            const dots = el('span', 'dots');
            for (const k of present) dots.append(el('i', k));
            b.append(dots);
            b.title = names.join('\n');
          }
          if (present.includes('holiday')) b.classList.add('uy-cal__off');
          b.dataset.date = key;
          b.tabIndex = -1;
          if (n === cursor.getUTCDate()) {
            b.tabIndex = 0;
            target = b;
          }
          if (key === today) b.setAttribute('aria-current', 'date');
          cell.setAttribute('aria-selected', String(key === active));
          b.setAttribute('aria-pressed', String(key === active));
          cell.append(b);
        }
        // The bars repeat what each day button already announces, so they stay out of the accessibility tree.
        const from = Math.max(0, offset - week * 7), to = Math.min(6, offset + last - 1 - week * 7);
        const left = keyOf(week * 7 + from + 1 - offset), right = keyOf(week * 7 + to + 1 - offset);
        const segments = items.filter(e => e.from <= right && e.to >= left).map(e => ({
          ...e,
          first: e.from < left ? from : parse(e.from).getUTCDay(),
          last: e.to > right ? to : parse(e.to).getUTCDay(),
          before: e.from < left, after: e.to > right
        }));
        row.style.setProperty('--lanes', lanes(segments));
        for (const s of segments) {
          const strip = el('span', 'strip ' + s.kind + (s.before ? ' before' : '') + (s.after ? ' after' : ''), s.short || s.label);
          strip.setAttribute('aria-hidden', 'true');
          strip.style.setProperty('--lane', s.lane);
          strip.style.setProperty('--span', s.last - s.first + 1);
          cells[s.first].append(strip);
        }
      }
      if (focusDay) target.focus({preventScroll: true});
      const view = shown + '|' + active;
      if (view !== reported) {
        reported = view;
        if (typeof onChange === 'function') onChange({month: shown, day: active});
      }
    }
    function select(key, focusDay) {
      if (key) cursor = parse(key);
      active = key;
      paint(focusDay);
      status.textContent = key
        ? labelFormat.format(cursor) + t(' 선택됨, 일정 ' + on(key).length + '건', ' selected, events: ' + on(key).length)
        : t('이달 전체 일정', 'Whole month');
    }
    prev.onclick = () => { cursor = moveMonth(cursor, -1); paint(false); };
    next.onclick = () => { cursor = moveMonth(cursor, 1); paint(false); };
    now.onclick = () => select(today, false);
    reset.onclick = () => select('', false);
    body.onclick = e => {
      const b = e.target.closest('button[data-date]');
      if (b) select(b.dataset.date === active ? '' : b.dataset.date, true);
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
    container.replaceChildren(root);
    paint(false);
  };
})();
