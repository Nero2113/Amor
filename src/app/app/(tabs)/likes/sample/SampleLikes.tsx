"use client";

import { LikesYou } from "@/components/plus/LikesYou";
import { SAMPLE_LIKERS, sampleLikesActions } from "@/components/plus/sample";

/** Preview: Like back and Pass work on screen; nothing is saved. */
export function SampleLikes({ plus, failed = false }: { plus: boolean; failed?: boolean }) {
  return (
    <LikesYou
      count={SAMPLE_LIKERS.length}
      likers={plus ? SAMPLE_LIKERS : null}
      failed={failed}
      actions={sampleLikesActions}
    />
  );
}
