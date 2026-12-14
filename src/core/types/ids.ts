/** 모든 데이터의 고유 번호. 서로 다른 종류의 번호를 실수로 섞어 쓰지 않게 종류를 붙여 둔다. */
export type Id<Kind extends string> = string & { readonly __kind: Kind };

export type CharacterId = Id<"character">;
export type PersonaId = Id<"persona">;
export type PairId = Id<"pair">;
export type PhoneId = Id<"phone">;
export type RoomId = Id<"room">;
export type MessageId = Id<"message">;
export type MemoId = Id<"memo">;

/** 1970-01-01부터 지난 밀리초. 모든 시각은 이 형식으로 저장한다. */
export type Timestamp = number;
