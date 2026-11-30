import { describe, expect, it } from "vitest";
import { isPushEndpoint } from "@/lib/push/endpoint";

describe("push endpoints we'll send to", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QGx",
    "https://wns2-par02p.notify.windows.com/w/?token=x",
  ])("accepts the browsers' push services: %s", (url) => expect(isPushEndpoint(url)).toBe(true));
  it.each([
    "https://evil.example/collect",
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com.evil.example/x",
    "https://169.254.169.254/latest/meta-data",
    "not a url",
  ])("refuses anything else: %s", (url) => expect(isPushEndpoint(url)).toBe(false));
});
