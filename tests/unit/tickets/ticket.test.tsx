import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Ticket } from "@/components/tickets/Ticket";

const props = {
  kind: "VIP",
  title: "Games Night",
  startsAt: "2027-01-10T18:00:00Z",
  perks: [],
};

afterEach(cleanup);

test("a paid ticket prints its short code under the QR, to type at the door", () => {
  render(<Ticket {...props} qrToken={"abcd1234" + "0".repeat(56)} />);
  expect(screen.getByTestId("ticket-code").textContent).toBe("ABCD 1234");
});

test("no code without a QR", () => {
  render(<Ticket {...props} qrToken={null} />);
  expect(screen.queryByTestId("ticket-code")).toBeNull();
});
