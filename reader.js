(() => {
  'use strict';

  const library = new URL('vendor/pdfjs/', document.currentScript?.src || document.baseURI);
  const asset = file => new URL(file, library).href;
  const sessions = new WeakMap();

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = 'uy-reader__' + className;
    if (text) node.textContent = text;
    return node;
  }

  function pdfURL(src) {
    if (typeof src !== 'string' || !src.trim()) return null;
    try {
      const url = new URL(src, document.baseURI);
      if (url.username || url.password) return null;
      if (url.protocol === 'https:') return url;
      if (url.protocol === 'http:' && url.origin === location.origin) return url;
      if (url.protocol === 'file:' && location.protocol === 'file:' && !url.host) return url;
    } catch { /* Invalid address */ }
    return null;
  }

  window.mountReader = function mountReader(container, { src, title, lang, allowDownload } = {}) {
    sessions.get(container)?.();
    const en = lang === 'en';
    const t = (ko, english) => en ? english : ko;
    const name = title || t('작품', 'Work');
    const url = pdfURL(src);
    const root = element('section', '', '');
    root.className = 'uy-reader';
    root.lang = en ? 'en' : 'ko';
    root.setAttribute('aria-label', name + t(' PDF 뷰어', ' PDF reader'));

    const body = element('div', 'body');
    const loading = t('작품을 불러오는 중입니다.', 'Loading the work…');
    const status = element('p', 'message', loading);
    status.setAttribute('role', 'status');
    body.append(status);
    root.append(body);
    if (url && allowDownload === true) {
      const link = element('a', 'open', t('원본 PDF 열기 (새 창)', 'Open PDF in a new tab'));
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      root.append(link);
    }
    container.replaceChildren(root);

    let stopped = false;
    let loadingTask, renderTask, observer, resizeTimer;
    let revision = 0;

    function stopPDF() {
      stopped = true;
      revision++;
      observer?.disconnect();
      clearTimeout(resizeTimer);
      renderTask?.cancel();
      loadingTask?.destroy().catch(() => {});
      loadingTask = renderTask = null;
    }

    function cleanup() {
      stopPDF();
      root.remove();
      if (sessions.get(container) === cleanup) sessions.delete(container);
    }
    sessions.set(container, cleanup);

    function nativeReader() {
      if (stopped) return;
      stopPDF();
      const frame = element('iframe', 'native');
      frame.title = name + t(' PDF 원문', ' PDF document');
      frame.referrerPolicy = 'no-referrer';
      const nativeURL = new URL(url.href);
      // Browser controls are hints only. Public PDF files can always be saved.
      if (allowDownload !== true) nativeURL.hash = 'toolbar=0&navpanes=0';
      frame.src = nativeURL.href;
      status.className = 'uy-reader__message';
      status.textContent = t(
        '브라우저의 PDF 뷰어로 표시합니다. 내용이 보이지 않으면 다른 브라우저에서 열어 주세요.',
        'Using your browser’s PDF viewer. If the page is blank, try another browser.'
      );
      body.replaceChildren(frame, status);
    }

    function showDocument(pdf) {
      let pageNumber = 1;
      let percent = 100;
      let renderedWidth = 0;
      const total = pdf.numPages;
      const pageLabel = () => en ? `Page ${pageNumber} of ${total}` : `전체 ${total}쪽 중 ${pageNumber}쪽`;

      function button(text, label, action) {
        const btn = element('button', 'button', text);
        btn.type = 'button';
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.addEventListener('click', action);
        return btn;
      }

      const tools = element('div', 'tools');
      const pages = element('div', 'group');
      const previous = button(t('이전', 'Prev'), t('이전 쪽', 'Previous page'), () => go(pageNumber - 1));
      const next = button(t('다음', 'Next'), t('다음 쪽', 'Next page'), () => go(pageNumber + 1));
      const field = element('input', 'field');
      field.type = 'text';
      field.inputMode = 'numeric';
      field.autocomplete = 'off';
      field.setAttribute('aria-label', t('이동할 쪽 번호', 'Go to page'));
      field.addEventListener('focus', () => field.select());
      field.addEventListener('change', () => go(Number(field.value)));
      field.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          go(Number(field.value));
          field.select();
        }
      });
      pages.append(previous, field, element('span', 'total', '/ ' + total), next);

      const zoom = element('div', 'group');
      const smaller = button('−', t('축소', 'Zoom out'), () => scale(percent - 25));
      const reset = button('100%', t('너비에 맞추기', 'Fit width'), () => scale(100));
      const larger = button('+', t('확대', 'Zoom in'), () => scale(percent + 25));
      zoom.append(smaller, reset, larger);
      tools.append(pages, zoom);

      const stage = element('div', 'stage');
      stage.tabIndex = 0;
      stage.setAttribute('role', 'region');
      const details = element('details', 'details');
      const transcript = element('p', 'text');
      details.append(element('summary', 'summary', t('이 쪽을 텍스트로 읽기', 'Read this page as text')), transcript);
      status.className = 'uy-reader__sr';
      body.replaceChildren(tools, status, details, stage);

      function go(value) {
        field.value = String(pageNumber);
        if (!Number.isInteger(value) || value < 1 || value > total || value === pageNumber) return;
        pageNumber = value;
        stage.scrollLeft = 0;
        draw();
      }

      function scale(value) {
        if (value < 50 || value > 300 || value === percent) return;
        percent = value;
        draw();
      }

      async function readText(page, id) {
        try {
          const content = await page.getTextContent();
          const lines = content.items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ''));
          if (revision !== id) return;
          transcript.textContent = lines.join('').trim() ||
            t('이 쪽에는 추출할 수 있는 글자가 없습니다.', 'This page has no extractable text.');
        } catch {
          if (revision === id) transcript.textContent =
            t('텍스트를 불러오지 못했습니다.', 'The text could not be loaded.');
        }
      }

      async function draw() {
        if (stopped) return;
        const id = ++revision;
        renderTask?.cancel();
        field.value = String(pageNumber);
        previous.disabled = pageNumber === 1;
        next.disabled = pageNumber === total;
        smaller.disabled = percent === 50;
        larger.disabled = percent === 300;
        reset.textContent = percent + '%';
        reset.setAttribute('aria-label', percent + t('% · 너비에 맞추기', '% · Fit width'));
        stage.setAttribute('aria-label', pageLabel());
        stage.setAttribute('aria-busy', 'true');
        status.textContent = loading;
        transcript.textContent = loading;
        renderedWidth = stage.clientWidth;
        if (!renderedWidth) return;

        try {
          const page = await pdf.getPage(pageNumber);
          if (id !== revision) return;
          readText(page, id);
          const natural = page.getViewport({ scale: 1 });
          const cssWidth = renderedWidth * percent / 100;
          const cssHeight = cssWidth * natural.height / natural.width;
          // Limit memory use for large artwork and high-density mobile screens.
          const density = Math.min(window.devicePixelRatio || 1, 2,
            8192 / Math.max(cssWidth, cssHeight), Math.sqrt(10000000 / (cssWidth * cssHeight)));
          const viewport = page.getViewport({ scale: cssWidth * density / natural.width });
          const canvas = element('canvas', 'canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          canvas.style.width = cssWidth + 'px';
          canvas.style.height = cssHeight + 'px';
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', name + ' · ' + pageLabel());
          renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport });
          await renderTask.promise;
          if (id !== revision) return;
          renderTask = null;
          stage.replaceChildren(canvas);
          stage.setAttribute('aria-busy', 'false');
          status.textContent = pageLabel() + ' · ' + percent + '%';
        } catch {
          if (id === revision) nativeReader();
        }
      }

      observer = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        if (stage.clientWidth && stage.clientWidth !== renderedWidth) resizeTimer = setTimeout(draw, 120);
      });
      observer.observe(stage);
      draw();
    }

    async function start() {
      if (!url) {
        status.textContent = t('작품의 PDF 주소를 확인해 주세요.', 'Check the PDF address for this work.');
        return;
      }
      if (location.protocol === 'file:') return nativeReader();
      try {
        const pdfjs = await import(asset('pdf.min.mjs'));
        if (stopped) return;
        pdfjs.GlobalWorkerOptions.workerSrc = asset('pdf.worker.min.mjs');
        loadingTask = pdfjs.getDocument({
          url: url.href,
          cMapUrl: asset('cmaps/'),
          standardFontDataUrl: asset('standard_fonts/'),
          iccUrl: asset('iccs/'),
          wasmUrl: asset('wasm/'),
          isEvalSupported: false
        });
        const pdf = await loadingTask.promise;
        if (!stopped) showDocument(pdf);
      } catch {
        nativeReader();
      }
    }

    start();
    return cleanup;
  };
})();
