export type ThemeId = "sleep" | "pilots" | "tate";

export type Theme = {
  id: ThemeId;
  artist: string;
  /** Background scene in /public */
  scene: "forest" | "dema" | "rink";
  title: string;
  /** YouTube video id of the song */
  youtube: string;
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
    youtube: "wJNbtYdr-Hg",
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
    youtube: "ByK84WFMaJw",
    credit: "Samuel Brown",
    source: "Tyler_Joseph_2022_Live_Performance.jpg",
    license: "by-sa/4.0",
    label: "CC BY-SA 4.0",
  },
  {
    id: "tate",
    artist: "Tate McRae",
    scene: "rink",
    title: "greedy",
    youtube: "To4SWGZkEPk",
    credit: "the CwE",
    source: "Tate_McRae_live_in_Birmingham_01.png",
    license: "by/3.0",
    label: "CC BY 3.0",
  },
];
