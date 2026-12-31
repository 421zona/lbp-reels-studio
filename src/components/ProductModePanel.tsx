import { useRef, useState } from 'react';
import { ImagePlus, ShieldCheck, Trash2 } from 'lucide-react';
import { StudioStrings } from '../i18n/translations';
import { ProductAffiliateConfig, ProductVisualStyle } from '../types/studio';
import { INPUT_LIMITS } from '../utils/inputLimits';

interface ProductModePanelProps {
  config: ProductAffiliateConfig;
  isExporting: boolean;
  t: StudioStrings;
  onChangeConfig: (next: ProductAffiliateConfig) => void;
  onAddPhotos: (files: FileList | File[]) => void;
  onRemovePhoto: (photoId: string) => void;
}

export function ProductModePanel({
  config,
  isExporting,
  t,
  onChangeConfig,
  onAddPhotos,
  onRemovePhoto,
}: ProductModePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const patch = (partial: Partial<ProductAffiliateConfig>) => {
    onChangeConfig({ ...config, ...partial });
  };

  return (
    <div className="flex flex-1 flex-col gap-2.5 min-h-0 overflow-y-auto pr-0.5">
      {/* 1. Compact Visual Style Switch: Cinemagraph 15 Detik | Multi-Slide Showcase */}
      <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#ebe7dd] p-1 shrink-0">
        {(
          [
            { id: 'cinemagraph', label: t.productStyleCinemagraph },
            { id: 'multi_slide', label: t.productStyleMulti },
          ] as Array<{ id: ProductVisualStyle; label: string }>
        ).map((item) => {
          const active = config.style === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={isExporting}
              onClick={() => patch({ style: item.id })}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0a0f1e] text-[#c9a84c]'
                  : 'text-[#545b6b] hover:text-[#0a0f1e]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 2. Local Photo Dropzone (1-4 JPG/PNG/WebP via URL.createObjectURL) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isExporting) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (isExporting || !e.dataTransfer.files?.length) return;
          onAddPhotos(e.dataTransfer.files);
        }}
        className={`rounded-xl border border-dashed px-3 py-2.5 transition-colors shrink-0 space-y-2 ${
          dragging
            ? 'border-[#c9a84c] bg-[#c9a84c]/10'
            : 'border-[#cfc8ba] bg-white hover:border-[#0a0f1e]/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          disabled={isExporting || config.photos.length >= 4}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              onAddPhotos(e.target.files);
            }
            e.target.value = '';
          }}
        />

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0a0f1e] truncate">
              {t.productUploadTitle} ({config.photos.length}/4)
            </p>
            <p className="text-[11px] text-[#6d6a62] truncate">{t.productUploadHint}</p>
          </div>

          <button
            type="button"
            disabled={isExporting || config.photos.length >= 4}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a0f1e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#192340] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#c9a84c]" />
            {t.chooseFile}
          </button>
        </div>

        {/* Uploaded Local Thumbnails Strip */}
        {config.photos.length > 0 && (
          <div className="grid grid-cols-4 gap-2 pt-0.5">
            {config.photos.map((photo, idx) => (
              <div
                key={photo.id}
                className="group relative aspect-square overflow-hidden rounded-lg border border-[#e3dfd5] bg-[#f4f1ea]"
              >
                <img
                  src={photo.url}
                  alt={photo.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-1 top-1 rounded bg-[#0a0f1e]/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#c9a84c]">
                  {idx + 1}
                </span>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => onRemovePhoto(photo.id)}
                  aria-label="Hapus foto"
                  className="absolute right-1 top-1 rounded bg-[#0a0f1e]/80 p-1 text-white hover:bg-[#e84c4c]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Light Sharia Compliance Reminder */}
        <div className="flex items-start gap-1.5 text-[11px] text-[#145c41]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#1e825c] mt-0.5 shrink-0" />
          <span>{t.productShariaNote}</span>
        </div>
      </div>

      {/* 3. Compact Product Form Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="prod-name" className="text-[11px] font-semibold text-[#0a0f1e]">
            {t.productNameLabel}
          </label>
          <input
            id="prod-name"
            type="text"
            maxLength={INPUT_LIMITS.productName}
            value={config.productName}
            onChange={(e) => patch({ productName: e.target.value })}
            className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 text-xs font-medium text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="prod-compare" className="text-[11px] font-semibold text-[#0a0f1e]">
            {t.productValueCompareLabel}
          </label>
          <input
            id="prod-compare"
            type="text"
            maxLength={INPUT_LIMITS.productValueCompare}
            value={config.valueCompare}
            placeholder={t.productValueComparePlaceholder}
            onChange={(e) => patch({ valueCompare: e.target.value })}
            className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 font-mono text-xs text-[#0a0f1e] placeholder:text-[#9c9689] focus:border-[#0a0f1e] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="prod-price" className="text-[11px] font-semibold text-[#0a0f1e]">
            {t.productPriceLabel}
          </label>
          <input
            id="prod-price"
            type="text"
            maxLength={INPUT_LIMITS.productPrice}
            value={config.pricePromo}
            onChange={(e) => patch({ pricePromo: e.target.value })}
            className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1e825c] focus:border-[#0a0f1e] focus:outline-none"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="prod-highlights" className="text-[11px] font-semibold text-[#0a0f1e]">
            {t.productHighlightsLabel}
          </label>
          <textarea
            id="prod-highlights"
            rows={2}
            maxLength={INPUT_LIMITS.productHighlights}
            value={config.highlights}
            placeholder={t.productHighlightsPlaceholder}
            onChange={(e) => patch({ highlights: e.target.value })}
            className="w-full resize-none rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 text-xs leading-relaxed text-[#0a0f1e] placeholder:text-[#9c9689] focus:border-[#0a0f1e] focus:outline-none"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="prod-cta" className="text-[11px] font-semibold text-[#0a0f1e]">
            {t.productCtaLabel}
          </label>
          <input
            id="prod-cta"
            type="text"
            maxLength={INPUT_LIMITS.productCta}
            value={config.ctaLink}
            placeholder={t.productCtaPlaceholder}
            onChange={(e) => patch({ ctaLink: e.target.value })}
            className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#0a0f1e] placeholder:text-[#9c9689] focus:border-[#0a0f1e] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
