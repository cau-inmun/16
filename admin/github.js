(() => {
  'use strict';

  const endpoint = 'https://api.github.com/graphql';
  const repository = 'cau-inmun/16';
  const branch = 'gh-pages';
  const uploadPath = /^media\/uploads\/[a-f0-9-]+\.(png|jpg|webp|pdf)$/;
  const validSha = sha => typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha);
  const access = 'cau-inmun/16 저장소의 쓰기 권한을 확인해 주세요. 토큰의 저장소 목록에 16을 추가하고 Contents를 Read and write로 설정해야 합니다.';
  const conflict = '다른 변경이 먼저 게시되었습니다. 작성한 내용을 따로 복사하고 다시 연결한 뒤 최신 내용에 반영해 주세요.';
  const uncertain = '게시 결과를 확인하지 못했습니다. 작성한 내용을 따로 복사한 뒤 다시 연결해 게시 여부를 먼저 확인해 주세요.';
  const invalid = 'content.json 형식을 확인해 주세요. 사업 일정, 사업 스케치, 수상작, 전시 목록이 있는 JSON 파일이 필요합니다.';
  const tooLarge = 'content.json은 750 KiB 이하여야 합니다. 긴 본문을 줄이거나 별도 파일로 옮겨 주세요.';

  // Read the document through the commit itself so the revision and content cannot drift.
  const read = `query UnyulEditor {
    viewer { login }
    repository(owner: "cau-inmun", name: "16") {
      viewerPermission
      isArchived
      ref(qualifiedName: "refs/heads/gh-pages") {
        target { ... on Commit {
          oid
          file(path: "content.json") {
            object { ... on Blob { text byteSize isTruncated } }
          }
        } }
      }
    }
  }`;
  const write = `mutation PublishUnyul($input: CreateCommitOnBranchInput!) {
    createCommitOnBranch(input: $input) { commit { oid } }
  }`;

  function failure(status, errors, publishing, limited) {
    // Never show the service's original error, which may include submitted values.
    const reason = (Array.isArray(errors) ? errors : []).map(e =>
      [e?.type, e?.extensions?.code, e?.message].join(' ')).join(' ');
    if (status === 401 || /bad credentials|unauthenticated/i.test(reason))
      return 'GitHub 토큰이 올바르지 않거나 만료되었습니다. 토큰을 다시 발급하거나 입력값을 확인해 주세요.';
    if (status === 429 || limited || /rate.limit/i.test(reason))
      return 'GitHub 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.';
    if (status === 409 || /stale.data|expected.head|expected.*(?:point|oid|commit)|head.*(?:changed|moved|match)|conflict/i.test(reason))
      return conflict;
    if (status === 413 || /too large|too big|size limit/i.test(reason))
      return '게시 용량이 너무 큽니다. 첨부 파일 수나 크기를 줄여 주세요.';
    if (/protected branch|branch protection|repository rule/i.test(reason))
      return '저장소 규칙 때문에 gh-pages에 직접 게시할 수 없습니다. 저장소 관리자에게 문의해 주세요.';
    if (status === 403 || status === 404 || /forbidden|permission|not accessible|not.found|not permitted/i.test(reason))
      return access;
    if (publishing && /CommittableBranch|CreateCommitOnBranchInput|variable .*invalid value|field .*not defined|invalid value for argument|unknown argument|graphql_validation_failed/i.test(reason))
      return 'GitHub가 게시 요청 형식을 거부했습니다. 이 탭에 원고를 남겨 두고 새 탭에서 최신 편집실을 열어 주세요. (입력 형식 오류)';
    if (publishing && /file.*(does not exist|missing)|file path|could not delete|invalid path/i.test(reason))
      return '첨부 파일 경로가 저장소와 다릅니다. 기존 첨부를 확인한 뒤 다시 시도하세요.';
    if (status === 422 || (publishing && errors?.length)) {
      const code = errors?.[0]?.type || errors?.[0]?.extensions?.code;
      const known = ['UNPROCESSABLE','VALIDATION_FAILED','INTERNAL','BAD_USER_INPUT','INVALID_ARGUMENT','UNPROCESSABLE_ENTITY'];
      return 'GitHub가 게시 요청을 거부했습니다. 이 탭에 원고가 남아 있습니다. 오류 번호를 알려 주세요. (HTTP ' + status + ' · ' + (known.includes(code) ? code : '게시 요청 오류') + ')';
    }
    return publishing ? uncertain : 'GitHub에서 자료를 불러오지 못했습니다. 네트워크를 확인하고 다시 연결해 주세요.';
  }

  async function request(token, input) {
    const publishing = !!input;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), publishing ? 120000 : 30000);
    let response, result;
    try {
      response = await fetch(endpoint, {
        method: 'POST', mode: 'cors', credentials: 'omit', redirect: 'error',
        cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal,
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(publishing ? { query: write, variables: { input } } : { query: read })
      });
      if (response.redirected || (response.url && response.url !== endpoint)) throw new Error();
      result = await response.json().catch(() => null);
    } catch {
      throw new Error(failure(0, [], publishing));
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok || result?.errors?.length || !result?.data) {
      const limited = response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0';
      throw new Error(failure(response.status, result?.errors, publishing, limited));
    }
    return result.data;
  }

  function parse(text) {
    let value;
    try { value = JSON.parse(text); } catch { throw new Error(invalid); }
    if (!['events', 'stories', 'awards', 'gallery'].every(key => Array.isArray(value?.[key])))
      throw new Error(invalid);
    return value;
  }

  function base64(bytes) {
    if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
    // Multiples of three prevent padding inside a chunked base64 stream.
    let encoded = '';
    for (let i = 0; i < bytes.length; i += 24576)
      encoded += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
    return encoded;
  }

  async function connect(inputToken) {
    const token = typeof inputToken === 'string' ? inputToken.trim() : '';
    if (!/^[\x21-\x7e]+$/.test(token)) throw new Error('GitHub 토큰을 입력해 주세요.');
    const { viewer, repository: repo } = await request(token);
    if (!viewer?.login || !['WRITE', 'MAINTAIN', 'ADMIN'].includes(repo?.viewerPermission))
      throw new Error(access);
    if (repo.isArchived) throw new Error('보관된 저장소에는 게시할 수 없습니다.');
    const head = repo.ref?.target;
    if (!validSha(head?.oid)) throw new Error('저장소에 gh-pages 브랜치가 있는지 확인해 주세요.');
    const blob = head.file?.object;
    if (blob?.isTruncated || blob?.byteSize > 750 * 1024) throw new Error(tooLarge);
    if (typeof blob?.text !== 'string') throw new Error('gh-pages의 content.json 파일이 없거나 읽을 수 없습니다.');
    let sha = head.oid, data = parse(blob.text), busy = false;

    async function publish({ data: next, files = [], remove = [], message, onProgress } = {}) {
      if (busy) throw new Error('이미 게시 중입니다. 완료될 때까지 기다려 주세요.');
      busy = true;
      try {
        let text;
        try { text = JSON.stringify(next, null, 2) + '\n'; } catch { throw new Error(invalid); }
        const snapshot = parse(text);
        const bytes = new TextEncoder().encode(text);
        if (bytes.length > 750 * 1024) throw new Error(tooLarge);
        const headline = typeof message === 'string' && /^[^\r\n]{1,120}$/.test(message) && /[가-힣]/.test(message)
          ? message.trim() : '학생회 홈페이지 콘텐츠 수정';
        if (token.length >= 10 && (text.includes(token) || headline.includes(token)))
          throw new Error('공개할 내용에 GitHub 토큰이 포함되어 있습니다. 삭제하고 다시 시도해 주세요.');

        if (!Array.isArray(files) || !Array.isArray(remove)) throw new Error('첨부 파일 목록을 확인해 주세요.');
        const used = new Set();
        function check(path) {
          if (typeof path !== 'string' || !uploadPath.test(path) || used.has(path))
            throw new Error('첨부 경로가 중복되거나 허용되지 않는 파일입니다. 파일을 다시 선택해 주세요.');
          used.add(path);
        }
        const deletions = remove.map(path => {
          check(path);
          if (text.includes(JSON.stringify(path))) throw new Error('게시물에서 사용 중인 첨부 파일은 삭제할 수 없습니다.');
          return { path };
        });
        let total = 0;
        const pending = files.map(({ path, file }) => {
          check(path);
          if (!text.includes(JSON.stringify(path))) throw new Error('게시물에 연결되지 않은 첨부 파일이 있습니다.');
          if (!(file instanceof Blob) || !file.size) throw new Error('첨부 파일이 비어 있거나 올바르지 않습니다.');
          total += file.size;
          return { path, file };
        });
        if (total > 12 * 1024 * 1024) throw new Error('한 번에 올리는 첨부 파일의 합계는 12 MiB 이하여야 합니다.');

        const additions = [{ path: 'content.json', contents: base64(bytes) }];
        for (const { path, file } of pending) {
          onProgress?.(`첨부 파일 준비 중 (${additions.length}/${pending.length})`);
          try { additions.push({ path, contents: base64(new Uint8Array(await file.arrayBuffer())) }); }
          catch { throw new Error('첨부 파일을 읽지 못했습니다. 파일을 다시 선택해 주세요.'); }
        }
        // One mutation changes the branch only when its head still equals the loaded revision.
        onProgress?.('GitHub에 게시 중입니다.');
        const result = await request(token, {
          branch: { repositoryNameWithOwner: repository, branchName: branch },
          expectedHeadOid: sha, message: { headline }, fileChanges: { additions, deletions }
        });
        const updated = result.createCommitOnBranch?.commit?.oid;
        if (!validSha(updated)) throw new Error(uncertain);
        sha = updated;
        data = snapshot;
        return { sha, url: `https://github.com/${repository}/commit/${sha}` };
      } finally {
        busy = false;
      }
    }

    return { login: viewer.login, get sha() { return sha; }, get data() { return data; }, publish };
  }

  window.UnyulGit = Object.freeze({ connect });
})();
