import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Plus,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  encodeMonoWav,
  encodeStereoWav,
  FOLEY_SPECS,
  foleyPlayer,
  FoleySoundId,
  getFoleySamples,
  renderSharedMasterAudio,
} from '../audio/foleyEngine';
import { triggerBrowserDownload } from '../export/videoExporter';
import { StudioLang, StudioStrings } from '../i18n/translations';
import { INPUT_LIMITS } from '../utils/inputLimits';
import {
  ARCHETYPE_OPTIONS,
  AspectRatioId,
  BlockKind,
  BRAND_KIT_PRESETS,
  BrandKitConfig,
  checkHookJargon,
  DURATION_PRESETS,
  DurationPresetId,
  formatTimecode,
  MOTION_COMPONENT_CATALOG,
  MotionArchetypeId,
  replaceHookJargon,
  ScriptBlock,
  serializeScriptToText,
  StudioScript,
  TimelinePlan,
  VIDEO_SPEC,
} from '../types/studio';

type AdvancedTabId = 'audio' | 'scenes' | 'design';

interface AdvancedDrawerProps {
  open: boolean;
  lang: StudioLang;
  t: StudioStrings;
  script: StudioScript;
  plan: TimelinePlan;
  ratio: AspectRatioId;
  durationPreset: DurationPresetId;
  archetype: MotionArchetypeId;
  brandKit: BrandKitConfig;
  isExporting: boolean;
  onClose: () => void;
  onChangeRatio: (ratio: AspectRatioId) => void;
  onChangeDuration: (preset: DurationPresetId) => void;
  onChangeArchetype: (arch: MotionArchetypeId) => void;
  onChangeBrandKit: (next: BrandKitConfig) => void;
  onUpdateScript: (nextRawText: string) => void;
  onJumpToTime: (sec: number) => void;
}

