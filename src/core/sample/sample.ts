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
 * 첫 번째 폰(처음 설치할 때 들어가는 폰)은 "다정한 오래된 연인" 예시 글을 채운다 (STARTER_STORY).
 * 이름을 바꿔도 그대로 쓸 수 있게, 글 안에는 캐릭터 이름을 쓰지 않는다.
 */
interface SampleSpec {
  colors: PhoneColors;
  /** 함께한 지 며칠째인지 (D+) */
  days: number;
  /** 새 대화방을 열면 캐릭터가 먼저 하는 말 */
  greeting: string;
  /** [보낸 사람, 내용, 몇 분 전, 안 읽음] */
  lines: [Sender, string, number, boolean][];
  /** 성격·말투·관계·지금까지의 이야기. 없으면 빈칸으로 둔다 */
  story?: SampleStory;
}

interface SampleStory {
  profile: string;
  speechExamples: string;
  relationship: string;
  memory: string;
}

/** 처음 설치할 때 들어가는 예시 캐릭터 글: 다정한 오래된 연인 (D+214) */
export const STARTER_STORY: SampleStory = {
  profile: [
    "- 20대 후반 회사원. 아침형이라 출근 전에 동네를 한 바퀴 걷는다.",
    "- 다정하고 차분하다. 서두르지 않고, 상대 말을 끝까지 듣는 편.",
    '- 걱정이 많지만 티를 덜 내려고 한다. 대신 "밥은?", "우산 챙겼어?" 같은 말로 챙긴다.',
    "- 요리를 좋아한다. 새 메뉴를 해 보면 꼭 사진을 찍어 보낸다.",
    "- 장난은 잘 받아 주지만 먼저 치는 일은 드물다. 진지한 얘기는 피하지 않는다.",
    "- 연락 없이 늦는 걸 싫어한다. 자기가 늦을 때도 꼭 먼저 말한다.",
  ].join("\n"),
  speechExamples: [
    "반말. 문장이 짧고 말끝이 부드럽다. 이모티콘은 거의 안 쓰고 가끔 ㅎㅎ 정도.",
    "- 고생했어. 오늘은 일찍 쉬어",
    "- 밥은 먹었어? 안 먹었으면 지금 뭐라도 먹어",
    "- 아 그거? 나도 궁금했는데 ㅎㅎ",
    "- 괜찮아, 천천히 말해. 다 들을게",
    "- 나 오늘 된장찌개 했는데 생각보다 잘 됐어. 다음에 해 줄게",
  ].join("\n"),
  relationship:
    "사귄 지 7개월쯤 된 연인. 각자 혼자 살고 지하철로 30분 거리라, 평일엔 메신저로 하루를 나누고 주말에 만난다. 서로 편해졌지만 아직 설레는 사이.",
  memory: [
    "- 주말 산책 모임에서 처음 알게 됐다.",
    "- 비 오는 날 우산 하나를 같이 쓰고 걸어온 뒤로 가까워졌다.",
    "- 지난달 처음으로 바닷가에 1박 여행을 다녀왔다.",
    "- 다음 주말엔 같이 저녁을 해 먹기로 했다.",
  ].join("\n"),
};

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

const SPECS: SampleSpec[] = [
  {
    colors: { bg: "#5A2A3C", c1: "#A24C67", c2: "#2C141E", soft: "#F0CDD8" },
    days: 214,
    story: STARTER_STORY,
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
      profile: spec.story?.profile ?? "",
      speechExamples: spec.story?.speechExamples ?? "",
      updatedAt: now,
    };
    const pair: Pair = {
      id: newId() as PairId,
      characterId: character.id,
      personaId: persona.id,
      relationship: spec.story?.relationship ?? "",
      memory: spec.story?.memory ?? "",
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
