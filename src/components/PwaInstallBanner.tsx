'use client';

import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useApp } from './AppProvider';

export function PwaInstallBanner() {
  const { lang, canInstall, isIos, isStandalone, installApp } = useApp();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || isStandalone) return null;
  if (!canInstall && !isIos) return null;

  return (
    <div className="no-print mb-4 rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 via-white to-skyfun-50 p-3.5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          {canInstall ? <Download className="h-5 w-5" /> : <Share className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-slate-900">
            {lang === 'ar'
              ? 'ثبّت التطبيق على موبايلك ليعمل بدون إنترنت!'
              : 'Install Math Heroes for offline use!'}
          </p>
          {canInstall ? (
            <p className="mt-0.5 text-xs text-slate-600">
              {lang === 'ar'
                ? 'أضفه إلى الشاشة الرئيسية وافتحه في أي وقت بسرعة مثل التطبيقات.'
                : 'Add to your home screen for instant offline access.'}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-600">
              {lang === 'ar'
                ? 'في متصفح Safari اضغط زر المشاركة (↑) ثم اختر «إضافة إلى الشاشة الرئيسية».'
                : 'In Safari, tap Share (↑) then choose "Add to Home Screen".'}
            </p>
          )}
          {canInstall && (
            <button
              type="button"
              onClick={() => installApp()}
              className="mt-2.5 btn-primary px-4 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {lang === 'ar' ? 'تثبيت الآن' : 'Install Now'}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
