// Server only. Each person types their secret code (case, spaces and dashes
// don't matter) and sees their name and personal note. The admin can change
// codes and start new rounds from the site; those changes are saved in the
// database and override the codes below. exchangeId is the first round's ID.
export const exchangeId = "christmas-2026";

export type Participant = {
  /** Shown in the greeting and the draw list. Must be unique. */
  name: string;
  /** At least 4 letters or digits. Case, spaces and dashes are ignored. */
  code: string;
  /** Optional personal message shown on the welcome card after login. */
  note?: string;
  /** Can start a new round and change everyone's code. */
  admin?: boolean;
  /**
   * When set, this person can only draw one of these names (names not on
   * the list yet are ignored until someone with that name is added).
   */
  only?: string[];
};

export const participants: Participant[] = [
  { name: "Hiba", code: "No Father", note: "No we can't get you a dad for secret santa" },
  { name: "Koki", code: "Omar Sucks", note: "asad wlak allah w khaye l zebdeh" },
  { name: "Youness", code: "Docking", note: "im thinking about u erotically rn" },
  { name: "Jana", code: "Therapy Is Bad", note: "I hope you get youness" },
  { name: "Sophia", code: "Scissor Me Please", note: "If you get me id accept head as a gift" },
  { name: "Abbas", code: "Goat", admin: true },
  { name: "Yasmina", code: "Jasmine Tea" },
  { name: "Bashir", code: "Bashir Bells" },
  {
    name: "Sally",
    code: "Sallymonella",
    note: "Medical lab???? really????",
    only: ["Koki", "Jana", "Walid", "Hiba", "Sophia", "Yasmina", "Abbas"],
  },
];

// Keep false for a secret exchange. Turning this on adds a second tab
// that crosses off recipients publicly. People watching the list change
// in real time may be able to infer each other's matches.
export const showRecipientList = false;
