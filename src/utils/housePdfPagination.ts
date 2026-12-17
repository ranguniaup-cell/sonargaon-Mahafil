import { jsPDF } from 'jspdf';
import { Transaction } from '../types';
import { renderSafeCanvas } from './html2canvasSafe';

export const DONORS_PER_PAGE = 18;

export const toBanglaNum = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null || num === '') return '';
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (digit) => banglaDigits[parseInt(digit, 10)]);
};

export const formatBanglaAmount = (amount: number): string => {
  return toBanglaNum((Number(amount) || 0).toLocaleString('en-US'));
};

export const formatDateShortBn = (dateStr?: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return toBanglaNum(dateStr);
  return `${toBanglaNum(parts[2])}/${toBanglaNum(parts[1])}/${toBanglaNum(parts[0])}`;
};

const BANGLA_0_TO_99: string[] = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়',
  'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
  'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ',
  'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ',
  'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ',
  'পঞ্চাশ', 'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট',
  'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর',
  'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি',
  'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই',
  'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই'
];

export function numberToBanglaWords(value: number): string {
  const num = Math.floor(Math.abs(Number(value) || 0));
  if (num === 0) return 'শূন্য';

  const parts: string[] = [];
  let rem = num;

  const crore = Math.floor(rem / 10000000);
  if (crore > 0) {
    parts.push(`${numberToBanglaWords(crore)} কোটি`);
    rem %= 10000000;
  }

  const lakh = Math.floor(rem / 100000);
  if (lakh > 0) {
    parts.push(`${BANGLA_0_TO_99[lakh] || numberToBanglaWords(lakh)} লক্ষ`);
    rem %= 100000;
  }

  const thousand = Math.floor(rem / 1000);
  if (thousand > 0) {
    parts.push(`${BANGLA_0_TO_99[thousand] || numberToBanglaWords(thousand)} হাজার`);
    rem %= 1000;
  }

  const hundred = Math.floor(rem / 100);
  if (hundred > 0) {
    parts.push(`${BANGLA_0_TO_99[hundred]} শত`);
    rem %= 100;
  }

  if (rem > 0) {
    parts.push(BANGLA_0_TO_99[rem] || rem.toString());
  }

  return parts.join(' ');
}

export interface DenominationSlab {
  amount: number;
  count: number;
  subtotal: number;
}

export interface HouseDenominationSummary {
  slabs: DenominationSlab[];
  cashDonorCount: number;
  itemDonorCount: number;
  itemDescriptions: string[];
  totalDonors: number;
  totalAmount: number;
  amountInWords: string;
}

export function computeHouseDenomination(donors: Transaction[]): HouseDenominationSummary {
  const slabMap = new Map<number, number>();
  let cashDonorCount = 0;
  let itemDonorCount = 0;
  const itemDescriptions: string[] = [];
  let totalAmount = 0;

  donors.forEach((d) => {
    const amt = Math.max(0, Math.round(Number(d.amount) || 0));
    if (amt > 0) {
      slabMap.set(amt, (slabMap.get(amt) || 0) + 1);
      cashDonorCount += 1;
      totalAmount += amt;
    }
    if (d.donationType === 'item' || (amt === 0 && (d.itemName || d.description))) {
      itemDonorCount += 1;
      const desc = (d.itemName || d.description || '').trim();
      if (desc) itemDescriptions.push(desc);
    }
  });

  const slabs: DenominationSlab[] = Array.from(slabMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([amount, count]) => ({
      amount,
      count,
      subtotal: amount * count
    }));

  return {
    slabs,
    cashDonorCount,
    itemDonorCount,
    itemDescriptions,
    totalDonors: donors.length,
    totalAmount,
    amountInWords: numberToBanglaWords(totalAmount)
  };
}

export interface HouseGroupInput {
  houseName: string;
  houseSerial: number;
  donors: Transaction[];
}

