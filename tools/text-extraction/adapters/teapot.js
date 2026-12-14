// 티팟 (teapotchat.com)
// 2026-12 티팟이 Firestore 직접 읽기를 막고(403) 자체 API(api.teapotchat.com)로 옮겼다.
// 사이트 화면이 대화를 불러올 때 쓰는 요청과 같은 것을 같은 로그인 토큰으로 보낸다.
//   대화방: GET /v1/chat/chats/{chatId}?include_deleted=true → oc_name(캐릭터), start_setting.start_message(첫 인사말)
//   메시지: GET /v1/chat/chats/{chatId}/messages?limit=&before_index= (index 순, 뒤에서부터 페이지)
//     user_chat(유저) + selected_response.response(화면에 선택된 캐릭터 답변, 문자열 또는 문자열 배열)
// 로그인 토큰은 사이트가 IndexedDB(firebaseLocalStorageDb)에 저장해 둔 것을 읽어서
// 티팟 API 에만 보낸다.
(() => {
  const API = 'https://api.teapotchat.com/v1/chat/chats';
  const PAGE_SIZE = 500; // 사이트가 전체 메시지를 받을 때 쓰는 값과 같게
  const PAGE_DELAY_MS = 300;
  const MAX_PAGES = 200;
  const util = window.chatExtractorUtil;
  function chatIdFromUrl() {
    const m = location.pathname.match(/\/chat\/([A-Za-z0-9_-]+)/);
    if (!m || m[1] === 'new') throw new Error('대화방을 찾지 못했습니다. 티팟 대화방 화면에서 실행해 주세요.');
    return m[1];
  }

  // 사이트(Firebase Auth)가 저장해 둔 로그인 정보
  async function loadAuth() {
    const rows = await new Promise((resolve) => {
      const req = indexedDB.open('firebaseLocalStorageDb');
      req.onerror = () => resolve([]);
      req.onsuccess = () => {
        const db = req.result;
        try {
          const all = db.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll();
          all.onsuccess = () => resolve(all.result || []);
          all.onerror = () => resolve([]);
        } catch {
          resolve([]);
        } finally {
          db.close();
        }
      };
    });
    const user = rows.map((r) => r?.value).find((v) => v?.uid && v?.stsTokenManager?.accessToken);
    if (!user) throw new Error('로그인 정보를 찾지 못했습니다. 티팟에 로그인해 주세요.');
    // 토큰은 1시간짜리라 오래 열어둔 탭이면 만료됐을 수 있다 (새로고침하면 사이트가 갱신한다)
    if (user.stsTokenManager.expirationTime && user.stsTokenManager.expirationTime < Date.now() + 60_000) {
      throw new Error('로그인이 만료됐습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.');
    }
    return { uid: user.uid, token: user.stsTokenManager.accessToken };
  }

  async function teapotApi(path, auth, query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query || {})) if (v != null && v !== '') qs.append(k, String(v));
    const url = `${API}/${path}${qs.toString() ? `?${qs}` : ''}`;
    try {
      return await util.fetchJson(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${auth.token}`, 'X-Request-Id': crypto.randomUUID() },
        credentials: 'omit',
        cache: 'no-store',
      });
    } catch (e) {
      if (e.status === 401 || e.status === 403) {
        throw new Error('대화 기록을 불러오지 못했습니다. 페이지를 새로고침하거나 로그인 상태를 확인해 주세요.');
      }
      if (e.status === 404) throw new Error('대화방을 찾지 못했습니다. 티팟 대화방 화면에서 실행해 주세요.');
      throw e;
    }
  }

  // 뒤(최신)에서부터 before_index 로 거슬러 받아 앞에 붙인다 → 오래된 순
  async function fetchAllMessages(auth, chatId, onProgress) {
    const pages = [];
    let count = 0;
    let beforeIndex = null;
    for (let n = 0; n < MAX_PAGES; n++) {
      const res = await teapotApi(`${encodeURIComponent(chatId)}/messages`, auth, { limit: PAGE_SIZE, before_index: beforeIndex });
      const list = Array.isArray(res?.messages) ? res.messages : [];
      pages.unshift(list);
      count += list.length;
      onProgress(`불러오는 중... ${count}턴`);
      const next = res?.next_before_index;
      if (typeof next !== 'number') break;
      beforeIndex = next;
      await util.sleep(PAGE_DELAY_MS);
    }
    const all = pages.flat().filter((m) => m && m.is_deleted !== true);
    // 페이지 경계 겹침 대비: id 로 중복 제거, index 순 정렬
    const seen = new Set();
    return all
      .filter((m) => {
        if (m.id == null) return true;
        if (seen.has(m.id)) return false;
        seen.add(m.id);
        return true;
      })
      .sort((a, b) => (typeof a.index === 'number' && typeof b.index === 'number' ? a.index - b.index : 0));
  }

  // 화면에 선택된 답변 (재생성한 답변이 여러 개면 response_idx 번째)
  function responseText(msg) {
    const list = Array.isArray(msg.llm_response) ? msg.llm_response : [];
    const picked = msg.selected_response || list[msg.response_idx ?? 0] || list[0];
    const r = picked?.response;
    return util.stripImageTags(Array.isArray(r) ? r.join('') : r);
  }

  window.registerChatAdapter({
    id: 'teapot',
    name: '티팟',
    match: (loc) => /(^|\.)teapotchat\.com$/.test(loc.hostname),

    async extract({ onProgress }) {
      onProgress('대화방 확인 중...');
      const chatId = chatIdFromUrl();
      const auth = await loadAuth();
      const chat = (await teapotApi(encodeURIComponent(chatId), auth, { include_deleted: 'true' })) || {};
      const charName = (chat.oc_name || chat.chat_name || '').trim();

      const rows = await fetchAllMessages(auth, chatId, onProgress);

      const messages = [];
      const greeting = util.stripImageTags(chat.start_setting?.start_message);
      if (greeting) messages.push({ role: 'char', text: greeting, greeting: true });
      for (const msg of rows) {
        const q = util.stripImageTags(msg.user_chat);
        if (q) messages.push({ role: 'user', text: q });
        const a = responseText(msg);
        if (a) messages.push({ role: 'char', text: a });
      }

      return {
        title: charName ? `${charName} 대화 기록` : '티팟 대화 기록',
        characterName: charName,
        userName: '',
        messages,
      };
    },
  });
})();