export function AdvancedDrawer({
  open,
  lang,
  t,
  script,
  plan,
  ratio,
  durationPreset,
  archetype,
  brandKit,
  isExporting,
  onClose,
  onChangeRatio,
  onChangeDuration,
  onChangeArchetype,
  onChangeBrandKit,
  onUpdateScript,
  onJumpToTime,
}: AdvancedDrawerProps) {
  const [tab, setTab] = useState<AdvancedTabId>('audio');

  if (!open) return null;

  const hookJargonMatches = checkHookJargon(script.hook);

  const commitScript = (nextScript: StudioScript) => {
    onUpdateScript(serializeScriptToText(nextScript));
  };

  const handleUpdateBlock = (index: number, patch: Partial<ScriptBlock>) => {
    const nextBlocks = script.blocks.map((b, i) => (i === index ? { ...b, ...patch } : b));
    commitScript({ ...script, blocks: nextBlocks });
  };

  const handleAddBlock = () => {
    const nextBlock: ScriptBlock = {
      id: `blk-${script.blocks.length + 1}`,
      kind: 'step',
      rawLine: 'Tambahkan poin edukasi baru yang ringkas dan tajam.',
      primary: 'Tambahkan poin edukasi baru yang ringkas dan tajam.',
    };
    commitScript({ ...script, blocks: [...script.blocks, nextBlock] });
  };

  const handleRemoveBlock = (index: number) => {
    if (script.blocks.length <= 1) return;
    commitScript({
      ...script,
      blocks: script.blocks.filter((_, i) => i !== index),
    });
  };

  const handleDownloadSingleWav = (soundId: FoleySoundId, name: string) => {
    try {
      const samples = getFoleySamples(soundId, VIDEO_SPEC.sampleRate);
      const wav = encodeMonoWav(samples, VIDEO_SPEC.sampleRate);
      const safeName = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerBrowserDownload(wav, `lbp-foley-${safeName}-44k1-mono.wav`);
    } catch {
      // Ignore download failure in restricted preview frames
    }
  };

  const handleDownloadFullWav = async () => {
    try {
      const master = await renderSharedMasterAudio(plan, VIDEO_SPEC.sampleRate);
      const wav = encodeStereoWav(master.samples, master.sampleRate);
      const durTag = `${Math.round(plan.totalDurationSec)}s`;
      triggerBrowserDownload(wav, `lbp-true-silence-foley-${durTag}-48k-stereo.wav`);
    } catch {
      // Ignore download failure in restricted preview frames
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#0a0f1e]/45 backdrop-blur-[2px]">
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#ddd8cd] bg-[#faf9f5] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={t.advancedTitle}
      >
        {/* Sheet Header */}
        <div className="border-b border-[#e3dfd5] bg-white px-5 pt-4 pb-3 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0a0f1e]">{t.advancedTitle}</h2>
              <p className="text-[11px] font-mono text-[#6d6a62] tabular-nums">
                {ratio} · {formatTimecode(plan.totalDurationSec)} ·{' '}
                {archetype === 'AUTO' ? 'Auto-Sync' : `Archetype ${archetype}`} ·{' '}
                {script.blocks.length} {t.blocksLabel}
              </p>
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

          {/* 3 Tabs: Suara & Durasi | Edit Adegan | Desain & QC */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#f4f1ea] p-1">
            {(
              [
                { id: 'audio', label: t.tabAudioDuration },
                { id: 'scenes', label: t.tabEditScenes },
                { id: 'design', label: t.tabDesignQc },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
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
        </div>

        {/* Scrollable Sheet Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* TAB 1: SUARA & DURASI */}
          {tab === 'audio' && (
            <>
              {/* Aspect Ratio */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
                  {t.ratioLabel}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(['9:16', '16:9'] as AspectRatioId[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={isExporting}
                      onClick={() => onChangeRatio(r)}
                      className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                        ratio === r
                          ? 'border-[#c9a84c] bg-[#0a0f1e] text-white'
                          : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        {r === '9:16' ? '9:16 Reels / Shorts' : '16:9 YouTube Long'}
                      </div>
                      <div
                        className={`text-[11px] font-mono ${
                          ratio === r ? 'text-[#c9a84c]' : 'text-[#6d6a62]'
                        }`}
                      >
                        {r === '9:16' ? '1080×1920 · Cover 4:5' : '1920×1080 · Thumb 16:9'}
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Duration Presets */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
                  {t.durationLabel}
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isExporting}
                      onClick={() => onChangeDuration(preset.id)}
                      className={`rounded-lg border px-2.5 py-2 font-mono text-xs font-semibold transition-colors ${
                        durationPreset === preset.id
                          ? 'border-[#c9a84c] bg-[#0a0f1e] text-[#c9a84c]'
                          : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  ))}
                </div>
              </section>

              {/* True-Silence Foley Panel */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-bold text-[#0a0f1e]">{t.foleySectionTitle}</h3>
                    <p className="text-xs text-[#6d6a62]">{t.foleySectionDesc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadFullWav}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a0f1e] px-3 py-2 text-xs font-semibold text-white hover:bg-[#192340] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[#c9a84c]" />
                    {t.downloadFullWav} ({formatTimecode(plan.totalDurationSec)})
                  </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#e3dfd5] bg-white divide-y divide-[#ece8df]">
                  {FOLEY_SPECS.map((spec) => (
                    <div
                      key={spec.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0a0f1e]">{spec.name}</span>
                          <span className="font-mono text-[11px] font-semibold text-[#8c6d1f]">
                            {spec.durationMs}ms
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6d6a62] truncate">{spec.role}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => foleyPlayer.play(spec.id, 1.0)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#0a0f1e] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0a0f1e] hover:bg-[#f4f1ea]"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-[#1e825c]" />
                          {t.testSound}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleWav(spec.id, spec.name)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#ddd8cd] bg-[#f4f1ea] px-2.5 py-1.5 text-xs font-semibold text-[#0a0f1e] hover:bg-[#ebe5d8]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          .WAV
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: EDIT ADEGAN (Individual 6+ Line Editor) */}
          {tab === 'scenes' && (
            <div className="space-y-4">
              {/* Tag Pill */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0a0f1e]">{t.tagPillLabel}</label>
                <input
                  type="text"
                  value={script.tagPill}
                  maxLength={36}
                  onChange={(e) => commitScript({ ...script, tagPill: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-2 font-mono text-xs uppercase text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none"
                />
              </div>

              {/* Hook */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#0a0f1e]">{t.hookLabel}</label>
                  <button
                    type="button"
                    onClick={() => onJumpToTime(0.8)}
                    className="font-mono text-[11px] font-semibold text-[#8c6d1f] hover:underline"
                  >
                    {t.jumpToScene}
                  </button>
                </div>
                <textarea
                  rows={2}
                  maxLength={INPUT_LIMITS.hook}
                  value={script.hook}
                  onChange={(e) => commitScript({ ...script, hook: e.target.value })}
                  className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-2 text-xs text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none"
                />
              </div>

              {/* Konsep */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0a0f1e]">{t.konsepLabel}</label>
                <input
                  type="text"
                  maxLength={INPUT_LIMITS.konsep}
                  value={script.konsep}
                  onChange={(e) => commitScript({ ...script, konsep: e.target.value })}
                  className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-2 text-xs text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none"
                />
              </div>

              {/* Dynamic Middle Scene Blocks */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
                    Adegan Isi ({script.blocks.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddBlock}
                    className="inline-flex items-center gap-1 rounded-md border border-[#c9a84c] bg-[#0a0f1e] px-2.5 py-1 text-[11px] font-semibold text-[#c9a84c] hover:bg-[#192340]"
                  >
                    <Plus className="h-3 w-3" />
                    {t.addBlockBtn.replace('+ ', '')}
                  </button>
                </div>

                {script.blocks.map((blk, idx) => {
                  const seg = plan.segments.find((s) => s.kind === 'block' && s.blockIndex === idx);
                  return (
                    <div
                      key={`${blk.id}-${idx}`}
                      className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#8c6d1f]">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <select
                            value={blk.kind}
                            onChange={(e) => {
                              const nextKind = e.target.value as BlockKind;
                              handleUpdateBlock(idx, {
                                kind: nextKind,
                                secondary:
                                  nextKind === 'vs'
                                    ? blk.secondary || 'Pola LBP terstruktur'
                                    : nextKind === 'angka'
                                    ? blk.secondary || 'LEBIH RELEVAN'
                                    : undefined,
                              });
                            }}
                            className="rounded border border-[#ddd8cd] bg-[#faf9f5] px-2 py-1 font-mono text-[11px] font-semibold text-[#0a0f1e]"
                          >
                            <option value="step">Langkah</option>
                            <option value="prompt">PROMPT: Terminal</option>
                            <option value="vs">VS: Split</option>
                            <option value="angka">ANGKA: Hero 92px</option>
                            <option value="hening">HENING: 0.35d</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-2">
                          {seg && (
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToTime(Math.min(seg.endSec - 0.05, seg.startSec + 0.5))
                              }
                              className="font-mono text-[11px] text-[#545b6b] hover:text-[#0a0f1e]"
                            >
                              {formatTimecode(seg.startSec)} · {t.jumpToScene}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={script.blocks.length <= 1}
                            onClick={() => handleRemoveBlock(idx)}
                            aria-label={t.removeBlock}
                            className="rounded p-1 text-[#6d6a62] hover:bg-[#e84c4c]/10 hover:text-[#b42318] disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        maxLength={INPUT_LIMITS.blockPrimary}
                        value={blk.primary}
                        onChange={(e) => handleUpdateBlock(idx, { primary: e.target.value })}
                        className="w-full rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-3 py-1.5 text-xs text-[#0a0f1e] focus:border-[#0a0f1e] focus:bg-white focus:outline-none"
                      />

                      {(blk.kind === 'vs' || blk.kind === 'angka') && (
                        <input
                          type="text"
                          maxLength={INPUT_LIMITS.blockSecondary}
                          value={blk.secondary || ''}
                          onChange={(e) => handleUpdateBlock(idx, { secondary: e.target.value })}
                          placeholder={blk.kind === 'vs' ? 'Pola benar (kanan)...' : 'Label metrik...'}
                          className="w-full rounded-lg border border-[#c9a84c]/50 bg-[#faf9f5] px-3 py-1.5 text-xs text-[#0a0f1e] focus:border-[#0a0f1e] focus:bg-white focus:outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* CTA */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#0a0f1e]">{t.ctaLabel}</label>
                  <button
                    type="button"
                    onClick={() => onJumpToTime(Math.max(0, plan.totalDurationSec - 1.2))}
                    className="font-mono text-[11px] font-semibold text-[#8c6d1f] hover:underline"
                  >
                    {t.jumpToScene}
                  </button>
                </div>
                <textarea
                  rows={2}
                  maxLength={INPUT_LIMITS.cta}
                  value={script.cta}
                  onChange={(e) => commitScript({ ...script, cta: e.target.value })}
                  className="w-full rounded-lg border border-[#ddd8cd] bg-white px-3 py-2 text-xs text-[#0a0f1e] focus:border-[#0a0f1e] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* TAB 3: DESAIN & QC */}
          {tab === 'design' && (
            <div className="space-y-6">
              {/* Multi-Preset Brand Kit Selector (Persisted to localStorage) */}
              <section className="space-y-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[#0a0f1e]">{t.brandKitTitle}</h3>
                  <p className="text-xs text-[#6d6a62]">{t.brandKitDesc}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BRAND_KIT_PRESETS.map((preset) => {
                    const selected = brandKit.presetId === preset.id;
                    const swatches =
                      preset.id === 'custom'
                        ? [brandKit.customPrimary, brandKit.customAccent, '#f7f6f1']
                        : preset.swatches;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onChangeBrandKit({ ...brandKit, presetId: preset.id })}
                        className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
                          selected
                            ? 'border-[#c9a84c] bg-[#0a0f1e] text-white'
                            : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">
                            {lang === 'id' ? preset.nameId : preset.nameEn}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {swatches.map((hex, si) => (
                              <span
                                key={`${preset.id}-${si}`}
                                className="h-3.5 w-3.5 rounded-full border border-black/15"
                                ref={(el) => {
                                  if (el) el.style.backgroundColor = hex;
                                }}
                              />
                            ))}
                          </div>
                        </div>
                        <p
                          className={`mt-1 text-[11px] leading-snug ${
                            selected ? 'text-white/75' : 'text-[#6d6a62]'
                          }`}
                        >
                          {lang === 'id' ? preset.descId : preset.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {brandKit.presetId === 'custom' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-[#c9a84c]/50 bg-white p-3">
                    <label className="space-y-1">
                      <span className="block text-[11px] font-semibold text-[#0a0f1e]">
                        {t.brandCustomPrimary}
                      </span>
                      <div className="flex items-center gap-2 rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2 py-1">
                        <input
                          type="color"
                          value={brandKit.customPrimary}
                          onChange={(e) =>
                            onChangeBrandKit({ ...brandKit, customPrimary: e.target.value })
                          }
                          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                        />
                        <span className="font-mono text-[11px] uppercase text-[#0a0f1e]">
                          {brandKit.customPrimary}
                        </span>
                      </div>
                    </label>

                    <label className="space-y-1">
                      <span className="block text-[11px] font-semibold text-[#0a0f1e]">
                        {t.brandCustomAccent}
                      </span>
                      <div className="flex items-center gap-2 rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2 py-1">
                        <input
                          type="color"
                          value={brandKit.customAccent}
                          onChange={(e) =>
                            onChangeBrandKit({ ...brandKit, customAccent: e.target.value })
                          }
                          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                        />
                        <span className="font-mono text-[11px] uppercase text-[#0a0f1e]">
                          {brandKit.customAccent}
                        </span>
                      </div>
                    </label>

                    <label className="space-y-1">
                      <span className="block text-[11px] font-semibold text-[#0a0f1e]">
                        {t.brandCustomWatermark}
                      </span>
                      <input
                        type="text"
                        value={brandKit.customWatermark}
                        maxLength={32}
                        placeholder="@akun_anda"
                        onChange={(e) =>
                          onChangeBrandKit({ ...brandKit, customWatermark: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-2.5 py-1.5 font-mono text-xs text-[#0a0f1e] focus:border-[#0a0f1e] focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>
                )}
              </section>

              {/* Archetype A/B/C/D Selector */}
              <section className="space-y-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[#0a0f1e]">{t.archetypeSectionTitle}</h3>
                  <p className="text-xs text-[#6d6a62]">{t.archetypeSectionDesc}</p>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {ARCHETYPE_OPTIONS.map((opt) => {
                    const selected = archetype === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeArchetype(opt.id)}
                        className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                          selected
                            ? 'border-[#c9a84c] bg-[#0a0f1e] text-white'
                            : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">
                            {lang === 'id' ? opt.nameId : opt.nameEn}
                          </span>
                          {selected && <Check className="h-4 w-4 text-[#c9a84c] shrink-0" />}
                        </div>
                        <p
                          className={`mt-1 text-[11px] leading-relaxed ${
                            selected ? 'text-white/75' : 'text-[#6d6a62]'
                          }`}
                        >
                          {lang === 'id' ? opt.descId : opt.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Active Scene Sync Map (Content -> Motion + Foley) */}
              <section className="space-y-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
                    {t.syncMapTitle}
                  </h3>
                  <p className="text-[11px] text-[#6d6a62]">{t.syncMapDesc}</p>
                </div>
                <div className="overflow-hidden rounded-xl border border-[#e3dfd5] bg-white divide-y divide-[#ece8df]">
                  {plan.segments
                    .filter((s) => s.kind === 'block' && s.block)
                    .map((seg, i) => {
                      const foleyBadge =
                        seg.hasAutoSilenceDrop || seg.foleyProfile === 'warning_drop'
                          ? 'Hening 0.35d + Thud 75ms'
                          : seg.foleyProfile === 'prompt_type'
                          ? 'Keypress 22ms Sync'
                          : seg.foleyProfile === 'comparison_wipe'
                          ? 'Whoosh 195ms + Snap'
                          : seg.foleyProfile === 'toggle_snap'
                          ? 'Flick + Switch Snap 32ms'
                          : seg.foleyProfile === 'metric_pop'
                          ? 'Flick 55ms + Snap 32ms'
                          : 'Paper Flick 55ms';

                      return (
                        <button
                          key={seg.id}
                          type="button"
                          onClick={() =>
                            onJumpToTime(
                              Math.min(
                                seg.endSec - 0.1,
                                seg.startSec + (seg.hasAutoSilenceDrop ? 0.52 : 0.65)
                              )
                            )
                          }
                          className="w-full px-3.5 py-2.5 text-left hover:bg-[#f4f1ea] transition-colors flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-[#8c6d1f]">
                                #{String(i + 1).padStart(2, '0')}
                              </span>
                              <span className="text-xs font-bold text-[#0a0f1e] truncate">
                                {seg.motionLabel || seg.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6d6a62] truncate">
                              {seg.block?.primary}
                            </p>
                          </div>
                          <span className="font-mono text-[10px] font-semibold text-[#1e825c] whitespace-nowrap shrink-0 pt-0.5">
                            {foleyBadge}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>

              {/* 16 LBP Motion Component Library Reference */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
                  {t.componentLibTitle}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {MOTION_COMPONENT_CATALOG.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 rounded-lg border border-[#e3dfd5] bg-white px-2.5 py-2 text-[11px]"
                    >
                      <span className="font-mono text-[10px] font-bold text-[#c9a84c] bg-[#0a0f1e] rounded px-1.5 py-0.5 shrink-0">
                        {item.archetype}·{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-medium text-[#0a0f1e] truncate">
                        {lang === 'id' ? item.nameId : item.nameEn}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Hook QC Checker */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#0a0f1e]">{t.qcReportTitle}</h3>

                {hookJargonMatches.length > 0 ? (
                  <div className="rounded-xl border border-[#e84c4c]/40 bg-[#e84c4c]/[0.07] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 text-[#e84c4c] mt-0.5 shrink-0" />
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#991b1b]">
                          {t.qcHookDetected}{' '}
                          <span className="font-mono">
                            {hookJargonMatches.map((m) => m.term).join(', ')}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#7f1d1d]">
                          {hookJargonMatches
                            .map((m) => `${m.term} → "${m.suggestion}"`)
                            .join(' · ')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        commitScript({ ...script, hook: replaceHookJargon(script.hook) })
                      }
                      className="rounded-md bg-[#e84c4c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#cc3838] whitespace-nowrap shrink-0"
                    >
                      {t.qcAutoReplace}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-[#1e825c]/30 bg-[#1e825c]/[0.08] px-4 py-3 text-xs font-medium text-[#145c41]">
                    <Check className="h-4 w-4 text-[#1e825c] shrink-0" />
                    <span>{t.qcHookClean}</span>
                  </div>
                )}
              </section>

              {/* Sharia Compliance Checklist */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b6b]">
                  {t.shariaChecklistTitle}
                </h3>
                <div className="rounded-xl border border-[#e3dfd5] bg-white divide-y divide-[#ece8df]">
                  {[
                    t.shariaItemCreatures,
                    t.shariaItemSilence,
                    t.shariaItemSandwich,
                    t.shariaItemSafeZone,
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 px-4 py-2.5 text-xs text-[#0a0f1e]">
                      <Check className="h-4 w-4 text-[#1e825c] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
