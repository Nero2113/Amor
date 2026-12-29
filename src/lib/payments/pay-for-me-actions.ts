import type { PayForMeActions } from "@/components/payments/PayForMe";
import {
  cancelPayRequestAction,
  createPayRequestAction,
  payMatchesAction,
  sendPayRequestAction,
  sharePayRequestAction,
} from "./pay-for-me";

/** Pay for me's server actions, for the event and mixer pages. */
export const payForMeActions: PayForMeActions = {
  create: createPayRequestAction,
  send: sendPayRequestAction,
  share: sharePayRequestAction,
  cancel: cancelPayRequestAction,
  matches: payMatchesAction,
};
