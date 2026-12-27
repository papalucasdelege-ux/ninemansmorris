import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { DWARF_NAMES, SNOW_WHITE_NAME } from '../game/story.ts';
import type { DwarfId, Language } from '../game/types.ts';

export type CharacterPortraitId = 'snow-white' | DwarfId;

const ALL_CHARACTER_IDS: CharacterPortraitId[] = [
  'snow-white',
  'doc',
  'grumpy',
  'happy',
  'bashful',
  'sleepy',
  'sneezy',
  'dopey',
];

const GALLERY_TEXT: Record<
  Language,
  {
    title: string;
    subtitle: string;
    transparent: string;
    blackBg: string;
    download: string;
    downloadAll: string;
    close: string;
    rendering: string;
  }
> = {
  en: {
    title: 'Character Pictures for Video',
    subtitle: 'High-resolution PNG cutouts rendered straight from the 3D figures.',
    transparent: 'Transparent PNG',
    blackBg: 'Black Background',
    download: 'Download',
    downloadAll: 'Download All 8',
    close: 'Close gallery',
    rendering: 'Rendering...',
  },
  de: {
    title: 'Figurenbilder für Videos',
    subtitle: 'Hochauflösende PNG-Bilder direkt aus den 3D-Figuren gerendert.',
    transparent: 'Transparenter Hintergrund',
    blackBg: 'Schwarzer Hintergrund',
    download: 'Herunterladen',
    downloadAll: 'Alle 8 laden',
    close: 'Galerie schließen',
    rendering: 'Wird gerendert...',
  },
  fr: {
    title: 'Images des personnages (vidéo)',
    subtitle: 'PNG haute résolution rendus directement depuis les figurines 3D.',
    transparent: 'PNG transparent',
    blackBg: 'Fond noir',
    download: 'Télécharger',
    downloadAll: 'Tout télécharger (8)',
    close: 'Fermer la galerie',
    rendering: 'Rendu en cours...',
  },
};

function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface CharacterGalleryModalProps {
  open: boolean;
  language: Language;
  onClose: () => void;
  onRenderPortrait: (id: CharacterPortraitId, transparent: boolean) => string | null;
}

export function CharacterGalleryModal({
  open,
  language,
  onClose,
  onRenderPortrait,
}: CharacterGalleryModalProps) {
  const [transparentBg, setTransparentBg] = useState(true);
  const [portraits, setPortraits] = useState<Partial<Record<CharacterPortraitId, string>>>({});
  const [loading, setLoading] = useState(false);

  const text = GALLERY_TEXT[language];

  // Capture all 8 studio portraits sequentially when opened or background mode changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setPortraits({});

    // Yield slightly so the modal frame paints first before synchronous WebGL captures
    const timer = window.setTimeout(() => {
      const next: Partial<Record<CharacterPortraitId, string>> = {};
      for (const id of ALL_CHARACTER_IDS) {
        if (cancelled) return;
        const url = onRenderPortrait(id, transparentBg);
        if (url) next[id] = url;
      }
      if (!cancelled) {
        setPortraits(next);
        setLoading(false);
      }
    }, 40);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, transparentBg, onRenderPortrait]);

  if (!open) return null;

  const getName = (id: CharacterPortraitId): string =>
    id === 'snow-white' ? SNOW_WHITE_NAME[language] : DWARF_NAMES[language][id];

  const handleDownloadOne = (id: CharacterPortraitId) => {
    const url = portraits[id] ?? onRenderPortrait(id, transparentBg);
    if (!url) return;
    const suffix = transparentBg ? 'transparent' : 'black';
    triggerDownload(url, `${id}-${suffix}.png`);
  };

  const handleDownloadAll = () => {
    const suffix = transparentBg ? 'transparent' : 'black';
    ALL_CHARACTER_IDS.forEach((id, idx) => {
      window.setTimeout(() => {
        const url = portraits[id] ?? onRenderPortrait(id, transparentBg);
        if (url) triggerDownload(url, `${id}-${suffix}.png`);
      }, idx * 220);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={text.title}
    >
      <div
        className="hud-surface flex max-h-[88vh] w-full max-w-[780px] flex-col overflow-hidden rounded-xl text-[#f4ede2]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#dab986]/20 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f7ebd4]">{text.title}</h2>
            <p className="mt-0.5 text-xs text-[#bfa988]">{text.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={text.close}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#ccb99b] transition-colors hover:bg-white/10 hover:text-[#fff5e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode & Bulk Download Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dab986]/15 px-5 py-3">
          <div className="flex gap-1 rounded-lg bg-black/35 p-1">
            <button
              type="button"
              onClick={() => setTransparentBg(true)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                transparentBg
                  ? 'bg-[#d9b166] text-[#1d140e]'
                  : 'text-[#d4bfa0] hover:text-[#fff5e4]'
              }`}
            >
              {text.transparent}
            </button>
            <button
              type="button"
              onClick={() => setTransparentBg(false)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                !transparentBg
                  ? 'bg-[#d9b166] text-[#1d140e]'
                  : 'text-[#d4bfa0] hover:text-[#fff5e4]'
              }`}
            >
              {text.blackBg}
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={loading}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#d9b166] px-3.5 py-2 text-xs font-semibold text-[#1d140e] transition-colors hover:bg-[#e5c27b] disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{text.downloadAll}</span>
          </button>
        </div>

        {/* 8-Portrait Grid */}
        <div className="wood-scroll grid flex-1 grid-cols-2 gap-3.5 overflow-y-auto p-5 sm:grid-cols-4">
          {ALL_CHARACTER_IDS.map((id) => {
            const url = portraits[id];
            return (
              <div
                key={id}
                className="flex flex-col overflow-hidden rounded-lg border border-[#dab986]/18 bg-black/45"
              >
                <div
                  className="relative aspect-square w-full overflow-hidden"
                  style={
                    transparentBg
                      ? {
                          backgroundImage:
                            'linear-gradient(45deg, #1b1b1b 25%, transparent 25%), linear-gradient(-45deg, #1b1b1b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1b1b 75%), linear-gradient(-45deg, transparent 75%, #1b1b1b 75%)',
                          backgroundSize: '16px 16px',
                          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          backgroundColor: '#111111',
                        }
                      : { backgroundColor: '#000000' }
                  }
                >
                  {url ? (
                    <img
                      src={url}
                      alt={getName(id)}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[11px] text-[#ab9576]">
                      {text.rendering}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <span className="truncate text-xs font-medium text-[#f2e6d0]">
                    {getName(id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadOne(id)}
                    disabled={!url}
                    title={text.download}
                    aria-label={`${text.download} ${getName(id)}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#dab986]/25 text-[#ffd56a] transition-colors hover:bg-white/10 disabled:opacity-35"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
