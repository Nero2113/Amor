import type { ValuesQuestion } from "./types";

/** The values questions, for design previews only. A unit test keeps them equal to the migration. */
export const SAMPLE_VALUES: ValuesQuestion[] = [
  {
    id: 1,
    text: "How important is shared faith to you?",
    options: [
      {
        key: "A",
        label: "Christian, faith is central",
      },
      {
        key: "B",
        label: "Muslim, faith is central",
      },
      {
        key: "C",
        label: "Religious but flexible",
      },
      {
        key: "D",
        label: "Spiritual / Traditional",
      },
      {
        key: "E",
        label: "Not religious",
      },
    ],
  },
  {
    id: 2,
    text: "Do you want children?",
    options: [
      {
        key: "A",
        label: "Yes, definitely",
      },
      {
        key: "B",
        label: "Maybe / open",
      },
      {
        key: "C",
        label: "No",
      },
      {
        key: "D",
        label: "I have kids and want more",
      },
      {
        key: "E",
        label: "I have kids, don't want more",
      },
    ],
  },
  {
    id: 3,
    text: "Would you relocate (japa) or move cities for the right person or opportunity?",
    options: [
      {
        key: "A",
        label: "Planning to japa",
      },
      {
        key: "B",
        label: "Open to moving",
      },
      {
        key: "C",
        label: "Staying in Nigeria",
      },
      {
        key: "D",
        label: "Staying in my city",
      },
    ],
  },
  {
    id: 4,
    text: "How do you see work and family balance?",
    options: [
      {
        key: "A",
        label: "Both partners build careers",
      },
      {
        key: "B",
        label: "One focuses on home when kids come",
      },
      {
        key: "C",
        label: "Flexible, we decide together",
      },
    ],
  },
  {
    id: 5,
    text: "How involved should extended family be in our relationship?",
    options: [
      {
        key: "A",
        label: "Very, family approval matters",
      },
      {
        key: "B",
        label: "Involved but we decide",
      },
      {
        key: "C",
        label: "Mostly private between us",
      },
    ],
  },
];
