(() => {
  'use strict';

  const sessions = new WeakMap();
  const limit = 12 * 1024 * 1024;
  const imageAccept = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
  const signatures = {
    jpg: [0xff, 0xd8, 0xff],
    png: [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10],
    webp: [82, 73, 70, 70, null, null, null, null, 87, 69, 66, 80],
    pdf: [37, 80, 68, 70, 45]
  };
  const node = (tag, name, text) => {
    const el = document.createElement(tag);
    el.className = 'media-' + name;
    if (text != null) el.textContent = text;
    return el;
  };
  const pair = value => ({
    ko: typeof value === 'string' ? value : value?.ko || '',
    en: value?.en || ''
  });
  const sizeText = n => n < 1024 ? n + ' B' :
    n < 1048576 ? Math.ceil(n / 1024) + ' KiB' : (n / 1048576).toFixed(2) + ' MiB';

  // Resolve public URLs from /admin/ without letting paths escape the media directory.
  function publicUrl(path) {
    if (typeof path !== 'string' || /[\x00-\x1f\x7f\\]/.test(path)) return '';
    try {
      if (/^https:\/\/[^/]/i.test(path)) {
        const u = new URL(path);
        return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
      }
      if (!/^(media|assets)\//.test(path)) return '';
      for (const part of path.split(/[?#]/)[0].split('/')) {
        const decoded = decodeURIComponent(part);
        if (!decoded || decoded === '.' || decoded === '..' || /[\x00-\x1f\x7f/\\]/.test(decoded)) return '';
      }
      return '../' + path;
    } catch { return ''; }
  }

  async function checkFile(file, isPdf) {
    const ext = (file.name.match(/\.(jpe?g|png|webp|pdf)$/i)?.[1] || '').toLowerCase().replace('jpeg', 'jpg');
    if (!ext || isPdf !== (ext === 'pdf')) {
      throw new Error(isPdf ? 'PDF 파일을 선택해 주세요.' : 'JPG, PNG, WebP 이미지를 선택해 주세요.');
    }
    const part = file.slice(0, 12);
    const head = new Uint8Array(await (part.arrayBuffer ? part.arrayBuffer() :
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
        reader.readAsArrayBuffer(part);
      })));
    if (!signatures[ext].every((v, i) => v === null || head[i] === v)) {
      throw new Error(file.name + ' 파일의 내용과 확장자가 일치하지 않습니다. 파일을 다시 확인해 주세요.');
    }
    return ext;
  }

  window.mountMedia = function mountMedia(root, {item = {}, kind, onChange} = {}) {
    sessions.get(root)?.dispose();
    const host = node('div', 'editor');
    const uploads = new Map();
    const images = [];
    const controls = new Set();
    let cover, pdf, busy = false, disposed = false;
    const urlFor = path => disposed ? '' : (uploads.get(path)?.url || publicUrl(path));
    const notify = () => { if (!disposed && typeof onChange === 'function') onChange(); };
    const used = () => [...uploads.values()].reduce((n, entry) => n + entry.file.size, 0);
    const meter = node('span', 'size');
    const status = node('p', 'status');
    const error = node('p', 'error');
    status.setAttribute('role', 'status');
    error.setAttribute('role', 'alert');
    const note = node('p', 'note', '첨부 파일은 누구나 열고 저장할 수 있습니다. 공개 허락과 개인정보를 확인해 주세요.');
    const hint = node('div', 'hint');
    hint.append(node('span', 'formats', 'JPG · PNG · WebP · PDF'), meter);
    host.append(note, hint, status, error);

    function channel(title, action, type) {
      const section = node('section', 'section');
      const bar = node('div', 'bar');
      const label = node('label', 'picker');
      const input = node('input', 'file');
      const text = node('span', 'action', action);
      const list = node('div', 'list');
      const target = {input, text, list, type};
      input.type = 'file';
      input.accept = type === 'pdf' ? '.pdf,application/pdf' : imageAccept;
      input.multiple = type === 'images';
      input.addEventListener('change', () => {
        const files = Array.from(input.files || []);
        input.value = '';
        if (files.length) attach(target, files);
      });
      controls.add(input);
      label.append(text, input);
      bar.append(node('h4', 'title', title), label);
      section.append(bar, list);
      host.append(section);
      return target;
    }

    const first = channel(kind === 'events' ? '대표 이미지' : '목록 대표 이미지', '대표 이미지 선택', 'cover');
    const extras = channel('본문 이미지', '사진 여러 장 추가', 'images');
    const documentSlot = channel('PDF 문서', 'PDF 선택', 'pdf');

    function update() {
      meter.textContent = '새 파일 ' + sizeText(used()) + ' / 12 MiB';
      first.text.textContent = cover ? '대표 이미지 교체' : '대표 이미지 선택';
      documentSlot.text.textContent = pdf ? 'PDF 교체' : 'PDF 선택';
      images.forEach((record, i) => {
        record.legend.textContent = '본문 이미지 ' + (i + 1);
        record.remove.setAttribute('aria-label', record.legend.textContent + ' 빼기');
      });
      controls.forEach(control => { control.disabled = busy; });
      host.setAttribute('aria-busy', String(busy));
    }

    function drop(record) {
      const entry = uploads.get(record.path);
      if (entry) {
        URL.revokeObjectURL(entry.url);
        uploads.delete(record.path);
      }
      controls.delete(record.remove);
      record.element.remove();
    }

    function remove(record, slot) {
      if (busy || disposed) return;
      if (slot === first) cover = undefined;
      else if (slot === documentSlot) pdf = undefined;
      else images.splice(images.indexOf(record), 1);
      drop(record);
      update();
      error.textContent = '';
      status.textContent = '이 글에서 첨부를 뺐습니다. 게시 전까지 기존 공개 내용은 유지됩니다.';
      slot.input.focus();
      notify();
    }

    function descriptions(parent, data, isCaption) {
      const current = pair(data);
      const fields = {};
      const description = isCaption ? '사진 설명' : '대체 텍스트';
      for (const lang of ['ko', 'en']) {
        const required = !isCaption && lang === 'ko';
        const label = node('label', 'field');
        const textarea = node('textarea', 'text');
        label.append(node('span', 'label', description + (lang === 'en' ? ' · 영어' : '') + (required ? ' (필수)' : '')));
        textarea.rows = isCaption ? 1 : 2;
        textarea.value = current[lang];
        textarea.required = required;
        if (lang === 'en') textarea.lang = 'en';
        const validate = () => {
          if (required) textarea.setCustomValidity(textarea.value.trim() ? '' : '이미지의 핵심 내용을 적어 주세요.');
        };
        validate();
        textarea.addEventListener('input', () => { validate(); notify(); });
        fields[lang] = textarea;
        label.append(textarea);
        parent.append(label);
      }
      return () => ({ko: fields.ko.value, en: fields.en.value});
    }

    function record(slot, source) {
      const path = source.src;
      const url = urlFor(path);
      const name = uploads.get(path)?.file.name || path.split(/[?#]/)[0].split('/').pop();
      const element = node('fieldset', 'record');
      const legend = node('legend', 'sr', slot === first ? '대표 이미지' : 'PDF 문서');
      const top = node('div', 'summary');
      const removeButton = node('button', 'remove', '빼기');
      const result = {path, element, legend, remove: removeButton};
      removeButton.type = 'button';
      removeButton.setAttribute('aria-label', legend.textContent + ' 빼기');
      removeButton.addEventListener('click', () => remove(result, slot));
      controls.add(removeButton);
      const fileLabel = node(url ? 'a' : 'span', 'name', name || '첨부 파일');
      if (url) {
        fileLabel.href = url;
        fileLabel.target = '_blank';
        fileLabel.rel = 'noopener noreferrer';
        fileLabel.append(node('span', 'sr', ' 새 창에서 열기'));
      }
      if (slot !== documentSlot && url) {
        const thumb = node('img', 'thumb');
        thumb.alt = '';
        thumb.referrerPolicy = 'no-referrer';
        thumb.src = url;
        top.append(thumb);
      }
      top.append(fileLabel, removeButton);
      element.append(legend, top);
      if (!url) element.append(node('p', 'error', '미리 볼 수 없는 주소입니다. 게시 전에 파일 경로를 확인해 주세요.'));
      if (slot === documentSlot) {
        const label = node('label', 'download');
        const option = node('input', 'checkbox');
        option.type = 'checkbox';
        option.checked = source.allowDownload === true;
        option.addEventListener('change', notify);
        label.append(option, node('span', 'label', '원본 PDF를 새 창에서 여는 링크 표시'));
        element.append(label, node('p', 'fine', '링크를 숨겨도 공개된 PDF는 저장할 수 있습니다.'));
        result.download = option;
        pdf = result;
      } else {
        const fields = node('div', 'fields');
        element.append(node('p', 'fine', '이미지를 볼 수 없는 사람에게 전할 핵심 내용을 대체 텍스트로 적어 주세요.'), fields);
        result.alt = descriptions(fields, source.alt, false);
        if (slot === extras) {
          result.caption = descriptions(fields, source.caption, true);
          images.push(result);
        } else cover = result;
      }
      slot.list.append(element);
    }

    // Validate an entire selection before replacing anything already in the draft.
    async function attach(slot, files) {
      if (busy || disposed) return;
      const previous = slot === first ? cover : slot === documentSlot ? pdf : null;
      const staged = [];
      const restoreFocus = document.activeElement === slot.input;
      slot.list.before(status, error);
      busy = true;
      update();
      error.textContent = '';
      status.textContent = '파일을 확인하고 있습니다.';
      try {
        const bytes = used() - (uploads.get(previous?.path)?.file.size || 0) +
          files.reduce((n, f) => n + f.size, 0);
        if (bytes > limit) throw new Error('새 첨부 파일의 합계가 12 MiB를 넘습니다. 크기나 개수를 줄여 주세요.');
        for (const file of files) {
          const ext = await checkFile(file, slot === documentSlot);
          if (disposed) return;
          const path = 'media/uploads/' + crypto.randomUUID() + '.' + ext;
          const mime = {jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf'}[ext];
          staged.push({path, file, url: URL.createObjectURL(file.slice(0, file.size, mime))});
        }
        if (previous) drop(previous);
        for (const entry of staged) {
          uploads.set(entry.path, entry);
          record(slot, {src: entry.path});
        }
        status.textContent = '파일 ' + files.length + '개를 추가했습니다.';
      } catch (reason) {
        if (!disposed) {
          staged.forEach(entry => URL.revokeObjectURL(entry.url));
          status.textContent = '';
          error.textContent = (reason instanceof Error ? reason.message : '파일을 읽을 수 없습니다.') +
            ' 기존 첨부는 그대로 유지됩니다.';
        }
      } finally {
        if (disposed) staged.forEach(entry => URL.revokeObjectURL(entry.url));
        else {
          busy = false;
          update();
          if (restoreFocus && document.activeElement === document.body) slot.input.focus({preventScroll: true});
          notify();
        }
      }
    }

    function read() {
      const fields = {
        cover: cover?.path || '', alt: cover ? cover.alt() : pair(''),
        images: images.map(x => ({src: x.path, alt: x.alt(), caption: x.caption()})),
        pdf: pdf?.path || '', allowDownload: !!pdf?.download.checked
      };
      const files = Array.from(uploads.values(), ({path, file}) => ({path, file}));
      return {fields, files, urlFor};
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      uploads.forEach(entry => URL.revokeObjectURL(entry.url));
      uploads.clear();
      controls.clear();
      host.remove();
      sessions.delete(root);
    }

    if (typeof item.cover === 'string' && item.cover) record(first, {src: item.cover, alt: item.alt});
    if (Array.isArray(item.images)) {
      item.images.forEach(image => { if (typeof image?.src === 'string' && image.src) record(extras, image); });
    }
    if (typeof item.pdf === 'string' && item.pdf) record(documentSlot, {src: item.pdf, allowDownload: item.allowDownload});
    update();
    root.replaceChildren(host);
    const api = {read, dispose, pending: () => !disposed && busy};
    sessions.set(root, api);
    return api;
  };
})();
