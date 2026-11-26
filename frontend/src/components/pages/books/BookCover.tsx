import { useState } from "react"

import type { Book } from "@/data/types"
import { searchTitle } from "@/lib/books"
import { coverSrc } from "@/lib/bookSearch"
import { cn } from "@/lib/utils"

// A steady colour per title, so a book without a cover always looks the same.
function titleHue(title: string) {
  let h = 0
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

// The cover image, over a drawn cover that shows while it loads and stays
// when there is no image. Text scales with the cover's width.
export function BookCover({
  book,
  size = "M",
  under,
  className,
}: {
  book: Pick<Book, "title" | "author" | "coverUrl">
  size?: "S" | "M" | "L"
  // A smaller size that's likely cached already (from a list), shown until `size` loads.
  under?: "S" | "M"
  className?: string
}) {
  const src = book.coverUrl ? coverSrc(book.coverUrl, size) : null
  const underSrc = book.coverUrl && under ? coverSrc(book.coverUrl, under) : null
  const [loaded, setLoaded] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const hue = titleHue(book.title)

  return (
    <div
      className={cn("relative aspect-2/3 overflow-hidden rounded-md bg-muted @container", className)}
    >
      <div
        className="absolute inset-0 flex flex-col justify-between py-[9cqw] pr-[8cqw] pl-[12cqw]"
        style={{ background: `linear-gradient(155deg, hsl(${hue} 42% 34%), hsl(${(hue + 35) % 360} 48% 16%))` }}
      >
        <div className="line-clamp-5 font-serif leading-[1.15] font-semibold text-balance text-white/90" style={{ fontSize: "12cqw" }}>
          {searchTitle(book.title)}
        </div>
        <div className="line-clamp-2 leading-tight text-white/60" style={{ fontSize: "8.5cqw" }}>
          {book.author}
        </div>
      </div>
      {underSrc && underSrc !== src && failed !== underSrc ? (
        <img src={underSrc} alt="" onError={() => setFailed(underSrc)} className="absolute inset-0 size-full object-cover" />
      ) : null}
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-300",
            loaded === src ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
      {/* Spine shading and a hairline edge, so every cover reads as a book. */}
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(90deg,rgb(0_0_0/0.35),rgb(255_255_255/0.08)_3%,transparent_8%)] ring-1 ring-white/10 ring-inset" />
    </div>
  )
}
