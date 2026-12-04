import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { StudioStrings } from '../i18n/translations';

interface PWAInstallBannerProps {
  t: StudioStrings;
}

export function PWAInstallBanner({ t }: PWAInstallBannerProps) {
  const { isInstallable, isInstalled, isIOS, isOnline, install } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  return (
    <>
      {!isInstalled && (isInstallable || isIOS) && (
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              void install();
            } else {
              setShowIosGuide(true);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#c9a84c]/60 bg-[#0a0f1e] px-2.5 py-1.5 text-[11px] font-semibold text-[#c9a84c] hover:bg-[#192340] transition-colors whitespace-nowrap shrink-0"
        >
          {isIOS ? <Smartphone className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
          <span>{t.installApp}</span>
        </button>
      )}

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg border border-[#c9a84c]/50 bg-[#0a0f1e] px-3 py-2 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5 text-[#c9a84c] shrink-0" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-2xl border border-[#ddd8cd] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0a0f1e]">{t.installIosTitle}</h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label={t.close}
                className="rounded-md p-1 text-[#545b6b] hover:bg-[#f4f1ea]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-[#545b6b] leading-relaxed">
              <p>{t.installIosStep1}</p>
              <p>{t.installIosStep2}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full rounded-lg bg-[#0a0f1e] py-2 text-xs font-semibold text-white hover:bg-[#192340]"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
