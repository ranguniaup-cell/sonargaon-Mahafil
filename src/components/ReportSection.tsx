import React from 'react';
import logo from '../assets/images/logo.jpg';
import { handleLogoError } from '../lib/logoConstants';
import {
  Download,
  Image as ImageIcon,
  Printer,
  ChevronDown,
  ChevronUp,
  Calendar
} from 'lucide-react';
import { Transaction, MahfilDetails } from '../types';
import {
  isHouseCollection,
  filterGeneralFinancialTransactions,
  getTransactionYear,
  sortTransactionsFIFO
} from '../lib/transactionUtils';
import { exportElementToPdf, exportElementToJpg } from '../utils/html2canvasSafe';
import {
  HousePdfPageData,
  buildHousePdfPages,
  exportHousePagesToPdf
} from '../utils/housePdfPagination';
import { HousePdfPagesRenderer } from './HousePdfPagesRenderer';

interface ReportSectionProps {
  transactions: Transaction[];
  mahfilDetails?: MahfilDetails;
  isAdminLoggedIn?: boolean;
  isReportPublic?: boolean;
  isFinancePublic?: boolean;
  onToggleReportPublic?: (val: boolean) => void;
  onToggleFinancePublic?: (val: boolean) => void;
  setIsAdminLoggedIn?: (status: boolean) => void;
  onAddTransaction?: (newT: Omit<Transaction, 'id'>) => Promise<void> | void;
  onBatchAddTransactions?: (items: Omit<Transaction, 'id'>[]) => Promise<void> | void;
  onDeleteTransaction?: (id: string) => Promise<void> | void;
  onUpdateTransaction?: (id: string, updated: Partial<Transaction>) => Promise<void> | void;
}

interface YearReportItem {
  yearNum: number;
  yearLabel: string;
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  netSurplus: number;
  closingBalance: number;
  houseCollectionTotal: number;
  houseDonorCount: number;
  incomeCategories: { category: string; amount: number }[];
  expenseCategories: { category: string; amount: number }[];
}

const toBanglaNum = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null || num === '') return '';
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (d) => banglaDigits[parseInt(d, 10)]);
};

const HIJRI_LABELS: Record<number, string> = {
  2023: '২০২৩ খ্রি. (১৪৪৫ হিজরী)',
  2024: '২০২৪ খ্রি. (১৪৪৬ হিজরী)',
  2025: '২০২৫ খ্রি. (১৪৪৭ হিজরী)',
  2026: '২০২৬ খ্রি. (১৪৪৮ হিজরী)',
  2027: '২০২৭ খ্রি. (১৪৪৯ হিজরী)'
};

