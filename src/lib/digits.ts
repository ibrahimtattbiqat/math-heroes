import { DigitStyle } from './types';

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Convert western digits (0-9) to Eastern Arabic-Indic digits (٠-٩) */
export function toArabicDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => ARABIC_INDIC[Number(d)]);
}

/** Convert Eastern Arabic-Indic (٠-٩) or Persian (۰-۹) digits to western (0-9) */
export function toWesternDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

/** Format any string or number according to the user's chosen digit style */
export function formatDigits(input: string | number, style: DigitStyle): string {
  const str = String(input);
  return style === 'arabic' ? toArabicDigits(str) : str;
}

/** Normalize Arabic text for forgiving kid-friendly answer matching */
export function normalizeArabicText(text: string): string {
  return toWesternDigits(text)
    .toLowerCase()
    // Remove Arabic diacritics (tashkeel) and tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize alef variants
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize ta marbuta -> ha
    .replace(/ة/g, 'ه')
    // Normalize alef maqsura -> ya
    .replace(/ى/g, 'ي')
    // Normalize waw/ya hamza loosely for kids spelling
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Normalize 'و ' spacing after wa
    .replace(/\s+/g, ' ')
    .replace(/و\s+/g, 'و')
    .replace(/مائه|مئه/g, 'مئه')
    .replace(/ثلاثمائه|ثلاثمئه/g, 'ثلاثمئه')
    .replace(/اربعمائه|اربعمئه/g, 'اربعمئه')
    .replace(/خمسمائه|خمسمئه/g, 'خمسمئه')
    .replace(/ستمائه|ستمئه/g, 'ستمئه')
    .replace(/سبعمائه|سبعمئه/g, 'سبعمئه')
    .replace(/ثمانمائه|ثمانمئه|ثمانيمائه/g, 'ثمانمئه')
    .replace(/تسعمائه|تسعمئه/g, 'تسعمئه')
    .replace(/مائتان|مئتان/g, 'مئتان')
    .replace(/[،,.\-!?؟]/g, '')
    .trim();
}

/** Normalize English number-word or general text for matching */
export function normalizeEnglishText(text: string): string {
  return toWesternDigits(text)
    .toLowerCase()
    .replace(/[-_,.\s]+/g, ' ')
    .replace(/\band\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalize numeric/fraction/symbol answer for matching */
export function normalizeNumericAnswer(text: string): string {
  return toWesternDigits(text)
    .replace(/،/g, '')
    .replace(/,/g, '')
    .replace(/٫/g, '.')
    .replace(/÷/g, '/')
    .replace(/[×xX]/g, '*')
    .replace(/−|–/g, '-')
    .replace(/\s+/g, '')
    .trim();
}
