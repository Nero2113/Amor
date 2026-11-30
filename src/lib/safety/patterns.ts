/**
 * Money and off-app safety rules (English, spec §7). They only add a safety tip for the person
 * who receives the message; nobody is punished automatically. Unit-tested with real-sounding
 * examples, including ordinary talk that must not be flagged.
 */
export type SafetyFlag = "money" | "off_app";

const VERB = String.raw`\b(?:send|sent|pay|transfer|buy|give|drop|lend|borrow|credit)\b`;
const AMOUNT = String.raw`(?:₦\s?\d|\b[Nn]\s?\d{3,}|\b\d+(?:[.,]\d+)?\s?k\b|\b\d{1,3}(?:,\d{3})+\b|\b\d{4,}\b)`;
const BANK = String.raw`\b(?:gtbank|gtb|opay|palmpay|kuda|moniepoint|access\s?bank|zenith|first\s?bank|uba|wema|fidelity|sterling|union\s?bank|fcmb|stanbic|ecobank|polaris|my\s+bank)\b`;

const MONEY: RegExp[] = [
  /₦\s?\d/, // ₦5,000
  /\b[Nn]\s?\d{3,}\b/, // N5000
  new RegExp(`${VERB}[^.!?\\n]{0,30}?(?:${AMOUNT}|${BANK})`, "i"), // send me 20k, pay into my GTBank
  /\b(?:account|acct|acc)\.?\s*(?:number|no\.?|num|details)\b|\bbank\s+details\b/i,
  /\bgift\s?cards?\b|\b(?:itunes|steam|amazon|google\s?play)\s+cards?\b/i,
  /\b(?:usdt|bitcoin|btc|crypto|binance|ethereum|eth)\b/i,
];

const OFF_APP: RegExp[] = [
  /\b(?:whats\s?app|telegram|snap\s?chat|wechat|imo)\b/i,
  /(?:\+?234|\b0)[\s-]?[789][01]\d(?:[\s-]?\d){7}\b/, // Nigerian mobile numbers
];

/** Which safety tips a message (or a like note) should come with. */
export function safetyFlags(text: string): SafetyFlag[] {
  const flags: SafetyFlag[] = [];
  if (MONEY.some((r) => r.test(text))) flags.push("money");
  if (OFF_APP.some((r) => r.test(text))) flags.push("off_app");
  return flags;
}
