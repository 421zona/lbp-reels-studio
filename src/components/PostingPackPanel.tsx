import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, RotateCcw } from 'lucide-react';
import { StudioLang } from '../i18n/translations';
import {
  auditPostingPack,
  buildPostingPackDraft,
  PostingPackDraft,
} from '../utils/postingPack';
import { ProductAffiliateConfig, StudioMode, StudioScript } from '../types/studio';
import { INPUT_LIMITS } from '../utils/inputLimits';

interface PostingPackPanelProps {
  lang: StudioLang;
  sourceMode: StudioMode;
  script: StudioScript;
  productConfig: ProductAffiliateConfig;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for restricted iframes
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function PostingPackPanel({
  lang,
  sourceMode,
  script,
  productConfig,
}: PostingPackPanelProps) {
  const isEn = lang === 'en';

  const autoDraft = useMemo(
    () => buildPostingPackDraft(sourceMode, script, productConfig, lang),
    [sourceMode, script, productConfig, lang]
  );

  const [draft, setDraft] = useState<PostingPackDraft>(autoDraft);
  const [isManuallyEdited, setIsManuallyEdited] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Sync automatically whenever language, script, or product input changes
  useEffect(() => {
    setDraft(autoDraft);
    setIsManuallyEdited(false);
  }, [autoDraft]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const warnings = useMemo(
    () => auditPostingPack(sourceMode, script, draft, lang),
    [sourceMode, script, draft, lang]
  );

  const voWordCount = useMemo(
    () => draft.voScript.trim().split(/\s+/).filter(Boolean).length,
    [draft.voScript]
  );

  const ytTitleLen = draft.ytTitle.trim().length;

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyTextToClipboard(value);
    if (!ok) return;
    setCopiedId(id);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
  };

  const renderCopyButton = (id: string, value: string, compact = false) => {
    const isCopied = copiedId === id;
    return (
      <button
        type="button"
        onClick={() => void handleCopy(id, value)}
        className={`inline-flex items-center gap-1 rounded-md border font-semibold transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
        } ${
          isCopied
            ? 'border-[#1e825c] bg-[#1e825c] text-white'
            : 'border-[#0a0f1e] bg-[#0a0f1e] text-[#c9a84c] hover:bg-[#192340]'
        }`}
      >
        {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        {isCopied ? (isEn ? 'Copied' : 'Tersalin') : 'Copy'}
      </button>
    );
  };

  const threadLabels = isEn
    ? ([
        'Bubble 1 · Hook + Watch Video CTA',
        'Bubble 2 · Ready Example + [...] Pattern',
        'Bubble 3 · Reply-Trigger Question',
      ] as const)
    : ([
        'Balon 1 · Hook + Ajakan Simak',
        'Balon 2 · Contoh Jadi + Pola [...]',
        'Balon 3 · Pertanyaan Pemicu Balasan',
      ] as const);

  return (
    <div className="flex flex-1 flex-col gap-2.5 min-h-0 overflow-y-auto pr-1">
      {/* Header + Auto-Audit */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-[#0a0f1e]">
              {isEn
                ? 'Auto Quality Check · Ready-to-Post Copy Pack'
                : 'Cek Kualitas Otomatis · Paket Teks Siap Posting'}
            </h2>
            <p className="text-[11px] text-[#6d6a62]">
              {isEn
                ? `Auto-generated from ${
                    sourceMode === 'product' ? 'Product / Affiliate Mode' : 'Education / Script Mode'
                  } · 1-click Copy per box`
                : `Disusun otomatis dari ${
                    sourceMode === 'product' ? 'Mode Produk / Affiliate' : 'Mode Edukasi / Teks'
                  } · 1 klik Copy per kotak`}
            </p>
          </div>
          {isManuallyEdited && (
            <button
              type="button"
              onClick={() => {
                setDraft(autoDraft);
                setIsManuallyEdited(false);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#ddd8cd] bg-[#f4f1ea] px-2 py-1 text-[11px] font-semibold text-[#0a0f1e] hover:bg-[#ebe5d8] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        {warnings.length > 0 ? (
          <div className="space-y-1.5">
            {warnings.map((w) => (
              <div
                key={w.id}
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#d97706]/45 bg-[#fef3c7] px-2.5 py-2 text-[11px] font-medium text-[#92400e]"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-[#d97706] mt-0.5 shrink-0" />
                <span>{w.message}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 rounded-lg border border-[#1e825c]/30 bg-[#1e825c]/[0.08] px-2.5 py-1.5 text-[11px] font-semibold text-[#145c41]">
            <Check className="h-3.5 w-3.5 text-[#1e825c] shrink-0" />
            <span>
              {isEn
                ? `Auto-audit passed: Hook metric synced & YT Shorts title safe (${ytTitleLen}/55 chars).`
                : `Lolos audit otomatis: angka Hook sinkron & Judul YT Shorts aman (${ytTitleLen}/55 kar).`}
            </span>
          </div>
        )}
      </div>

      {/* 1. Pure VO Script (~40-45 words) */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-[#0a0f1e]">
              {isEn ? '1. Pure VO Script (AI TTS)' : '1. Naskah VO Murni (AI TTS)'}
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#6d6a62] tabular-nums">
              {voWordCount} {isEn ? 'words' : 'kata'}
            </span>
          </div>
          {renderCopyButton('vo', draft.voScript)}
        </div>
        <textarea
          rows={3}
          maxLength={INPUT_LIMITS.postingVo}
          value={draft.voScript}
          onChange={(e) => {
            setIsManuallyEdited(true);
            setDraft((prev) => ({ ...prev, voScript: e.target.value }));
          }}
          className="w-full resize-none rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2.5 py-2 text-xs leading-relaxed text-[#0a0f1e] focus:border-[#0a0f1e] focus:bg-white focus:outline-none"
        />
      </div>

      {/* 2. IG Reels Caption */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0a0f1e]">
            {isEn ? '2. IG Reels Caption' : '2. Caption IG Reels'}
          </span>
          {renderCopyButton('ig-caption', draft.igCaption)}
        </div>
        <textarea
          rows={5}
          maxLength={INPUT_LIMITS.postingCaption}
          value={draft.igCaption}
          onChange={(e) => {
            setIsManuallyEdited(true);
            setDraft((prev) => ({ ...prev, igCaption: e.target.value }));
          }}
          className="w-full resize-none rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2.5 py-2 text-xs leading-relaxed text-[#0a0f1e] focus:border-[#0a0f1e] focus:bg-white focus:outline-none"
        />
      </div>

      {/* 3. YouTube Shorts Title (max 45-55 chars) */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-[#0a0f1e]">
              {isEn ? '3. YouTube Shorts Title' : '3. Judul YouTube Shorts'}
            </span>
            <span
              className={`font-mono text-[10px] font-bold tabular-nums ${
                ytTitleLen > 55 ? 'text-[#b45309]' : 'text-[#1e825c]'
              }`}
            >
              {ytTitleLen}/55 {isEn ? 'chars' : 'kar'}
            </span>
          </div>
          {renderCopyButton('yt-title', draft.ytTitle)}
        </div>
        <input
          type="text"
          maxLength={INPUT_LIMITS.postingYtTitle}
          value={draft.ytTitle}
          onChange={(e) => {
            setIsManuallyEdited(true);
            setDraft((prev) => ({ ...prev, ytTitle: e.target.value }));
          }}
          className={`w-full rounded-lg border px-2.5 py-2 text-xs font-semibold text-[#0a0f1e] focus:bg-white focus:outline-none ${
            ytTitleLen > 55
              ? 'border-[#d97706] bg-[#fef3c7]/40 focus:border-[#d97706]'
              : 'border-[#ddd8cd] bg-[#faf9f5] focus:border-[#0a0f1e]'
          }`}
        />
      </div>

      {/* 4. YouTube Shorts Description */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0a0f1e]">
            {isEn ? '4. YouTube Shorts Description' : '4. Deskripsi YouTube Shorts'}
          </span>
          {renderCopyButton('yt-desc', draft.ytDescription)}
        </div>
        <textarea
          rows={4}
          maxLength={INPUT_LIMITS.postingYtDesc}
          value={draft.ytDescription}
          onChange={(e) => {
            setIsManuallyEdited(true);
            setDraft((prev) => ({ ...prev, ytDescription: e.target.value }));
          }}
          className="w-full resize-none rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2.5 py-2 text-xs leading-relaxed text-[#0a0f1e] focus:border-[#0a0f1e] focus:bg-white focus:outline-none"
        />
      </div>

      {/* 5. 4 Standalone YouTube Shorts Tag Boxes (1 tag per box, zero commas) */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0a0f1e]">
            {isEn
              ? '5. 4 YouTube Shorts Tags (Paste Individually, No Commas)'
              : '5. 4 Tag YouTube Shorts (Tempel Satuan Tanpa Koma)'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {draft.ytTags.map((tag, idx) => (
            <div
              key={`yt-tag-${idx}`}
              className="flex items-center gap-1.5 rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2 py-1.5"
            >
              <span className="font-mono text-[10px] font-bold text-[#8c6d1f] shrink-0">
                #{idx + 1}
              </span>
              <input
                type="text"
                maxLength={INPUT_LIMITS.postingTag}
                value={tag}
                onChange={(e) => {
                  const val = e.target.value.replace(/,/g, '');
                  setIsManuallyEdited(true);
                  setDraft((prev) => {
                    const nextTags = [...prev.ytTags] as [string, string, string, string];
                    nextTags[idx] = val;
                    return { ...prev, ytTags: nextTags };
                  });
                }}
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-[#0a0f1e] focus:outline-none"
              />
              {renderCopyButton(`yt-tag-${idx}`, tag.replace(/,/g, '').trim(), true)}
            </div>
          ))}
        </div>
      </div>

      {/* 6. 3 Standalone Threads Bubbles */}
      <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-2 shrink-0">
        <span className="block text-xs font-bold text-[#0a0f1e]">
          {isEn
            ? '6. 3 Threads Post Bubbles (Copy Individually)'
            : '6. 3 Balon Utas Threads (Copy Satuan)'}
        </span>
        <div className="space-y-2">
          {threadLabels.map((label, idx) => (
            <div
              key={`threads-${idx}`}
              className="rounded-lg border border-[#e3dfd5] bg-[#faf9f5] p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#545b6b]">{label}</span>
                {renderCopyButton(`threads-${idx}`, draft.threadsBubbles[idx], true)}
              </div>
              <textarea
                rows={idx === 1 ? 3 : 2}
                maxLength={INPUT_LIMITS.postingThread}
                value={draft.threadsBubbles[idx]}
                onChange={(e) => {
                  const val = e.target.value;
                  setIsManuallyEdited(true);
                  setDraft((prev) => {
                    const nextBubbles = [...prev.threadsBubbles] as [string, string, string];
                    nextBubbles[idx] = val;
                    return { ...prev, threadsBubbles: nextBubbles };
                  });
                }}
                className="w-full resize-none rounded-md border border-[#ddd8cd] bg-white px-2.5 py-1.5 text-xs leading-relaxed text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
