import { Composition } from "remotion";
import { LaunchVideo, DURATION } from "./LaunchVideo";

// One composition per shape: vertical for Reels/TikTok/Status, landscape for X/LinkedIn/YouTube.
export const RemotionRoot = () => (
  <>
    <Composition
      id="AmorLaunchVertical"
      component={LaunchVideo}
      durationInFrames={DURATION}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ layout: "vertical" as const }}
    />
    <Composition
      id="AmorLaunchLandscape"
      component={LaunchVideo}
      durationInFrames={DURATION}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ layout: "landscape" as const }}
    />
  </>
);
