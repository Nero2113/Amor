export type ValuesQuestion = {
  id: number;
  text: string;
  options: { key: string; label: string }[];
};
export type ValuesAnswer = { answer: string; dealbreaker: boolean };
/** question id → answer */
export type MyValues = Record<number, ValuesAnswer>;
