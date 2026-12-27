"use client";

import Image from "next/image";
import { useState } from "react";
import type { sceneFor } from "./panorama-scenes";
import styles from "./scene-picture.module.css";

type Artwork = Pick<ReturnType<typeof sceneFor>, "src" | "mobile" | "thumbnail">;

// Key by scene so an earlier request can never replace a later selection.
export function ScenePicture({ scene }: { scene: Artwork }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <Image className={styles.preview} src={scene.thumbnail} fill alt="" unoptimized loading="eager" />
      <picture>
        <source media="(max-width: 760px) and (orientation: portrait)" srcSet={scene.mobile} />
        <Image className={loaded ? styles.current : styles.pending} src={scene.src}
          fill unoptimized alt="" loading="eager" fetchPriority="high"
          onLoad={() => setLoaded(true)} onError={() => setLoaded(false)} />
      </picture>
    </>
  );
}
