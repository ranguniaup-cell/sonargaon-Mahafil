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
  getTransactionYear
} from '../lib/transactionUtils';
import { exportElementToPdf, exportElementToJpg } from '../utils/html2canvasSafe';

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

              {/* Optional house collection note if present */}
              {report.houseCollectionTotal > 0 && (
                <div className="mx-3.5 sm:mx-4 mb-3 px-3 py-2 bg-[#F6F4EF] border border-[#E4DFD4] rounded-xl flex items-center justify-between text-xs">
                  <span className="text-[#646873] font-semibold">
                    বাড়ি ভিত্তিক চাঁদা আদায় ({toBanglaNum(report.houseDonorCount)} জন)
                  </span>
                  <span className="font-extrabold text-[#243B6B] tabular-nums">
                    ৳ {toBanglaNum(report.houseCollectionTotal.toLocaleString('en-US'))}
                  </span>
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

              {/* Hidden Printable/Downloadable Year Summary Template */}
              <div id={`year-summary-export-${report.yearNum}`} className="hidden bg-white text-[#17223B] p-6 space-y-5">
                <div className="flex items-center justify-center gap-3 border-b-2 border-[#17223B] pb-3">
                  <img src={logo} onError={handleLogoError} alt="লোগো" className="h-14 w-14 rounded-full border border-[#A97D32] object-cover" />
                  <div className="text-center">
                    <h2 className="text-xl font-extrabold text-[#17223B]">সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ</h2>
                    <p className="text-sm font-bold text-[#243B6B]">বার্ষিক আর্থিক রিপোর্টের সারসংক্ষেপ — {report.yearLabel}</p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 text-center">
                  <div className="border border-[#CFC9BC] rounded-lg p-3 bg-[#F6F4EF]">
                    <div className="text-[11px] font-semibold text-[#646873]">প্রারম্ভিক উদ্বৃত্ত</div>
                    <div className="text-base font-extrabold tabular-nums mt-1">৳ {toBanglaNum(report.openingBalance.toLocaleString('en-US'))}</div>
                  </div>
                  <div className="border border-[#C9D4E8] rounded-lg p-3 bg-[#EDF1F8]">
                    <div className="text-[11px] font-semibold text-[#243B6B]">মোট আয়</div>
                    <div className="text-base font-extrabold text-[#243B6B] tabular-nums mt-1">৳ {toBanglaNum(report.totalIncome.toLocaleString('en-US'))}</div>
                  </div>
                  <div className="border border-[#FECACA] rounded-lg p-3 bg-[#FEF2F2]">
                    <div className="text-[11px] font-semibold text-[#9B2C2C]">মোট ব্যয়</div>
                    <div className="text-base font-extrabold text-[#9B2C2C] tabular-nums mt-1">৳ {toBanglaNum(report.totalExpense.toLocaleString('en-US'))}</div>
                  </div>
                  <div className="border border-[#A97D32] rounded-lg p-3 bg-[#EDE9E0]">
                    <div className="text-[11px] font-bold text-[#825D1D]">সমাপনী উদ্বৃত্ত</div>
                    <div className="text-base font-extrabold text-[#17223B] tabular-nums mt-1">৳ {toBanglaNum(report.closingBalance.toLocaleString('en-US'))}</div>
                  </div>
                </div>

                {report.houseCollectionTotal > 0 && (
                  <div className="border border-[#CFC9BC] rounded-lg px-4 py-2 flex justify-between text-xs font-bold bg-[#F6F4EF]">
                    <span>বাড়ি ভিত্তিক চাঁদা আদায় ({toBanglaNum(report.houseDonorCount)} জন দাতা):</span>
                    <span>৳ {toBanglaNum(report.houseCollectionTotal.toLocaleString('en-US'))}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="border border-[#CFC9BC] rounded-lg overflow-hidden">
                    <div className="bg-[#EDF1F8] px-3 py-2 font-extrabold text-xs border-b border-[#CFC9BC]">আয়ের খাতওয়ারি বিবরণ</div>
                    <table className="w-full text-xs">
                      <tbody>
                        {report.incomeCategories.map((c) => (
                          <tr key={c.category} className="border-b border-[#E4DFD4] last:border-b-0">
                            <td className="py-1.5 px-3">{c.category}</td>
                            <td className="py-1.5 px-3 text-right font-bold tabular-nums">৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}</td>
                          </tr>
                        ))}
                        {report.incomeCategories.length === 0 && (
                          <tr><td className="p-3 text-center text-[#646873]">তথ্য নেই</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="border border-[#CFC9BC] rounded-lg overflow-hidden">
                    <div className="bg-[#FEF2F2] px-3 py-2 font-extrabold text-xs text-[#9B2C2C] border-b border-[#FECACA]">ব্যয়ের খাতওয়ারি বিবরণ</div>
                    <table className="w-full text-xs">
                      <tbody>
                        {report.expenseCategories.map((c) => (
                          <tr key={c.category} className="border-b border-[#E4DFD4] last:border-b-0">
                            <td className="py-1.5 px-3">{c.category}</td>
                            <td className="py-1.5 px-3 text-right font-bold tabular-nums text-[#9B2C2C]">৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}</td>
                          </tr>
                        ))}
                        {report.expenseCategories.length === 0 && (
                          <tr><td className="p-3 text-center text-[#646873]">তথ্য নেই</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="pt-8 flex justify-between text-xs font-bold text-[#17223B]">
                  <div className="border-t border-[#17223B] pt-1.5 px-4">অর্থ-সম্পাদক (মো: তারেক জামাল)</div>
                  <div className="border-t border-[#17223B] pt-1.5 px-4">সভাপতি (মাস্টার মো: আবদুস সত্তার)</div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
