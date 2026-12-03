import { useMemo, useState } from "react";
import type { GalleryPhoto, GallerySection } from "@shared/types";
import { GALLERY_SECTIONS } from "@shared/types";
import { timeAgo } from "@/lib/format";
import { Badge, Button, Icon, Sheet } from "@/components/ui";

/** Bibliotheque de photos de demonstration proposee par MIHINANA. */
export const PHOTO_LIBRARY = [
  "/images/interior-1.jpg",
  "/images/interior-2.jpg",
  "/images/terrace-1.jpg",
  "/images/rooftop-1.jpg",
  "/images/exterior-1.jpg",
  "/images/spot-1.jpg",
  "/images/food-1.jpg",
  "/images/food-2.jpg",
  "/images/food-3.jpg",
  "/images/food-4.jpg",
  "/images/food-5.jpg",
  "/images/food-6.jpg",
];

export function GallerySectionStrip({
  section,
  photos,
  onOpen,
}: {
  section: { key: GallerySection; label: string; hint: string };
  photos: GalleryPhoto[];
  onOpen: (photo: GalleryPhoto) => void;
}) {
  if (!photos.length) return null;
  return (
    <section>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <div>
          <h3 className="text-[0.9rem] font-bold">{section.label}</h3>
          <p className="text-[0.64rem] text-muted">{section.hint}</p>
        </div>
        <span className="text-[0.64rem] text-muted">{photos.length} photo{photos.length > 1 ? "s" : ""}</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onOpen(photo)}
            className="group relative h-32 w-44 shrink-0 overflow-hidden rounded-2xl ring-1 ring-black/5 dark:ring-white/10"
            aria-label={`Agrandir la photo ${index + 1} de ${section.label}`}
          >
            <img
              src={photo.url}
              alt={photo.caption ?? section.label}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-left text-[0.62rem] font-semibold text-white">
              {photo.caption ?? photo.authorName}
            </span>
            {!photo.approved ? (
              <span className="absolute right-2 top-2 rounded-full bg-warning px-1.5 py-0.5 text-[0.55rem] font-bold text-ink">
                A valider
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </section>
  );
}

export function GallerySections({
  photos,
  onOpen,
}: {
  photos: GalleryPhoto[];
  onOpen: (photo: GalleryPhoto) => void;
}) {
  const groups = useMemo(() => {
    return GALLERY_SECTIONS.map((section) => ({
      section,
      photos: photos.filter((photo) => photo.category === section.key),
    }));
  }, [photos]);
  const empty = groups.every((group) => group.photos.length === 0);
  if (empty) return null;
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <GallerySectionStrip
          key={group.section.key}
          section={group.section}
          photos={group.photos}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

export function Lightbox({
  photos,
  index,
  onClose,
  onIndex,
}: {
  photos: GalleryPhoto[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const photo = photos[index];
  if (!photo) return null;
  const go = (step: number) => {
    const next = (index + step + photos.length) % photos.length;
    onIndex(next);
  };
  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-ink/95 backdrop-blur">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <div className="min-w-0">
          <p className="truncate text-[0.86rem] font-bold text-white">{photo.caption ?? "Photo"}</p>
          <p className="truncate text-[0.64rem] text-white/60">
            {photo.authorName} · {timeAgo(photo.createdAt)}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        <img
          src={photo.url}
          alt={photo.caption ?? "Photo du restaurant"}
          className="max-h-full max-w-full rounded-2xl object-contain"
        />
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="icon-btn absolute left-2 top-1/2 -translate-y-1/2"
              aria-label="Photo precedente"
            >
              <Icon name="left" size={18} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="icon-btn absolute right-2 top-1/2 -translate-y-1/2"
              aria-label="Photo suivante"
            >
              <Icon name="right" size={18} />
            </button>
          </>
        ) : null}
      </div>

      <div className="space-y-2 px-4 py-4">
        <div className="flex items-center gap-2">
          <Badge color={photo.source === "restaurant" ? "#167C63" : "#B07CC6"}>
            {photo.source === "restaurant" ? "Galerie du restaurant" : "Photo communaute"}
          </Badge>
          <Badge color="#9AA3AC">
            {GALLERY_SECTIONS.find((section) => section.key === photo.category)?.label ?? "Photo"}
          </Badge>
          <span className="ml-auto text-[0.64rem] text-white/60">
            {index + 1} / {photos.length}
          </span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          {photos.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onIndex(itemIndex)}
              className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg ring-2 transition ${
                itemIndex === index ? "ring-saffron" : "ring-white/10"
              }`}
              aria-label={`Voir la photo ${itemIndex + 1}`}
            >
              <img src={item.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PhotoPicker({
  value,
  onChange,
  multiple = false,
  max = 6,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  max?: number;
}) {
  const toggle = (url: string) => {
    if (!multiple) {
      onChange(value[0] === url ? [] : [url]);
      return;
    }
    if (value.includes(url)) onChange(value.filter((item) => item !== url));
    else if (value.length < max) onChange([...value, url]);
  };

  return (
    <div>
      <div className="grid grid-cols-4 gap-1.5">
        {PHOTO_LIBRARY.map((url) => {
          const active = value.includes(url);
          return (
            <button
              key={url}
              type="button"
              onClick={() => toggle(url)}
              className={`relative h-16 overflow-hidden rounded-xl ring-2 transition ${
                active ? "ring-saffron" : "ring-transparent"
              }`}
              aria-label="Choisir cette photo"
              aria-pressed={active}
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
              {active ? (
                <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-saffron text-ink">
                  <Icon name="check" size={10} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[0.62rem] leading-relaxed text-muted">
        Photos de demonstration de la bibliotheque MIHINANA. {multiple ? `Selectionnez jusqu'a ${max} photos.` : "Selectionnez une photo."}
      </p>
    </div>
  );
}

export function GalleryUploadSheet({
  open,
  onClose,
  defaultCategory = "interieur",
  title = "Ajouter une photo",
  hint,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  defaultCategory?: GallerySection;
  title?: string;
  hint?: string;
  onSubmit: (payload: { category: GallerySection; url: string; caption: string }) => Promise<void>;
}) {
  const [category, setCategory] = useState<GallerySection>(defaultCategory);
  const [url, setUrl] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!url[0]) return;
    setBusy(true);
    try {
      await onSubmit({ category, url: url[0], caption: caption.trim() });
      setUrl([]);
      setCaption("");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <Button className="w-full" onClick={() => void submit()} disabled={busy || !url[0]}>
          {busy ? "Envoi..." : "Publier la photo"}
        </Button>
      }
    >
      {hint ? (
        <p className="rounded-2xl bg-jade/10 px-3 py-2 text-[0.68rem] leading-relaxed text-jade">
          {hint}
        </p>
      ) : null}
      <div>
        <span className="field-label">Section de la galerie</span>
        <div className="flex flex-wrap gap-1.5">
          {GALLERY_SECTIONS.map((section) => (
            <button
              key={section.key}
              type="button"
              className={`chip ${category === section.key ? "chip-active" : ""}`}
              onClick={() => setCategory(section.key)}
            >
              {section.label}
            </button>
          ))}
        </div>
      </div>
      <PhotoPicker value={url} onChange={setUrl} />
      <label className="block">
        <span className="field-label">Legende (optionnel)</span>
        <input
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          placeholder="Ex : la terrasse en fin de journee"
          className="field-input"
        />
      </label>
    </Sheet>
  );
}
