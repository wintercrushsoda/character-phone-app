import type {
  AccountData,
  Character,
  CharacterId,
  Message,
  MessageId,
  Pair,
  PairId,
  Persona,
  PersonaId,
  Phone,
  PhoneColors,
  PhoneId,
  Room,
  RoomId,
  Sender,
  Timestamp,
} from "@core/types";

/**
 * 처음 실행할 때 넣어 두는 예시 폰 (M-05).
 * 특정 캐릭터 이름은 넣지 않는다. 이름은 밖에서 받고, 처음 설치할 때는 일반 이름(STARTER_NAME)을 쓴다.
 * 대사는 임시다. 예시 캐릭터 글은 docs/PLAN.md 8장대로 따로 새로 쓴다.
 */
interface SampleSpec {
  colors: PhoneColors;
  /** 함께한 지 며칠째인지 (D+) */
  days: number;
  /** 새 대화방을 열면 캐릭터가 먼저 하는 말 */
  greeting: string;
  /** [보낸 사람, 내용, 몇 분 전, 안 읽음] */
  lines: [Sender, string, number, boolean][];
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

const SPECS: SampleSpec[] = [
  {
    colors: { bg: "#5A2A3C", c1: "#A24C67", c2: "#2C141E", soft: "#F0CDD8" },
    days: 214,
    greeting: "왔어? 여기선 무슨 얘기 할까",
    lines: [
      ["me", "이제 퇴근!", 42, false],
      ["character", "고생했어. 저녁은?", 40, false],
      ["character", "나 방금 집 도착했어", 9, true],
      ["character", "오늘 뭐 했어?", 3, true],
    ],
  },
  {
    colors: { bg: "#22355A", c1: "#3C62A0", c2: "#111B2F", soft: "#C9D6F0" },
    days: 98,
    greeting: "응, 왜. 할 말 있어?",
    lines: [
      ["character", "자?", DAY / MIN, false],
      ["me", "아직", DAY / MIN - 5, false],
    ],
  },
  {
    colors: { bg: "#1F3D2D", c1: "#3D7350", c2: "#0F2019", soft: "#C7E0CF" },
    days: 37,
    greeting: "새 방이다! 뭐부터 얘기할래?",
    lines: [["character", "사진 보냈어", (2 * DAY) / MIN, true]],
  },
];

/** 처음 설치했을 때 넣는 예시 캐릭터 이름. 특정 인물 이름 대신 일반 이름을 쓴다 */
export const STARTER_NAME = "캐릭터";

/** 폰 이름 기본값: "{이름}의 휴대폰". 이름이 비어 있으면 "휴대폰" */
export function defaultPhoneName(name: string): string {
  const n = name.trim();
  return n ? `${n}의 휴대폰` : "휴대폰";
}

/**
 * 예시 데이터를 만든다. 번호 만드는 방법은 밖에서 받는다 (core는 브라우저 기능을 모른다).
 * names 하나마다 앞에서부터 폰을 하나씩 만든다 (최대 세 개).
 * 처음 설치할 때는 예시 폰 하나(STARTER_NAME)만, 여러 폰이 필요한 시험은 이름을 넘겨 준다.
 */
export function createSampleData(
  now: Timestamp,
  newId: () => string,
  names: readonly string[] = [STARTER_NAME],
): AccountData {
  const persona: Persona = {
    id: newId() as PersonaId,
    name: "나",
    photoId: null,
    profile: "",
    updatedAt: now,
  };
  const data: AccountData = {
    characters: [],
    personas: [persona],
    pairs: [],
    phones: [],
    rooms: [],
    messages: [],
    memos: [],
  };

  SPECS.slice(0, names.length).forEach((spec, i) => {
    const name = names[i] ?? STARTER_NAME;
    const character: Character = {
      id: newId() as CharacterId,
      name,
      photoId: null,
      profile: "",
      speechExamples: "",
      updatedAt: now,
    };
    const pair: Pair = {
      id: newId() as PairId,
      characterId: character.id,
      personaId: persona.id,
      relationship: "",
      memory: "",
      greeting: spec.greeting,
      initiative: "normal",
      quietHours: null,
      startedAt: now - (spec.days - 1) * DAY,
      updatedAt: now,
    };
    const room: Room = { id: newId() as RoomId, pairId: pair.id, title: "", updatedAt: now };
    const phone: Phone = {
      id: newId() as PhoneId,
      name: defaultPhoneName(name),
      carrier: "",
      colors: spec.colors,
      iconPhotoId: null,
      pairIds: [pair.id],
      passcode: "",
      updatedAt: now,
    };
    const messages: Message[] = spec.lines.map(([sender, text, minAgo, unread]) => ({
      id: newId() as MessageId,
      roomId: room.id,
      sender,
      text,
      photoIds: [],
      sentAt: now - minAgo * MIN,
      unread,
      deleted: false,
    }));

    data.characters.push(character);
    data.pairs.push(pair);
    data.rooms.push(room);
    data.phones.push(phone);
    data.messages.push(...messages);
  });
  return data;
}
