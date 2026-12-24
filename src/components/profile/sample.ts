import { sampleTastes } from "@/lib/tastes/sample";
import type { ScrapbookProfile } from "./ProfileScrapbook";

/** Example member for previews (scenery photos, never a real person). */
export const SAMPLE_PROFILE: ScrapbookProfile = {
  name: "Temi",
  age: 27,
  area: "Yaba, Lagos",
  verified: false,
  photos: [
    { src: "/samples/lagoon-wide.jpg" },
    { src: "/samples/palm-tall.jpg" },
    { src: "/samples/clip-sunset.mp4", kind: "video" },
  ],
  prompts: [
    {
      question: "My perfect Lagos Saturday looks like…",
      answer: "Suya at Yaba, then live music in Lekki",
    },
    { question: "Jollof, fried rice or ofada?", answer: "Party jollof. No contest." },
  ],
  voiceIntroSeconds: 24,
  myType: ["Ambitious", "Funny", "Loves an owambe"],
  aboutMe: { height: `5'5"`, style: "afro_native", personality: ["funny", "ambitious"] },
  loves: sampleTastes("jollof", "owambe", "beach-days"),
  hates: sampleTastes("traffic"),
};
