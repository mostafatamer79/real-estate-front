"use client";

import Image from "next/image";
import { sceneLibrary, serviceArtwork } from "./panorama-scenes";

type Props = {
  category: string;
  name: string;
  value?: string;
  onChange: (id?: string) => void;
};

export function ScenePicker({ category, name, value, onChange }: Props) {
  // Legal subtypes are fields inside their parent service's form.
  if (category.startsWith("legal_")) return null;
  const current = serviceArtwork(category, name, value);
  const automatic = serviceArtwork(category, name);
  const options = [{ ...automatic, id: undefined, caption: "تلقائي" }, ...sceneLibrary];
  return (
    <details className="rounded-xl border bg-muted/40 p-3">
      <summary className="cursor-pointer text-sm font-bold">
        صورة البانوراما
        <Image className="ms-3 inline-block h-12 w-20 rounded-lg object-cover" alt=""
          src={current.thumbnail} width={80} height={48} unoptimized />
        <span className="ms-2 text-xs text-muted-foreground">تغيير الصورة</span>
      </summary>
      <div className="mt-3 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto p-1">
        {options.map(option => (
          <button type="button" key={option.id ?? "auto"} aria-pressed={option.id === value}
            onClick={() => onChange(option.id)}
            className="rounded-lg border border-transparent p-1 text-xs aria-pressed:border-primary aria-pressed:bg-background">
            <Image className="mb-1 aspect-[3/2] w-full rounded-md object-cover" alt=""
              src={option.thumbnail} width={132} height={88} unoptimized />
            {option.caption}
          </button>
        ))}
      </div>
    </details>
  );
}
