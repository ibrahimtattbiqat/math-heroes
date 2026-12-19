'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  Check,
  FileDown,
  Loader2,
  Printer,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ClockFace } from '@/components/ClockFace';
import { formatDigits } from '@/lib/digits';
import { generateSession, getLocalizedDisplay } from '@/lib/math-engine';
import { AGE_GROUPS, AGE_GROUP_LIST, TOPICS } from '@/lib/topics';
import { AgeGroupId, DifficultyMode, DigitStyle, Lang, Question, TopicId } from '@/lib/types';

function chunkQuestions<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function WorksheetContent() {
  const searchParams = useSearchParams();
  const { hydrated, lang: appLang, digits: appDigits, ageGroup: appAge, progress, incrementPdfExport } = useApp();

  const [wsLang, setWsLang] = useState<Lang>(appLang);
  const [wsDigits, setWsDigits] = useState<DigitStyle>(appDigits);
  const [ageGroup, setAgeGroup] = useState<AgeGroupId>(appAge);
  const [selectedTopics, setSelectedTopics] = useState<Array<Exclude<TopicId, 'mixed'>>>([
    'addition',
    'subtraction',
    'number_to_words',
    'words_to_number',
  ]);
  const [questionCount, setQuestionCount] = useState(12);
  const [difficultyMode, setDifficultyMode] = useState<DifficultyMode>('progressive');
  const [fixedLevel, setFixedLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [columns, setColumns] = useState<1 | 2>(2);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [studentName, setStudentName] = useState('');
  const [worksheetTitle, setWorksheetTitle] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);

  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);
  const initRef = useRef(false);

  const availableTopics = useMemo(
    () =>
      AGE_GROUPS[ageGroup].topics.filter(
        (t): t is Exclude<TopicId, 'mixed'> => t !== 'mixed'
      ),
    [ageGroup]
  );

  const generateNew = useCallback(
    (opts?: {
      age?: AgeGroupId;
      topics?: Array<Exclude<TopicId, 'mixed'>>;
      count?: number;
      mode?: DifficultyMode;
      lvl?: 1 | 2 | 3 | 4 | 5;
    }) => {
      const ag = opts?.age ?? ageGroup;
      const tList = opts?.topics ?? selectedTopics;
      const cnt = opts?.count ?? questionCount;
      const md = opts?.mode ?? difficultyMode;
      const lv = opts?.lvl ?? fixedLevel;

      const list = generateSession({
        ageGroup: ag,
        topic: 'mixed',
        selectedTopics: tList.length > 0 ? tList : undefined,
        count: cnt,
        difficultyMode: md,
        fixedLevel: lv,
      });
      setQuestions(list);
      setExportMsg(null);
    },
    [ageGroup, selectedTopics, questionCount, difficultyMode, fixedLevel]
  );

  // Sync defaults once hydrated
  useEffect(() => {
    if (!hydrated || initRef.current) return;
    initRef.current = true;

    const ageParam = searchParams.get('age') as AgeGroupId | null;
    const topicParam = searchParams.get('topic') as TopicId | null;
    const countParam = searchParams.get('count');

    const initAge: AgeGroupId = ageParam && AGE_GROUPS[ageParam] ? ageParam : appAge;
    const initCount = countParam ? Math.min(60, Math.max(6, Number(countParam) || 12)) : 12;
    const ageTopics = AGE_GROUPS[initAge].topics.filter(
      (t): t is Exclude<TopicId, 'mixed'> => t !== 'mixed'
    );
    const initTopics =
      topicParam && topicParam !== 'mixed' && ageTopics.includes(topicParam)
        ? [topicParam]
        : ageTopics.slice(0, 4);

    setWsLang(appLang);
    setWsDigits(appDigits);
    setAgeGroup(initAge);
    setStudentName(progress.preferences.childName || '');
    setSelectedTopics(initTopics);
    setQuestionCount(initCount);

    generateNew({
      age: initAge,
      topics: initTopics,
      count: initCount,
      mode: 'progressive',
    });

    if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function') {
      try {
        const testFile = new File([''], 'test.pdf', { type: 'application/pdf' });
        setCanShareFiles(navigator.canShare({ files: [testFile] }));
      } catch {
        setCanShareFiles(false);
      }
    }
  }, [hydrated, searchParams, appLang, appDigits, appAge, progress.preferences.childName, generateNew]);

  const handleAgeChange = (nextAge: AgeGroupId) => {
    setAgeGroup(nextAge);
    const nextPool = AGE_GROUPS[nextAge].topics.filter(
      (t): t is Exclude<TopicId, 'mixed'> => t !== 'mixed'
    );
    const nextSelected = nextPool.slice(0, 4);
    setSelectedTopics(nextSelected);
    generateNew({ age: nextAge, topics: nextSelected });
  };

  const toggleTopic = (tid: Exclude<TopicId, 'mixed'>) => {
    setSelectedTopics((prev) => {
      const exists = prev.includes(tid);
      if (exists && prev.length === 1) return prev; // Keep at least 1
      const next = exists ? prev.filter((t) => t !== tid) : [...prev, tid];
      generateNew({ topics: next });
      return next;
    });
  };

  // Paginate cleanly so every A4 sheet stays spacious & readable
  const questionsPerPage = columns === 2 ? 12 : 8;
  const questionPages = useMemo(
    () => chunkQuestions(questions, questionsPerPage),
    [questions, questionsPerPage]
  );

  const todayFormatted = useMemo(() => {
    if (!hydrated) return '';
    try {
      return new Intl.DateTimeFormat(wsLang === 'ar' ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, [hydrated, wsLang]);

  const defaultTitle =
    wsLang === 'ar'
      ? `ورقة عمل رياضيات — ${AGE_GROUPS[ageGroup].label.ar}`
      : `Math Practice Worksheet — ${AGE_GROUPS[ageGroup].label.en}`;
  const finalTitle = worksheetTitle.trim() || defaultTitle;

  const buildPdfBlob = async (): Promise<{ blob: Blob; filename: string } | null> => {
    const validNodes = pageRefs.current.filter((el): el is HTMLDivElement => el !== null);
    if (validNodes.length === 0) return null;

    // Ensure web fonts (Cairo/Nunito) are fully loaded before rasterizing
    if (typeof document !== 'undefined' && 'fonts' in document) {
      await document.fonts.ready;
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let i = 0; i < validNodes.length; i++) {
      const node = validNodes[i];
      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        width: 794,
        height: 1123,
        style: {
          transform: 'none',
          margin: '0',
        },
      });
      if (i > 0) pdf.addPage();
      pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    }

    const filename = `math-heroes-worksheet-${Date.now()}.pdf`;
    return { blob: pdf.output('blob'), filename };
  };

  const handleDownloadPdf = async () => {
    if (exporting || questions.length === 0) return;
    setExporting(true);
    setExportMsg(null);
    try {
      const res = await buildPdfBlob();
      if (!res) throw new Error('No pages rendered');
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      incrementPdfExport();
      setExportMsg(
        appLang === 'ar'
          ? 'تم تحميل ملف PDF بنجاح! 🎉'
          : 'PDF downloaded successfully! 🎉'
      );
    } catch {
      setExportMsg(
        appLang === 'ar'
          ? 'تعذر التصدير المباشر، جرّب زر "طباعة / حفظ PDF".'
          : 'Direct export failed. Please try the Print / Save PDF button.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSharePdf = async () => {
    if (exporting || questions.length === 0) return;
    setExporting(true);
    setExportMsg(null);
    try {
      const res = await buildPdfBlob();
      if (!res) throw new Error('No pages rendered');
      const file = new File([res.blob], res.filename, { type: 'application/pdf' });
      await navigator.share({
        title: finalTitle,
        files: [file],
      });
      incrementPdfExport();
    } catch {
      // User may have cancelled share dialog
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    incrementPdfExport();
    window.print();
  };

  // Scale preview smoothly on narrow phone screens
  const [previewScale, setPreviewScale] = useState(0.42);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const updateScale = () => {
      const w = previewContainerRef.current?.clientWidth || window.innerWidth - 24;
      setPreviewScale(Math.min(1, Math.max(0.35, w / 794)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const totalSheets = questionPages.length + (includeAnswerKey ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Controls Section (hidden during print) */}
      <div className="no-print space-y-4">
        <div className="text-center sm:text-start">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {appLang === 'ar' ? 'منشئ أوراق العمل وتصدير PDF' : 'PDF Worksheet Builder'}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
            {appLang === 'ar'
              ? 'صمّم ورقة تمارين جاهزة للطباعة بالعربية أو الإنجليزية مع نموذج إجابة كامل'
              : 'Create printable A4 worksheets in Arabic or English with an answer key'}
          </p>
        </div>

        <div className="math-card p-4 sm:p-5 space-y-4">
          {/* Student name & title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'اسم الطالب (على الورقة)' : 'Student Name'}
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder={appLang === 'ar' ? 'اتركه فارغاً للكتابة بالقلم' : 'Leave blank to write by hand'}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold outline-none focus:border-brand-400 focus:bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'عنوان الورقة' : 'Worksheet Title'}
              </label>
              <input
                type="text"
                value={worksheetTitle}
                onChange={(e) => setWorksheetTitle(e.target.value)}
                placeholder={defaultTitle}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold outline-none focus:border-brand-400 focus:bg-white"
              />
            </div>
          </div>

          {/* Age Group */}
          <div>
            <label className="text-xs font-extrabold text-slate-500">
              {appLang === 'ar' ? 'الفئة العمرية' : 'Age Group'}
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {AGE_GROUP_LIST.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleAgeChange(g.id)}
                  className={`rounded-xl border-2 py-2 px-2 text-xs font-extrabold transition ${
                    ageGroup === g.id
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-slate-100 bg-slate-50 text-slate-600'
                  }`}
                >
                  {g.badge} {g.ages[appLang]}
                </button>
              ))}
            </div>
          </div>

          {/* Topics Multi-select */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'اختر المهارات المطلوبة' : 'Select Topics'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setSelectedTopics(availableTopics);
                  generateNew({ topics: availableTopics });
                }}
                className="text-xs font-extrabold text-brand-600 hover:underline"
              >
                {appLang === 'ar' ? 'تحديد الكل' : 'Select All'}
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {availableTopics.map((tid) => {
                const active = selectedTopics.includes(tid);
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => toggleTopic(tid)}
                    className={`inline-flex items-center gap-1 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? 'border-brand-500 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {TOPICS[tid].shortName[appLang]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row of Options */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'عدد الأسئلة' : 'Questions'}
              </label>
              <select
                value={questionCount}
                onChange={(e) => {
                  const cnt = Number(e.target.value);
                  setQuestionCount(cnt);
                  generateNew({ count: cnt });
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold outline-none"
              >
                {[8, 10, 12, 16, 20, 24, 30, 40, 50, 60].map((c) => (
                  <option key={c} value={c}>
                    {formatDigits(c, appDigits)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'المستوى' : 'Difficulty'}
              </label>
              <select
                value={difficultyMode === 'progressive' ? 'progressive' : String(fixedLevel)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'progressive') {
                    setDifficultyMode('progressive');
                    generateNew({ mode: 'progressive' });
                  } else {
                    const lv = Number(val) as 1 | 2 | 3 | 4 | 5;
                    setDifficultyMode('fixed');
                    setFixedLevel(lv);
                    generateNew({ mode: 'fixed', lvl: lv });
                  }
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold outline-none"
              >
                <option value="progressive">
                  {appLang === 'ar' ? 'متدرج (سهل ← صعب)' : 'Progressive'}
                </option>
                <option value="1">{appLang === 'ar' ? 'مستوى 1 (سهل)' : 'Level 1 (Easy)'}</option>
                <option value="2">{appLang === 'ar' ? 'مستوى 2' : 'Level 2'}</option>
                <option value="3">{appLang === 'ar' ? 'مستوى 3 (متوسط)' : 'Level 3 (Medium)'}</option>
                <option value="4">{appLang === 'ar' ? 'مستوى 4' : 'Level 4'}</option>
                <option value="5">{appLang === 'ar' ? 'مستوى 5 (تحدي)' : 'Level 5 (Hard)'}</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'لغة الورقة' : 'Language'}
              </label>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setWsLang('ar')}
                  className={`rounded-lg py-1.5 text-xs font-extrabold ${
                    wsLang === 'ar' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  عربي
                </button>
                <button
                  type="button"
                  onClick={() => setWsLang('en')}
                  className={`rounded-lg py-1.5 text-xs font-extrabold ${
                    wsLang === 'en' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-500">
                {appLang === 'ar' ? 'الأرقام' : 'Digits'}
              </label>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setWsDigits('western')}
                  className={`rounded-lg py-1.5 text-xs font-extrabold ${
                    wsDigits === 'western' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  123
                </button>
                <button
                  type="button"
                  onClick={() => setWsDigits('arabic')}
                  className={`rounded-lg py-1.5 text-xs font-extrabold ${
                    wsDigits === 'arabic' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  ١٢٣
                </button>
              </div>
            </div>
          </div>

          {/* Layout & Answer key toggles */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAnswerKey}
                onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                className="h-4 w-4 accent-brand-600 rounded"
              />
              {appLang === 'ar' ? 'إضافة صفحة نموذج الإجابة' : 'Include Answer Key page'}
            </label>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setColumns(1)}
                className={`rounded-lg px-3 py-1 text-xs font-extrabold ${
                  columns === 1 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {appLang === 'ar' ? 'عمود واحد' : '1 Col'}
              </button>
              <button
                type="button"
                onClick={() => setColumns(2)}
                className={`rounded-lg px-3 py-1 text-xs font-extrabold ${
                  columns === 2 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {appLang === 'ar' ? 'عمودين' : '2 Cols'}
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => generateNew()}
              className="btn-soft py-3 text-xs sm:text-sm"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{appLang === 'ar' ? 'أسئلة جديدة' : 'Shuffle New'}</span>
            </button>

            <button
              type="button"
              disabled={exporting || questions.length === 0}
              onClick={handleDownloadPdf}
              className="btn-primary py-3 text-xs sm:text-sm"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              <span>{exporting ? (appLang === 'ar' ? 'جارٍ التجهيز...' : 'Building...') : appLang === 'ar' ? 'تحميل PDF' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="btn-mint py-3 text-xs sm:text-sm"
            >
              <Printer className="h-4 w-4" />
              <span>{appLang === 'ar' ? 'طباعة / حفظ' : 'Print / Save'}</span>
            </button>

            {canShareFiles ? (
              <button
                type="button"
                disabled={exporting}
                onClick={handleSharePdf}
                className="btn-sunny py-3 text-xs sm:text-sm"
              >
                <Share2 className="h-4 w-4" />
                <span>{appLang === 'ar' ? 'مشاركة PDF' : 'Share PDF'}</span>
              </button>
            ) : (
              <div className="hidden sm:flex items-center justify-center rounded-2xl bg-slate-50 border border-slate-100 text-xs font-bold text-slate-500">
                {appLang === 'ar'
                  ? `${formatDigits(totalSheets, appDigits)} صفحات A4`
                  : `${totalSheets} A4 pages`}
              </div>
            )}
          </div>

          {exportMsg && (
            <div className="rounded-xl bg-mint-50 border border-mint-200 px-3 py-2 text-xs font-extrabold text-mint-700 text-center">
              {exportMsg}
            </div>
          )}
        </div>
      </div>

      {/* Live Scaled A4 Preview */}
      <div className="space-y-2 no-print">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-black text-slate-600">
            {appLang === 'ar'
              ? `معاينة ورقة العمل (${formatDigits(totalSheets, appDigits)} صفحة A4)`
              : `Worksheet Preview (${totalSheets} A4 pages)`}
          </h2>
        </div>
      </div>

      <div ref={previewContainerRef} className="space-y-6 print-only-sheet overflow-hidden">
        {questionPages.map((pageQs, pIdx) => (
          <div
            key={`page-wrap-${pIdx}`}
            className="mx-auto flex justify-center print-only-sheet"
            style={{
              height: `${Math.round(1123 * previewScale)}px`,
            }}
          >
            <div
              ref={(el) => {
                pageRefs.current[pIdx] = el;
              }}
              dir={wsLang === 'ar' ? 'rtl' : 'ltr'}
              className="worksheet-page bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 flex flex-col justify-between shrink-0 origin-top"
              style={{
                width: '794px',
                height: '1123px',
                padding: '38px 42px',
                transform: `scale(${previewScale})`,
                fontFamily: wsLang === 'ar' ? 'var(--font-cairo), Tahoma, sans-serif' : 'var(--font-nunito), sans-serif',
              }}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between border-b-2 border-brand-600 pb-3.5 mb-5">
                  <div>
                    <div className="text-[11px] font-extrabold text-brand-600 tracking-wide">
                      {wsLang === 'ar' ? '★ أبطال الرياضيات • Math Heroes' : '★ Math Heroes • Printable Worksheet'}
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 mt-0.5">{finalTitle}</h2>
                    <div className="flex items-center gap-4 mt-2 text-xs font-bold text-slate-600">
                      <span>
                        {wsLang === 'ar' ? 'الاسم:' : 'Name:'}{' '}
                        <span className="inline-block min-w-[150px] border-b border-dashed border-slate-400 px-1 text-slate-900">
                          {studentName}
                        </span>
                      </span>
                      <span>
                        {wsLang === 'ar' ? 'التاريخ:' : 'Date:'} {todayFormatted}
                      </span>
                    </div>
                  </div>
                  <div className="text-center rounded-xl border-2 border-brand-200 bg-brand-50 px-4 py-2">
                    <div className="text-[10px] font-extrabold text-brand-600">
                      {wsLang === 'ar' ? 'الدرجة' : 'Score'}
                    </div>
                    <div className="text-lg font-black text-slate-900">
                      _____ / {formatDigits(questions.length, wsDigits)}
                    </div>
                  </div>
                </div>

                {/* Questions Grid */}
                <div
                  className={`grid gap-3.5 ${
                    columns === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {pageQs.map((q, qIdx) => {
                    const globalNum = pIdx * questionsPerPage + qIdx + 1;
                    const display = getLocalizedDisplay(q, wsLang, wsDigits);
                    return (
                      <div
                        key={q.id}
                        className="worksheet-question rounded-xl border border-slate-200 bg-slate-50/40 p-3 flex flex-col justify-between"
                        style={{ minHeight: columns === 2 ? '122px' : '98px' }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-black text-white">
                              {formatDigits(globalNum, wsDigits)}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400">
                              {TOPICS[q.topic].shortName[wsLang]}
                            </span>
                          </div>
                          <p className="text-[11px] font-bold text-slate-600 leading-snug">
                            {q.prompt[wsLang]}
                          </p>
                          {q.visual?.mode === 'clock' &&
                          q.visual.hour !== undefined &&
                          q.visual.minute !== undefined ? (
                            <div className="mt-1 flex justify-center">
                              <ClockFace
                                hour={q.visual.hour}
                                minute={q.visual.minute}
                                digits={wsDigits}
                                size={72}
                              />
                            </div>
                          ) : q.visual?.mode === 'count' ? (
                            <div className="mt-1 flex flex-wrap justify-center gap-0.5 text-base leading-none">
                              {Array.from({ length: q.visual.count }).map((_, i) => (
                                <span key={`wc-${i}`}>{q.visual!.emoji}</span>
                              ))}
                            </div>
                          ) : q.visual?.mode === 'tenframe' ? (
                            <div className="mt-1 grid grid-cols-5 gap-0.5 max-w-[130px] mx-auto">
                              {Array.from({ length: 10 }).map((_, i) => (
                                <div
                                  key={`wtf-${i}`}
                                  className="h-5 w-6 rounded border border-slate-300 bg-white flex items-center justify-center text-[11px]"
                                >
                                  {i < q.visual!.count ? q.visual!.emoji : ''}
                                </div>
                              ))}
                            </div>
                          ) : q.visual?.mode === 'pairs' ? (
                            <div className="mt-1 flex flex-wrap items-center justify-center gap-1 text-sm leading-none">
                              {Array.from({ length: q.visual.count }).map((_, i) => (
                                <span key={`wp-${i}`}>{q.visual!.emoji}</span>
                              ))}
                              <span className="font-black text-slate-800 ms-1">({formatDigits(q.display, wsDigits)})</span>
                            </div>
                          ) : q.visual?.mode === 'compare' && q.visual.secondCount ? (
                            <div className="mt-1 flex items-center justify-center gap-2 text-sm">
                              <span>{q.visual.emoji.repeat(q.visual.count)}</span>
                              <span className="font-black">?</span>
                              <span>{q.visual.emoji.repeat(q.visual.secondCount)}</span>
                            </div>
                          ) : (
                            <div
                              dir={q.displayLtr ? 'ltr' : wsLang === 'ar' ? 'rtl' : 'ltr'}
                              className={`mt-1.5 font-black text-slate-900 ${
                                q.topic === 'words_to_number'
                                  ? 'text-base leading-snug'
                                  : 'text-xl tracking-wide'
                              }`}
                            >
                              {display}
                            </div>
                          )}
                        </div>

                        {/* Writing Space */}
                        <div className="mt-2.5">
                          {q.worksheetSpace === 'line' ? (
                            <div className="space-y-3 pt-1">
                              <div className="border-b border-dashed border-slate-400" />
                              <div className="border-b border-dashed border-slate-300" />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                              <span>{wsLang === 'ar' ? 'الإجابة:' : 'Ans:'}</span>
                              <div className="flex-1 h-7 rounded-lg border border-slate-300 bg-white" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[10px] font-bold text-slate-400">
                <span>
                  {wsLang === 'ar'
                    ? 'تم الإنشاء بواسطة موقع أبطال الرياضيات'
                    : 'Generated by Math Heroes'}
                </span>
                <span>
                  {wsLang === 'ar'
                    ? `صفحة ${formatDigits(pIdx + 1, wsDigits)} من ${formatDigits(totalSheets, wsDigits)}`
                    : `Page ${pIdx + 1} of ${totalSheets}`}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Optional Answer Key Page */}
        {includeAnswerKey && (
          <div
            className="mx-auto flex justify-center print-only-sheet"
            style={{
              height: `${Math.round(1123 * previewScale)}px`,
            }}
          >
            <div
              ref={(el) => {
                pageRefs.current[questionPages.length] = el;
              }}
              dir={wsLang === 'ar' ? 'rtl' : 'ltr'}
              className="worksheet-page bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 flex flex-col justify-between shrink-0 origin-top"
              style={{
                width: '794px',
                height: '1123px',
                padding: '38px 42px',
                transform: `scale(${previewScale})`,
                fontFamily: wsLang === 'ar' ? 'var(--font-cairo), Tahoma, sans-serif' : 'var(--font-nunito), sans-serif',
              }}
            >
              <div>
                <div className="border-b-2 border-mint-600 pb-3 mb-5 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-mint-600">
                      {wsLang === 'ar' ? '✓ خاص بولي الأمر / المعلم' : '✓ For Parent / Teacher'}
                    </div>
                    <h2 className="text-2xl font-black text-slate-900">
                      {wsLang === 'ar' ? 'نموذج الإجابة الكامل' : 'Complete Answer Key'}
                    </h2>
                    <div className="text-xs font-bold text-slate-500 mt-0.5">{finalTitle}</div>
                  </div>
                  <div className="text-3xl">✅</div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {questions.map((q, idx) => (
                    <div
                      key={`ans-${q.id}`}
                      className="rounded-xl border border-slate-200 bg-mint-50/35 px-3 py-2 flex items-start gap-2.5"
                    >
                      <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-mint-600 px-1.5 text-[11px] font-black text-white">
                        {formatDigits(idx + 1, wsDigits)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-slate-900">
                          {q.topic === 'number_to_words'
                            ? q.answerDisplay[wsLang]
                            : formatDigits(q.answerDisplay[wsLang], wsDigits)}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 leading-snug mt-0.5">
                          {formatDigits(q.explanation[wsLang], wsDigits)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[10px] font-bold text-slate-400">
                <span>
                  {wsLang === 'ar' ? 'نموذج الإجابة • أبطال الرياضيات' : 'Answer Key • Math Heroes'}
                </span>
                <span>
                  {wsLang === 'ar'
                    ? `صفحة ${formatDigits(totalSheets, wsDigits)} من ${formatDigits(totalSheets, wsDigits)}`
                    : `Page ${totalSheets} of ${totalSheets}`}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WorksheetPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center font-bold text-slate-500">جارٍ التحميل...</div>
      }
    >
      <WorksheetContent />
    </Suspense>
  );
}
