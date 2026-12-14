import {
  type CropSource,
  pickImages,
  prepareCrop,
  profileSource,
  removeProfilePhoto,
  saveProfilePhoto,
} from "@app/photos";
import { goBack, navigate, pairHref, useAccountData } from "@app/state";
import { useToast } from "@app/ui";
import type { Crop } from "@core/photos";
import type { PairLink } from "@core/profiles";
import type { PhoneColors } from "@core/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { COPY } from "./copy";
import { NO_PHONE_TINT, PERSONA_TINT } from "./parts/Face";
import { Count, NameWarning, Section, TextArea, TextField } from "./parts/Fields";
import { Page, SaveButton } from "./parts/Page";
import { PairRows } from "./parts/PairRows";
import { PhotoButton } from "./parts/PhotoButton";
import { PhotoCrop } from "./parts/PhotoCrop";
import { PhotoPreview } from "./parts/PhotoPreview";
import { Sheet } from "./parts/Sheet";
import { useEditor } from "./useEditor";

/** 캐릭터·나 편집이 같이 쓰는 칸 */
export interface PersonFields {
  name: string;
  photoId: string | null;
  profile: string;
}

/** 캐릭터·나가 서로 다른 글귀 */
export interface PersonText {
  editTitle: string;
  newTitle: string;
  back: string;
  namePlaceholder: string;
  profile: string;
  profilePlaceholder: string;
  profileHint: string;
  pairsTitle: string;
  pairsHint: string;
  delete: string;
  blockedTitle: (name: string) => string;
  blockedBody: (pairs: string[]) => string;
  confirmTitle: (name: string) => string;
  confirmBody: string;
  deleted: string;
}

/**
 * 캐릭터 편집(H1)과 나 편집(H2)의 공통 틀:
 * 사진 → 이름 → 설정 → (말투 예시 같은 덧붙임) → 이 사람이 있는 페어 → 지우기.
 * 저장·지우기·뒤로는 밖에서 받아서, 화면마다 다른 데이터를 다룰 수 있게 한다.
 */
