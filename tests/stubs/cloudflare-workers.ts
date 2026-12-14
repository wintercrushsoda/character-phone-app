/** 단위 테스트(vitest)용 가짜 `cloudflare:workers`. 실제 실행은 Cloudflare가 진짜를 넣어 준다. */
export class DurableObject<Env = unknown> {
  constructor(
    public ctx: unknown,
    public env: Env,
  ) {}
}
