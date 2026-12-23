import { Rocket } from "lucide-react";
import { useState } from "react";
import { config } from "../config";
import { type BubbleSize, colorForSlug, IconBubble } from "../ui/IconBubble";
import { appIconUrl } from "./appUrl";

/** The app's `icon.svg` on a tile whose colour belongs to the app, or a default icon when it has none. */
export function AppIcon({ slug, size = "m" }: { slug: string; size?: BubbleSize }) {
  const [failed, setFailed] = useState(false);
  return (
    <IconBubble color={colorForSlug(slug)} size={size} icon={failed ? Rocket : undefined}>
      {!failed && (
        <img
          src={appIconUrl(config.basePath, slug)}
          alt=""
          className="size-3/5 object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </IconBubble>
  );
}
