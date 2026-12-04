import { Download, X } from 'lucide-react';
import { StudioStrings } from '../i18n/translations';
import { AspectRatioId } from '../types/studio';

interface CoverPreviewModalProps {
  imageUrl: string | null;
  filename: string;
  ratio: AspectRatioId;
  t: StudioStrings;
  onClose: () => void;
  onDownload: () => void;
}

export function CoverPreviewModal({
  imageUrl,
  filename,
  ratio,
  t,
  onClose,
  onDownload,
}: CoverPreviewModalProps) {
  if (!imageUrl) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0f1e]/75 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-[#ddd8cd] bg-[#faf9f5] p-4 shadow-2xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0a0f1e]">
              {ratio === '9:16' ? t.coverModalTitle916 : t.coverModalTitle169}
            </h3>
            <p className="text-[11px] font-mono text-[#6d6a62] truncate">{filename}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="rounded-lg p-1.5 text-[#545b6b] hover:bg-[#ebe5d8] hover:text-[#0a0f1e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="rounded-lg border border-[#c9a84c]/40 bg-[#c9a84c]/10 px-3 py-2 text-xs text-[#0a0f1e]">
          {t.coverModalIosHint}
        </p>

        <div className="flex items-center justify-center overflow-hidden rounded-xl border border-[#ddd8cd] bg-[#0a0f1e] p-2 max-h-[58vh]">
          <img
            src={imageUrl}
            alt={filename}
            className="max-h-[54vh] w-auto rounded-lg object-contain"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0a0f1e] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#192340] transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-[#c9a84c]" />
            {t.coverModalDownloadBtn}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#ddd8cd] bg-white px-4 py-2.5 text-xs font-semibold text-[#0a0f1e] hover:bg-[#f4f1ea]"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