export function PersonForm<T extends PersonFields>({
  kind,
  text,
  saved,
  isNew,
  tint,
  links,
  listHref,
  onSave,
  onDelete,
  extra,
}: {
  text: PersonText;
  saved: T;
  isNew: boolean;
  tint: PhoneColors;
  links: PairLink[];
  /** 뒤로 갈 목록 */
  listHref: string;
  /** 저장하고, 새로 만들었으면 그 번호 주소로 옮긴다 */
  onSave: (draft: T) => void;
  /** 지웠으면 true */
  onDelete: () => boolean;
  /** 설정 칸 아래에 더 넣을 것 (캐릭터의 말투 예시) */
  extra?: (draft: T, set: <K extends keyof T>(key: K, value: T[K]) => void) => ReactNode;
  /** 캐릭터 편집인지 나 편집인지 ("이렇게 보여요"가 다르다) */
  kind: "character" | "persona";
}) {
  const data = useAccountData();
  const toast = useToast();
  const { draft, set, dirty, sheet, setSheet, close, guard } = useEditor(saved);
  /** 사진 맞추기 화면에 띄운 사진 (H4) */
  const [cropping, setCropping] = useState<CropSource | null>(null);
  /**
   * 사진은 맞추기를 끝내자마자 사진 저장소에 넣는다. 저장하지 않고 나가면 쓰이지 않으니,
   * 이번에 넣은 번호를 적어 두었다가 저장할 때·나갈 때 안 쓰는 것을 지운다.
   */
  const made = useRef(new Set<string>());
  /** 지금 저장되어 있는 사진 번호 */
  const kept = useRef(saved.photoId);
  useEffect(
    () => () => {
      for (const id of made.current) if (id !== kept.current) void removeProfilePhoto(id);
    },
    [],
  );
  if (!data) return null;

  const showCrop = (next: CropSource | null) =>
    setCropping((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return next;
    });
  /** 기기의 사진 고르기 창에서 한 장 골라 맞추기 화면에 띄운다 */
  const pickNew = async () => {
    const [file] = await pickImages(false);
    if (!file) return;
    try {
      showCrop(await prepareCrop(file));
    } catch {
      toast(COPY.photo.failed);
    }
  };
  const recrop = async (id: string) => {
    const src = await profileSource(id);
    if (src) showCrop(src);
    else toast(COPY.photo.failed);
  };
  const placeCrop = async (src: CropSource, crop: Crop) => {
    try {
      const id = await saveProfilePhoto(src, crop);
      made.current.add(id);
      set("photoId", id as T["photoId"]);
      showCrop(null);
      toast(COPY.photo.placed);
    } catch {
      toast(COPY.photo.failed);
    }
  };

  const named = draft.name.trim().length > 0;
  const canSave = dirty && named;
  const leaveTo = (href: string) =>
    guard(() => (href === listHref ? goBack(listHref) : navigate(href)));

  const save = () => {
    const name = draft.name.trim();
    set("name", name as T["name"]);
    onSave({ ...draft, name });
    // 이제 안 쓰는 사진: 바꾸기 전 사진, 이번에 넣었다가 고르지 않은 사진
    const next = draft.photoId;
    if (kept.current && kept.current !== next) void removeProfilePhoto(kept.current);
    for (const id of made.current) if (id !== next) void removeProfilePhoto(id);
    made.current.clear();
    kept.current = next;
  };

  const openPhoto = () =>
    setSheet({
      title: COPY.photo.title,
      actions: [
        {
          label: COPY.photo.album,
          tone: "main",
          onPick: () => {
            close();
            void pickNew();
          },
        },
        ...(draft.photoId
          ? [
              {
                label: COPY.photo.recrop,
                tone: "plain" as const,
                onPick: () => {
                  close();
                  if (draft.photoId) void recrop(draft.photoId);
                },
              },
              {
                label: COPY.photo.none,
                tone: "danger" as const,
                onPick: () => {
                  close();
                  set("photoId", null as T["photoId"]);
                  toast(COPY.photo.noneDone);
                },
              },
            ]
          : []),
        { label: COPY.cancel, tone: "plain", onPick: close },
      ],
    });

  // "이렇게 보여요"의 페어 줄 상대: 첫 페어의 나(캐릭터 편집) 또는 캐릭터(나 편집)
  const first = links[0];
  const partner = first
    ? kind === "character"
      ? { name: first.personaName, photo: first.personaPhoto, colors: PERSONA_TINT }
      : {
          name: first.characterName,
          photo: first.characterPhoto,
          colors: first.colors ?? NO_PHONE_TINT,
        }
    : null;

  const askDelete = () => {
    const first = links[0];
    if (first) {
      setSheet({
        title: text.blockedTitle(saved.name),
        body: text.blockedBody(links.map((l) => l.title)),
        actions: [
          {
            label: COPY.toPair,
            tone: "main",
            onPick: () => {
              close();
              leaveTo(pairHref(first.pairId));
            },
          },
          { label: COPY.close, tone: "plain", onPick: close },
        ],
      });
      return;
    }
    setSheet({
      title: text.confirmTitle(saved.name),
      body: text.confirmBody,
      actions: [
        {
          label: COPY.remove,
          tone: "danger",
          onPick: () => {
            close();
            if (onDelete()) {
              for (const id of [...made.current, kept.current]) if (id) void removeProfilePhoto(id);
              made.current.clear();
              kept.current = null;
              toast(text.deleted);
              goBack(listHref);
            }
          },
        },
        { label: COPY.cancel, tone: "plain", onPick: close },
      ],
    });
  };

  return (
    <Page
      title={isNew ? text.newTitle : text.editTitle}
      backLabel={text.back}
      onBack={() => leaveTo(listHref)}
      action={<SaveButton label={isNew ? COPY.create : COPY.save} on={canSave} onSave={save} />}
      sheet={
        cropping ? (
          <PhotoCrop
            source={cropping}
            onCancel={() => showCrop(null)}
            onDone={(c) => void placeCrop(cropping, c)}
            onRepick={() => void pickNew()}
          />
        ) : (
          sheet && <Sheet spec={sheet} onClose={close} />
        )
      }
    >
      <PhotoButton name={draft.name} colors={tint} photo={draft.photoId} onPick={openPhoto} />

      <div style={{ marginTop: 28 }}>
        <TextField
          big
          label={COPY.nameLabel}
          value={draft.name}
          maxLength={20}
          placeholder={text.namePlaceholder}
          onChange={(v) => set("name", v as T["name"])}
        />
        {!named && (dirty || !isNew) && <NameWarning />}
      </div>

      <PhotoPreview
        kind={kind}
        name={draft.name}
        photo={draft.photoId}
        tint={tint}
        partner={partner}
      />

      <Section title={text.profile} aside={<Count text={draft.profile} />} hint={text.profileHint}>
        <TextArea
          label={text.profile}
          value={draft.profile}
          height={150}
          placeholder={text.profilePlaceholder}
          onChange={(v) => set("profile", v as T["profile"])}
        />
      </Section>

      {extra?.(draft, set)}

      {links.length > 0 && (
        <Section far title={text.pairsTitle} hint={text.pairsHint}>
          <PairRows links={links} href={pairHref} onOpen={(l) => leaveTo(pairHref(l.pairId))} />
        </Section>
      )}

      {!isNew && (
        <div className="pf-danger-wrap">
          <button type="button" className="pf-danger" onClick={askDelete}>
            {text.delete}
          </button>
        </div>
      )}
    </Page>
  );
}
