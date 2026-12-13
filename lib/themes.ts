export type ThemeId = "sleep" | "pilots" | "tate";

export type Theme = {
  id: ThemeId;
  artist: string;
  /** Background scene in /public */
  scene: "forest" | "dema" | "rink";
  title: string;
  /**
   * YouTube video ids of the song, best first. Some uploads are blocked from
   * playing on other sites in some countries, so the player moves on to the
   * next id when YouTube refuses one.
   */
  youtube: string[];
  credit: string;
  /** Wikimedia Commons file of the artist photo */
  source: string;
  license: string;
  label: string;
};

export const themes: Theme[] = [
  {
    id: "sleep",
    artist: "Sleep Token",
    scene: "forest",
    title: "The Summoning",
    youtube: [
      "wJNbtYdr-Hg", // official video
      "4AffXR-5wWg", // lyric uploads, in case the official one is blocked
      "WbTSsftgxSA",
      "FFCtI8IJguM",
      "X6qWiN0d_54",
    ],
    credit: "Drew de F Fawkes",
    source: "Sleep_Token,_Wembley_Arena,_London_(cropped).jpg",
    license: "by/2.0",
    label: "CC BY 2.0",
  },
  {
    id: "pilots",
    artist: "Twenty One Pilots",
    scene: "dema",
    title: "Christmas Saves the Year",
    youtube: ["ByK84WFMaJw"],
    credit: "Samuel Brown",
    source: "Tyler_Joseph_2022_Live_Performance.jpg",
    license: "by-sa/4.0",
    label: "CC BY-SA 4.0",
  },
  {
    id: "tate",
    artist: "Tate McRae",
    scene: "rink",
    title: "tear myself apart",
    youtube: [
      "vDTx6dSZl74", // official video
      "Asam0cb7Kp8", // acoustic video
      "hN4FE4RTZek", // lyric uploads
      "Gfqvc38hjbg",
    ],
    credit: "the CwE",
    source: "Tate_McRae_live_in_Birmingham_01.png",
    license: "by/3.0",
    label: "CC BY 3.0",
  },
];
