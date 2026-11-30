import { describe, expect, it } from "vitest";
import { safetyFlags } from "@/lib/safety/patterns";

describe("money and off-app safety flags", () => {
  it.each([
    "send me 20k",
    "Pls send me 20k abeg",
    "₦5,000",
    "N5000 for transport",
    "what's your account number",
    "my acct no is 0123456789",
    "pay into my GTBank",
    "buy me an iTunes gift card",
    "send USDT",
  ])("flags a money request: %s", (text) => {
    expect(safetyFlags(text)).toEqual(["money"]);
  });

  it.each([
    "add me on WhatsApp",
    "my whatsapp is",
    "chat on telegram",
    "0803 123 4567",
    "+234 803 123 4567",
  ])("flags a push to move off the app: %s", (text) => {
    expect(safetyFlags(text)).toEqual(["off_app"]);
  });

  it.each([
    "I was 20 minutes late",
    "I love the 1990s",
    "Opay is a company I read about",
    "see you at 5",
  ])("leaves ordinary talk alone: %s", (text) => {
    expect(safetyFlags(text)).toEqual([]);
  });

  it("can flag both", () => {
    expect(safetyFlags("send 10k to my opay 08031234567")).toEqual(["money", "off_app"]);
  });
});
