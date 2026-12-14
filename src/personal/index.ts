/** 개인용 확장의 유일한 연결 지점. 공개용은 늘 비어 있다. */
export interface PersonalExtensions {
  enabled: boolean;
}

export const personal: PersonalExtensions = {
  enabled: false,
};