export default function ReportSection({
  transactions = []
}: ReportSectionProps) {
  const [selectedYearFilter, setSelectedYearFilter] = React.useState<string>('all');
  const [expandedYear, setExpandedYear] = React.useState<number | null>(2026);
  const [downloadingKey, setDownloadingKey] = React.useState<string | null>(null);
  const [housePdfPages, setHousePdfPages] = React.useState<HousePdfPageData[]>([]);
  const [housePdfProgress, setHousePdfProgress] = React.useState<string>('');

  const generalTransactions = React.useMemo(
    () => filterGeneralFinancialTransactions(transactions, true),
    [transactions]
  );

  // Build clean year-by-year reports sorted newest first
  const yearlyReports: YearReportItem[] = React.useMemo(() => {
    const yearsSet = new Set<number>([2026, 2025, 2024, 2023]);
    transactions.forEach((t) => yearsSet.add(getTransactionYear(t)));
    const yearsAsc = Array.from(yearsSet).sort((a, b) => a - b);

    let runningBalance = 0;
    const computedAsc: YearReportItem[] = yearsAsc.map((yr) => {
      const yrGeneral = generalTransactions.filter((t) => getTransactionYear(t) === yr);
      const yrHouse = transactions.filter((t) => isHouseCollection(t) && getTransactionYear(t) === yr);

      const incomes = yrGeneral.filter((t) => t.type === 'income');
      const expenses = yrGeneral.filter((t) => t.type === 'expense');

      const totalIncome = incomes.reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const totalExpense = expenses.reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const netSurplus = totalIncome - totalExpense;
      const openingBalance = runningBalance;
      runningBalance += netSurplus;
      const closingBalance = runningBalance;

      const houseCollectionTotal = yrHouse
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0);

      const incMap: Record<string, number> = {};
      incomes.forEach((t) => {
        const cat = t.category?.trim() || 'সাধারণ আয়';
        incMap[cat] = (incMap[cat] || 0) + (Number(t.amount) || 0);
      });

      const expMap: Record<string, number> = {};
      expenses.forEach((t) => {
        const cat = t.category?.trim() || 'সাধারণ ব্যয়';
        expMap[cat] = (expMap[cat] || 0) + (Number(t.amount) || 0);
      });

      return {
        yearNum: yr,
        yearLabel: HIJRI_LABELS[yr] || `${toBanglaNum(yr)} খ্রি.`,
        openingBalance,
        totalIncome,
        totalExpense,
        netSurplus,
        closingBalance,
        houseCollectionTotal,
        houseDonorCount: yrHouse.length,
        incomeCategories: Object.entries(incMap)
          .map(([category, amount]) => ({ category, amount }))
          .sort((a, b) => b.amount - a.amount),
        expenseCategories: Object.entries(expMap)
          .map(([category, amount]) => ({ category, amount }))
          .sort((a, b) => b.amount - a.amount)
      };
    });

    // Only keep years with activity (or core years 2023–2026) and sort newest first
    return computedAsc
      .filter((r) => r.yearNum <= 2026 || r.totalIncome > 0 || r.totalExpense > 0 || r.houseCollectionTotal > 0)
      .sort((a, b) => b.yearNum - a.yearNum);
  }, [transactions, generalTransactions]);

  const displayedReports = React.useMemo(() => {
    if (selectedYearFilter === 'all') return yearlyReports;
    return yearlyReports.filter((r) => r.yearNum.toString() === selectedYearFilter);
  }, [yearlyReports, selectedYearFilter]);

  const handleDownloadYearSummary = async (yearNum: number, format: 'pdf' | 'jpg') => {
    const el = document.getElementById(`year-summary-export-${yearNum}`);
    if (!el) return;
    const key = `${yearNum}_${format}`;
    setDownloadingKey(key);
    try {
      if (format === 'pdf') {
        await exportElementToPdf(el, {
          fileName: `Sonargaon_Report_Summary_${yearNum}.pdf`,
          format: 'a4',
          orientation: 'portrait',
          margin: 8,
          scale: 2.3
        });
      } else {
        await exportElementToJpg(el, {
          fileName: `Sonargaon_Report_Summary_${yearNum}.jpg`,
          scale: 2.4,
          width: 820
        });
      }
    } catch (err) {
      console.error('Year report download failed:', err);
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadYearHousePdf = async (yearNum: number) => {
    const key = `${yearNum}_houses_pdf`;
    if (downloadingKey) return;

    const yrHouseTx = sortTransactionsFIFO(
      transactions.filter((t) => isHouseCollection(t) && getTransactionYear(t) === yearNum)
    );
    if (!yrHouseTx.length) return;

    const houseMap = new Map<string, Transaction[]>();
    yrHouseTx.forEach((t) => {
      const hName = (t.houseName && t.houseName.trim()) || 'অন্যান্য';
      if (!houseMap.has(hName)) houseMap.set(hName, []);
      houseMap.get(hName)!.push(t);
    });

    const housesInput = Array.from(houseMap.entries()).map(([houseName, donors], idx) => ({
      houseName,
      houseSerial: idx + 1,
      donors
    }));

    const pages = buildHousePdfPages(housesInput, `${toBanglaNum(yearNum)} সাল`);
    if (!pages.length) return;

    setDownloadingKey(key);
    setHousePdfProgress('প্রস্তুত হচ্ছে...');
    setHousePdfPages(pages);

    try {
      await new Promise((resolve) => setTimeout(resolve, 140));
      const pageEls: HTMLElement[] = [];
      for (let i = 0; i < pages.length; i++) {
        const el = document.getElementById(`report-house-pdf-page-${i}`);
        if (el) pageEls.push(el);
      }
      await exportHousePagesToPdf(
        pageEls,
        `Bari_Vhittik_Report_${yearNum}.pdf`,
        (cur, tot) => {
          setHousePdfProgress(`পৃষ্ঠা ${toBanglaNum(cur)}/${toBanglaNum(tot)}`);
        }
      );
    } catch (err) {
      console.error('Year house-based PDF download failed:', err);
    } finally {
      setHousePdfPages([]);
      setDownloadingKey(null);
      setHousePdfProgress('');
    }
  };

  return (
    <div id="report-section" className="space-y-4 sm:space-y-5 animate-fade-in text-[#2F343D] max-w-4xl mx-auto">
      {/* Compact Top Header */}
      <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-xs print:hidden">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#17223B]">
            বছর ভিত্তিক আর্থিক রিপোর্ট
          </h1>
          <p className="text-[11px] sm:text-xs text-[#646873] mt-0.5">
            প্রতিটি অর্থবছরের আয়-ব্যয় হিসাব ও সারসংক্ষেপ ডাউনলোড
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="h-10 px-3.5 bg-white hover:bg-[#EDE9E0] text-[#17223B] border border-[#CFC9BC] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>প্রিন্ট</span>
        </button>
      </div>

      {/* Year Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar print:hidden">
        <button
          type="button"
          onClick={() => setSelectedYearFilter('all')}
          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition shrink-0 ${
            selectedYearFilter === 'all'
              ? 'bg-[#243B6B] text-white shadow-xs'
              : 'bg-[#FDFCFA] text-[#2F343D] border border-[#E4DFD4] hover:bg-[#EDE9E0]'
          }`}
        >
          সকল বছর
        </button>
        {yearlyReports.map((r) => (
          <button
            key={r.yearNum}
            type="button"
            onClick={() => {
              setSelectedYearFilter(r.yearNum.toString());
              setExpandedYear(r.yearNum);
            }}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition shrink-0 ${
              selectedYearFilter === r.yearNum.toString()
                ? 'bg-[#243B6B] text-white shadow-xs'
                : 'bg-[#FDFCFA] text-[#2F343D] border border-[#E4DFD4] hover:bg-[#EDE9E0]'
            }`}
          >
            {toBanglaNum(r.yearNum)} সাল
          </button>
        ))}
      </div>

      {/* Year-by-Year Stacked Cards */}
      <div className="space-y-4">
        {displayedReports.map((report) => {
          const isExpanded = expandedYear === report.yearNum || selectedYearFilter !== 'all';
          const isPdfBusy = downloadingKey === `${report.yearNum}_pdf`;
          const isJpgBusy = downloadingKey === `${report.yearNum}_jpg`;

          return (
            <section
              key={report.yearNum}
              className="bg-[#FDFCFA] border border-[#CFC9BC] rounded-2xl overflow-hidden shadow-xs"
            >
              {/* Year Header + Summary Download Actions */}
              <div className="bg-[#17223B] text-[#F6F4EF] px-3.5 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="h-4 w-4 text-[#E2C27D] shrink-0" />
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                    {report.yearLabel}
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                  <button
                    type="button"
                    disabled={isPdfBusy}
                    onClick={() => handleDownloadYearSummary(report.yearNum, 'pdf')}
                    className="h-9 px-2.5 sm:px-3 bg-[#A97D32] hover:bg-[#8F6824] text-white rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isPdfBusy ? 'তৈরি হচ্ছে...' : 'রিপোর্ট PDF'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isJpgBusy}
                    onClick={() => handleDownloadYearSummary(report.yearNum, 'jpg')}
                    className="h-9 px-2.5 bg-white/10 hover:bg-white/20 text-[#F6F4EF] border border-white/20 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition disabled:opacity-60"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[#E2C27D]" />
                    <span>{isJpgBusy ? '...' : 'JPG'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Key Figures Grid (Mobile 2x2, Desktop 4 cols) */}
              <div className="p-3.5 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#F6F4EF] border border-[#E4DFD4] rounded-xl p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-xs text-[#646873] font-semibold">প্রারম্ভিক উদ্বৃত্ত</div>
                  <div className="text-sm sm:text-base font-extrabold text-[#17223B] mt-0.5 tabular-nums">
                    ৳ {toBanglaNum(report.openingBalance.toLocaleString('en-US'))}
                  </div>
                </div>

                <div className="bg-[#EDF1F8] border border-[#C9D4E8] rounded-xl p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-xs text-[#243B6B] font-semibold">মোট আয়</div>
                  <div className="text-sm sm:text-base font-extrabold text-[#243B6B] mt-0.5 tabular-nums">
                    ৳ {toBanglaNum(report.totalIncome.toLocaleString('en-US'))}
                  </div>
                </div>

                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-xs text-[#9B2C2C] font-semibold">মোট ব্যয়</div>
                  <div className="text-sm sm:text-base font-extrabold text-[#9B2C2C] mt-0.5 tabular-nums">
                    ৳ {toBanglaNum(report.totalExpense.toLocaleString('en-US'))}
                  </div>
                </div>

                <div className="bg-[#EDE9E0] border border-[#A97D32]/40 rounded-xl p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-xs text-[#825D1D] font-bold">সমাপনী উদ্বৃত্ত</div>
                  <div className="text-sm sm:text-base font-extrabold text-[#17223B] mt-0.5 tabular-nums">
                    ৳ {toBanglaNum(report.closingBalance.toLocaleString('en-US'))}
                  </div>
                </div>
              </div>

              {/* Optional house collection note + house-based PDF download */}
              {report.houseCollectionTotal > 0 && (
                <div className="mx-3.5 sm:mx-4 mb-3 px-3 py-2 bg-[#F6F4EF] border border-[#E4DFD4] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[#646873] font-semibold">
                      বাড়ি ভিত্তিক চাঁদা ({toBanglaNum(report.houseDonorCount)} জন):
                    </span>
                    <span className="font-extrabold text-[#243B6B] tabular-nums">
                      ৳ {toBanglaNum(report.houseCollectionTotal.toLocaleString('en-US'))}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!!downloadingKey}
                    onClick={() => handleDownloadYearHousePdf(report.yearNum)}
                    className="h-8 px-2.5 bg-[#243B6B] hover:bg-[#17223B] text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition disabled:opacity-55 print:hidden"
                  >
                    <Download className="h-3 w-3 text-[#E2C27D]" />
                    <span>
                      {downloadingKey === `${report.yearNum}_houses_pdf`
                        ? housePdfProgress || 'তৈরি হচ্ছে...'
                        : 'বাড়ি ভিত্তিক PDF'}
                    </span>
                  </button>
                </div>
              )}

              {/* Expand / Collapse Category Breakdown Toggle */}
              <div className="border-t border-[#E4DFD4] print:hidden">
                <button
                  type="button"
                  onClick={() => setExpandedYear(isExpanded && selectedYearFilter === 'all' ? null : report.yearNum)}
                  className="w-full py-2.5 px-4 flex items-center justify-center gap-1.5 text-xs font-bold text-[#243B6B] hover:bg-[#EDE9E0]/60 transition cursor-pointer"
                >
                  <span>{isExpanded ? 'খাতওয়ারি হিসাব বন্ধ করুন' : 'খাতওয়ারি আয় ও ব্যয়ের হিসাব দেখুন'}</span>
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>

              {/* Income & Expense Breakdown */}
              {isExpanded && (
                <div className="border-t border-[#E4DFD4] p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F6F4EF]/50">
                  {/* Income Categories */}
                  <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-xl overflow-hidden">
                    <div className="bg-[#EDF1F8] px-3 py-2 border-b border-[#C9D4E8] flex justify-between text-xs font-extrabold text-[#17223B]">
                      <span>আয়ের খাতসমূহ</span>
                      <span className="tabular-nums">৳ {toBanglaNum(report.totalIncome.toLocaleString('en-US'))}</span>
                    </div>
                    {report.incomeCategories.length === 0 ? (
                      <p className="p-3 text-xs text-[#646873] text-center">কোনো আয় এন্ট্রি নেই</p>
                    ) : (
                      <div className="divide-y divide-[#E4DFD4]">
                        {report.incomeCategories.map((c) => (
                          <div key={c.category} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#2F343D] font-medium truncate">{c.category}</span>
                            <span className="font-bold text-[#243B6B] tabular-nums shrink-0">
                              ৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Expense Categories */}
                  <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-xl overflow-hidden">
                    <div className="bg-[#FEF2F2] px-3 py-2 border-b border-[#FECACA] flex justify-between text-xs font-extrabold text-[#9B2C2C]">
                      <span>ব্যয়ের খাতসমূহ</span>
                      <span className="tabular-nums">৳ {toBanglaNum(report.totalExpense.toLocaleString('en-US'))}</span>
                    </div>
                    {report.expenseCategories.length === 0 ? (
                      <p className="p-3 text-xs text-[#646873] text-center">কোনো ব্যয় এন্ট্রি নেই</p>
                    ) : (
                      <div className="divide-y divide-[#E4DFD4]">
                        {report.expenseCategories.map((c) => (
                          <div key={c.category} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#2F343D] font-medium truncate">{c.category}</span>
                            <span className="font-bold text-[#9B2C2C] tabular-nums shrink-0">
                              ৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Hidden Printable/Downloadable Year Summary Template (Crisp Grid + Centered Text) */}
              <div id={`year-summary-export-${report.yearNum}`} className="hidden bg-white text-[#17223B] p-4 box-border">
                <div className="border-2 border-[#17223B] p-4 space-y-3.5 bg-white">
                  {/* Centered Official Header */}
                  <div className="flex items-center justify-center gap-3.5 border-b-2 border-[#17223B] pb-2.5">
                    <img src={logo} onError={handleLogoError} alt="লোগো" className="h-13 w-13 rounded-full border-2 border-[#A97D32] object-cover" />
                    <div className="text-center">
                      <h2 className="text-[19px] font-extrabold text-[#17223B] leading-snug pt-0.5 pb-1">
                        সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ
                      </h2>
                      <p className="text-[13px] font-bold text-[#243B6B] leading-snug pb-1">
                        বার্ষিক আর্থিক রিপোর্টের সারসংক্ষেপ — {report.yearLabel}
                      </p>
                    </div>
                  </div>

                  {/* 4-Column Key Summary Grid Table */}
                  <table data-pdf-grid="true" className="w-full border-collapse border-[1.5px] border-[#17223B] text-center">
                    <thead>
                      <tr className="bg-[#17223B] text-[#F6F4EF] text-[11.5px]">
                        <th className="w-1/4 border border-[#3B4C73] pt-[5px] pb-[11px] px-2 font-bold">প্রারম্ভিক উদ্বৃত্ত</th>
                        <th className="w-1/4 border border-[#3B4C73] pt-[5px] pb-[11px] px-2 font-bold">মোট আয়</th>
                        <th className="w-1/4 border border-[#3B4C73] pt-[5px] pb-[11px] px-2 font-bold">মোট ব্যয়</th>
                        <th className="w-1/4 border border-[#3B4C73] pt-[5px] pb-[11px] px-2 font-bold">সমাপনী উদ্বৃত্ত</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="text-[14px] font-extrabold tabular-nums">
                        <td className="border border-[#8C97AB] bg-[#F6F4EF] pt-[6px] pb-[12px] px-2 text-[#17223B]">
                          ৳ {toBanglaNum(report.openingBalance.toLocaleString('en-US'))}/-
                        </td>
                        <td className="border border-[#8C97AB] bg-[#EDF1F8] pt-[6px] pb-[12px] px-2 text-[#243B6B]">
                          ৳ {toBanglaNum(report.totalIncome.toLocaleString('en-US'))}/-
                        </td>
                        <td className="border border-[#8C97AB] bg-[#FEF2F2] pt-[6px] pb-[12px] px-2 text-[#9B2C2C]">
                          ৳ {toBanglaNum(report.totalExpense.toLocaleString('en-US'))}/-
                        </td>
                        <td className="border border-[#8C97AB] bg-[#EDE9E0] pt-[6px] pb-[12px] px-2 text-[#17223B]">
                          ৳ {toBanglaNum(report.closingBalance.toLocaleString('en-US'))}/-
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {report.houseCollectionTotal > 0 && (
                    <table data-pdf-grid="true" className="w-full border-collapse border border-[#17223B] text-[12px]">
                      <tbody>
                        <tr className="bg-[#F6F4EF]">
                          <td className="w-2/3 border border-[#8C97AB] pt-[4px] pb-[10px] px-3 text-center font-bold text-[#17223B]">
                            বাড়ি ভিত্তিক চাঁদা আদায় ({toBanglaNum(report.houseDonorCount)} জন দাতা)
                          </td>
                          <td className="w-1/3 border border-[#8C97AB] pt-[4px] pb-[10px] px-3 text-center font-extrabold text-[#243B6B] tabular-nums">
                            ৳ {toBanglaNum(report.houseCollectionTotal.toLocaleString('en-US'))}/-
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}

                  {/* Income & Expense Side-by-Side Grid Tables */}
                  <div className="grid grid-cols-2 gap-3.5">
                    <table data-pdf-grid="true" className="w-full border-collapse border-[1.5px] border-[#17223B] text-[12px]">
                      <thead>
                        <tr className="bg-[#243B6B] text-white">
                          <th colSpan={2} className="border border-[#17223B] pt-[5px] pb-[11px] px-3 text-center font-extrabold">
                            আয়ের খাতওয়ারি বিবরণ
                          </th>
                        </tr>
                        <tr className="bg-[#EDF1F8] text-[#17223B] text-[11px]">
                          <th className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-bold">খাতের নাম</th>
                          <th className="w-[110px] border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-bold">টাকা</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.incomeCategories.map((c, idx) => (
                          <tr key={c.category} className={idx % 2 === 1 ? 'bg-[#F6F4EF]' : 'bg-white'}>
                            <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-semibold text-[#17223B]">{c.category}</td>
                            <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-bold text-[#243B6B] tabular-nums">
                              ৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}
                            </td>
                          </tr>
                        ))}
                        {report.incomeCategories.length === 0 && (
                          <tr>
                            <td colSpan={2} className="border border-[#8C97AB] pt-[8px] pb-[14px] text-center text-[#646873]">তথ্য নেই</td>
                          </tr>
                        )}
                      </tbody>
                    </table>

                    <table data-pdf-grid="true" className="w-full border-collapse border-[1.5px] border-[#17223B] text-[12px]">
                      <thead>
                        <tr className="bg-[#9B2C2C] text-white">
                          <th colSpan={2} className="border border-[#17223B] pt-[5px] pb-[11px] px-3 text-center font-extrabold">
                            ব্যয়ের খাতওয়ারি বিবরণ
                          </th>
                        </tr>
                        <tr className="bg-[#FEF2F2] text-[#9B2C2C] text-[11px]">
                          <th className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-bold">খাতের নাম</th>
                          <th className="w-[110px] border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-bold">টাকা</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.expenseCategories.map((c, idx) => (
                          <tr key={c.category} className={idx % 2 === 1 ? 'bg-[#F6F4EF]' : 'bg-white'}>
                            <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-semibold text-[#17223B]">{c.category}</td>
                            <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-bold text-[#9B2C2C] tabular-nums">
                              ৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}
                            </td>
                          </tr>
                        ))}
                        {report.expenseCategories.length === 0 && (
                          <tr>
                            <td colSpan={2} className="border border-[#8C97AB] pt-[8px] pb-[14px] text-center text-[#646873]">তথ্য নেই</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Signature Footer */}
                  <div className="pt-9 px-6 grid grid-cols-2 gap-12 text-center text-[12px] font-bold text-[#17223B]">
                    <div className="border-t border-[#17223B] pt-1 pb-1.5">অর্থ-সম্পাদক (মো: তারেক জামাল)</div>
                    <div className="border-t border-[#17223B] pt-1 pb-1.5">সভাপতি (মাস্টার মো: আবদুস সত্তার)</div>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Hidden Paginated House-Based PDF Renderer for Yearly House Downloads */}
      <HousePdfPagesRenderer pages={housePdfPages} idPrefix="report-house-pdf-page" />
    </div>
  );
}
