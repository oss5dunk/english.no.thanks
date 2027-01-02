import { CalculateMetadataFunction, Composition, staticFile } from "remotion";
import { Doodle, DoodleThumb, DoodleTimeline } from "./Doodle";
import { Story, StoryThumb } from "./Story";
import { VIDEOS } from "./videos";

// Duration, fps and the timeline data come from public/<name>.json (written by export_doodle.py).
// One Doodle-<name> + DThumb-<name> pair per entry in src/videos.ts (style picks the look).
const calculateDoodle: CalculateMetadataFunction<{ readonly file: string; readonly timeline: DoodleTimeline | null }> = async ({ props }) => {
  const res = await fetch(staticFile(props.file));
  const timeline = (await res.json()) as DoodleTimeline;
  return { durationInFrames: timeline.frames, fps: timeline.fps, props: { ...props, timeline } };
};

export const MyComposition = () => {
  return (
    <>
      {VIDEOS.map((v) => (
        <Composition
          key={`d-${v.name}`}
          id={`Doodle-${v.name}`}
          component={v.style === "story" ? Story : Doodle}
          durationInFrames={1500}
          fps={30}
          width={1080}
          height={1920}
          calculateMetadata={calculateDoodle}
          defaultProps={{ file: `${v.name}.json`, timeline: null }}
        />
      ))}
      {VIDEOS.map((v) => (
        <Composition
          key={`t-${v.name}`}
          id={`DThumb-${v.name}`}
          component={v.style === "story" ? StoryThumb : DoodleThumb}
          durationInFrames={30}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={v.thumb}
        />
      ))}
    </>
  );
};
