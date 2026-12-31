import { useMemo } from 'react';
import { AlertTriangle, Archive, Check, Eye, FileText, Trash2, X } from 'lucide-react';
import { StudioStrings } from '../i18n/translations';
import { INPUT_LIMITS } from '../utils/inputLimits';
import {
  AspectRatioId,
  BatchScriptItem,
  buildTimelinePlan,
  DurationPresetId,
  formatTimecode,
  parseBulkScriptsText,
  SAMPLE_WEEKLY_TXT_V2,
  VIDEO_SPEC,
} from '../types/studio';

interface BatchDrawerProps {
  open: boolean;
  rawBatchText: string;
  defaultTagPill: string;
  ratio: AspectRatioId;
  durationPreset: DurationPresetId;
  isExporting: boolean;
  activePreviewIndex: number | null;
  t: StudioStrings;
  onClose: () => void;
  onChangeBatchText: (next: string) => void;
  onPreviewBatchItem: (item: BatchScriptItem) => void;
  onRenderBatchZip: (items: BatchScriptItem[]) => void;
}

export function BatchDrawer({
  open,
  rawBatchText,
  defaultTagPill,
  ratio,
  durationPreset,
  isExporting,
  activePreviewIndex,
  t,
  onClose,
  onChangeBatchText,
  onPreviewBatchItem,
  onRenderBatchZip,
}: BatchDrawerProps) {
  const parsedItems = useMemo(
    () => parseBulkScriptsText(rawBatchText, defaultTagPill),
    [rawBatchText, defaultTagPill]
  );

  if (!open) return null;

  const ratioCfg = VIDEO_SPEC.ratios[ratio];
  const totalQcWarnings = parsedItems.reduce((acc, item) => acc + (item.qcIssues.length > 0 ? 1 : 0), 0);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#0a0f1e]/45 backdrop-blur-[2px]">
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#ddd8cd] bg-[#faf9f5] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={t.batchTitle}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e3dfd5] bg-white px-5 py-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-[#0a0f1e]">{t.batchTitle}</h2>
            <p className="text-xs text-[#6d6a62]">{t.batchDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="rounded-lg border border-[#ddd8cd] p-1.5 text-[#545b6b] hover:bg-[#f4f1ea] hover:text-[#0a0f1e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-[#6d6a62]">
              <span className="font-semibold text-[#0a0f1e]">
                {parsedItems.length} {t.batchVideosDetected}
              </span>
              <span aria-hidden="true">·</span>
              <span>{ratioCfg.shortLabel} · MP4 + PNG + .SRT + VO .TXT</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => onChangeBatchText(SAMPLE_WEEKLY_TXT_V2)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#0a0f1e] hover:bg-[#f4f1ea]"
              >
                <FileText className="h-3.5 w-3.5" />
                {t.batchLoadSample}
              </button>
              <button
                type="button"
                disabled={isExporting || rawBatchText.length === 0}
                onClick={() => onChangeBatchText('')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 text-xs font-medium text-[#6d6a62] hover:bg-[#f4f1ea] disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.batchClear}
              </button>
            </div>
          </div>

          <textarea
            rows={10}
            maxLength={INPUT_LIMITS.batchText}
            value={rawBatchText}
            onChange={(e) => onChangeBatchText(e.target.value)}
            disabled={isExporting}
            className="w-full rounded-xl border border-[#ddd8cd] bg-white px-4 py-3 font-mono text-xs leading-relaxed text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none disabled:opacity-60"
          />

          <div className="flex items-center justify-between gap-3">
            {totalQcWarnings > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b42318]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {totalQcWarnings} Hook · {t.qcWarnShort}
              </span>
            ) : (
              parsedItems.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1e825c]">
                  <Check className="h-3.5 w-3.5" />
                  {t.qcPassedShort}
                </span>
              )
            )}
          </div>

          <button
            type="button"
            disabled={isExporting || parsedItems.length === 0}
            onClick={() => {
              onRenderBatchZip(parsedItems);
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a0f1e] px-5 py-3 text-xs font-semibold text-white hover:bg-[#192340] disabled:opacity-50 transition-colors"
          >
            <Archive className="h-4 w-4 text-[#c9a84c]" />
            {isExporting
              ? t.batchRenderingZip
              : `${t.batchRenderAllZip} (${parsedItems.length})`}
          </button>

          {/* Queue List */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
              {t.batchQueueTitle}
            </h3>

            {parsedItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#d8d2c5] bg-white px-5 py-6 text-center text-xs text-[#6d6a62]">
                {t.batchEmpty}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#e3dfd5] bg-white divide-y divide-[#ece8df]">
                {parsedItems.map((item) => {
                  const isSelected = activePreviewIndex === item.index;
                  const itemPlan = buildTimelinePlan(item.script, durationPreset);
                  return (
                    <div
                      key={item.slug}
                      className={`flex items-center justify-between gap-3 px-4 py-3 ${
                        isSelected ? 'bg-[#f4f1ea]' : 'hover:bg-[#faf8f4]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                          <span className="font-bold text-[#0a0f1e]">
                            #{String(item.index).padStart(2, '0')}
                          </span>
                          <span className="text-[#8c6d1f] font-semibold">
                            {formatTimecode(itemPlan.totalDurationSec)}
                          </span>
                          <span className="text-[#6d6a62] truncate">{item.script.tagPill}</span>
                        </div>
                        <p className="truncate text-xs font-medium text-[#0a0f1e]">{item.script.hook}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onPreviewBatchItem(item);
                          onClose();
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold shrink-0 ${
                          isSelected
                            ? 'border-[#c9a84c] bg-[#0a0f1e] text-[#c9a84c]'
                            : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        {isSelected ? t.batchPreviewingBtn : t.batchPreviewBtn}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
