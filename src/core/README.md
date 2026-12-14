# core — 공통 두뇌

- 하는 일: 화면(app)과 서버(worker)가 같이 쓰는 데이터 형식과 순수 계산.
- 안 하는 일: 브라우저·Cloudflare 기능 사용, 화면 그리기, 저장. (tsconfig.core.json이 막는다)
- 관련: `src/app`, `src/worker`가 이 폴더를 가져다 쓴다. 반대 방향은 없다.