export interface HousePdfPageData {
  pageKey: string;
  houseName: string;
  houseSerial: number;
  yearLabel: string;
  donors: Transaction[];
  startSerial: number;
  endSerial: number;
  pageNumber: number;
  totalPagesForHouse: number;
  pageSubtotal: number;
  isLastPageOfHouse: boolean;
  denomination: HouseDenominationSummary;
}

/**
 * Splits each house into pages of up to 18 donors.
 * - <= 18 donors: 1 page; isLastPageOfHouse = true -> Denot appears at bottom of page 1.
 * - > 18 donors: 18 per page; intermediate pages have isLastPageOfHouse = false (no Denot);
 *   final page has isLastPageOfHouse = true -> full-house Denot appears at the end.
 */
export function buildHousePdfPages(
  houses: HouseGroupInput[],
  yearLabel: string
): HousePdfPageData[] {
  const pages: HousePdfPageData[] = [];

  houses.forEach((house) => {
    const allDonors = house.donors || [];
    const denomination = computeHouseDenomination(allDonors);

    if (allDonors.length === 0) {
      pages.push({
        pageKey: `${house.houseSerial}_${house.houseName}_1`,
        houseName: house.houseName,
        houseSerial: house.houseSerial,
        yearLabel,
        donors: [],
        startSerial: 1,
        endSerial: 0,
        pageNumber: 1,
        totalPagesForHouse: 1,
        pageSubtotal: 0,
        isLastPageOfHouse: true,
        denomination
      });
      return;
    }

    const totalPagesForHouse = Math.ceil(allDonors.length / DONORS_PER_PAGE);

    for (let pageIdx = 0; pageIdx < totalPagesForHouse; pageIdx++) {
      const startIndex = pageIdx * DONORS_PER_PAGE;
      const chunk = allDonors.slice(startIndex, startIndex + DONORS_PER_PAGE);
      const pageSubtotal = chunk.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

      pages.push({
        pageKey: `${house.houseSerial}_${house.houseName}_${pageIdx + 1}`,
        houseName: house.houseName,
        houseSerial: house.houseSerial,
        yearLabel,
        donors: chunk,
        startSerial: startIndex + 1,
        endSerial: startIndex + chunk.length,
        pageNumber: pageIdx + 1,
        totalPagesForHouse,
        pageSubtotal,
        isLastPageOfHouse: pageIdx === totalPagesForHouse - 1,
        denomination
      });
    }
  });

  return pages;
}

export function sanitizeFileNamePart(raw: string): string {
  return raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_');
}

/**
 * Captures each pre-paginated A4 DOM element individually and combines them
 * into one crisp portrait A4 PDF (strictly 1 DOM node = 1 PDF page).
 */
export async function exportHousePagesToPdf(
  pageElements: HTMLElement[],
  fileName: string,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  if (!pageElements.length) return;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginMm = 6;
  const usableWidthMm = pageWidthMm - marginMm * 2;
  const usableHeightMm = pageHeightMm - marginMm * 2;

  for (let i = 0; i < pageElements.length; i++) {
    onProgress?.(i + 1, pageElements.length);
    const el = pageElements[i];

    const canvas = await renderSafeCanvas(el, {
      scale: 2.2,
      backgroundColor: '#ffffff',
      width: 794,
      forceClone: true
    });

    if (i > 0) {
      pdf.addPage();
    }

    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    let drawWidth = usableWidthMm;
    let drawHeight = (canvas.height * drawWidth) / canvas.width;

    // Fit proportionally within single A4 page if unusually tall (e.g. many denomination rows)
    if (drawHeight > usableHeightMm) {
      const ratio = usableHeightMm / drawHeight;
      drawHeight = usableHeightMm;
      drawWidth = drawWidth * ratio;
    }

    const xOffset = (pageWidthMm - drawWidth) / 2;
    const yOffset = marginMm;

    pdf.addImage(imgData, 'JPEG', xOffset, yOffset, drawWidth, drawHeight);
  }

  pdf.save(fileName);
}
