import React from 'react';
import { Transaction } from '../types';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  Search,
  Filter,
  Printer,
  FileText,
  Download,
  X,
  Eye,
  Sparkles,
  BookOpen,
  Lock,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Building2,
  Coins,
  PlusCircle,
  ArrowUpRight,
  ArrowDownRight,
  Users,
  Layers,
  ShieldCheck,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Zap,
  Info,
  Home,
  ArrowRight
} from 'lucide-react';
import DonationReceiptModal from './DonationReceiptModal';
import AnnualLedgerReport from './AnnualLedgerReport';
import EditTransactionModal from './EditTransactionModal';
import ManualFinancialPostingModal from './ManualFinancialPostingModal';
import {
  isHouseCollection,
  getTransactionYear,
  sortTransactionsFIFO,
  isAutoUploadedTransaction,
  filterGeneralFinancialTransactions,
  GENERAL_INCOME_CATEGORIES,
  GENERAL_EXPENSE_CATEGORIES
} from '../lib/transactionUtils';

interface FinanceSectionProps {
  transactions: Transaction[];
  isAdminLoggedIn?: boolean;
  isFinancePublic?: boolean;
  onToggleFinancePublic?: (val: boolean) => void;
  setIsAdminLoggedIn?: (status: boolean) => void;
  onAddTransaction?: (newT: Omit<Transaction, 'id'>) => Promise<void> | void;
  onBatchAddTransactions?: (items: Omit<Transaction, 'id'>[]) => Promise<void> | void;
  onUpdateTransaction?: (updatedT: Transaction) => Promise<void> | void;
  onDeleteTransaction?: (id: string) => Promise<void> | void;
  onNavigate?: (tab: string) => void;
}

type AccountingDivision = 'manual-ledger' | 'house-accounting' | 'audit-comparison';

// Helper for Bangla digits
const toBanglaNum = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null || num === '') return '';
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (digit) => banglaDigits[parseInt(digit, 10)]);
};

// Helper for Gregorian date to Bangla string (১৫ই জুন, ২০২৬ইং)
const toBanglaDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const months = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
  ];
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = toBanglaNum(parts[0]);
  const month = months[parseInt(parts[1], 10) - 1];
  const day = toBanglaNum(parseInt(parts[2], 10));
  return `${day}ই ${month}, ${year}ইং`;
};

export default function FinanceSection({
  transactions = [],
  isAdminLoggedIn = false,
  isFinancePublic = false,
  onToggleFinancePublic,
  setIsAdminLoggedIn,
  onAddTransaction,
  onBatchAddTransactions,
  onUpdateTransaction,
  onDeleteTransaction,
  onNavigate
}: FinanceSectionProps) {
  // Top-Level Division State
  const [activeDivision, setActiveDivision] = React.useState<AccountingDivision>('manual-ledger');
  const [selectedYear, setSelectedYear] = React.useState<string>('2026');

  // Manual Ledger filtering states
  const [manualSearchQuery, setManualSearchQuery] = React.useState('');
  const [manualFilterType, setManualFilterType] = React.useState<'all' | 'income' | 'expense' | 'auto' | 'manual'>('all');
  const [manualSelectedCategory, setManualSelectedCategory] = React.useState<string>('all');

  // House Accounting filtering & expand states
  const [houseSearchQuery, setHouseSearchQuery] = React.useState('');
  const [expandedHouse, setExpandedHouse] = React.useState<string | null>(null);

  // Modals state
  const [showDonationReceiptModal, setShowDonationReceiptModal] = React.useState(false);
  const [receiptModalData, setReceiptModalData] = React.useState<any>(null);

  const [showReportModal, setShowReportModal] = React.useState(false);
  const [reportModalYear, setReportModalYear] = React.useState<string>('2026');

  const [showManualPostingModal, setShowManualPostingModal] = React.useState(false);
  const [editingTransaction, setEditingTransaction] = React.useState<Transaction | null>(null);
  const [showEditModal, setShowEditModal] = React.useState(false);

  // Admin password gate for restricted report downloads
  const [showAdminAuthModal, setShowAdminAuthModal] = React.useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = React.useState('');
  const [adminAuthError, setAdminAuthError] = React.useState('');
  const [pendingAuthAction, setPendingAuthAction] = React.useState<(() => void) | null>(null);

  const executeWithAdminAuth = (action: () => void) => {
    const isLogged = isAdminLoggedIn || sessionStorage.getItem('mahfil_admin_logged') === 'true';
    if (isLogged || isFinancePublic) {
      action();
    } else {
      setPendingAuthAction(() => action);
      setAdminPasswordInput('');
      setAdminAuthError('');
      setShowAdminAuthModal(true);
    }
  };

  const handleAdminAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasswordInput === 'T@a546195') {
      sessionStorage.setItem('mahfil_admin_logged', 'true');
      if (setIsAdminLoggedIn) {
        setIsAdminLoggedIn(true);
      }
      setShowAdminAuthModal(false);
      setAdminPasswordInput('');
      setAdminAuthError('');
      if (pendingAuthAction) {
        pendingAuthAction();
        setPendingAuthAction(null);
      }
    } else {
      setAdminAuthError('পাসওয়ার্ড সঠিক নয়! শুধুমাত্র দায়িত্বপ্রাপ্ত অ্যাডমিন হিসাব দেখতে বা অনুমোদন করতে পারবেন।');
    }
  };

  // ==========================================
  // DATA SEGREGATION (সম্পূর্ণ আলাদা দুইটি বিভাগ)
  // ==========================================

  // ১. ম্যানুয়াল আয়-ব্যয় লেনদেন (Strictly Central Vouchers / Manual Posting)
  const allManualTransactions = React.useMemo(() => {
    return transactions.filter((t) => !isHouseCollection(t));
  }, [transactions]);

  // ২. বাড়ি ভিত্তিক আয় ও চাঁদা লেনদেন (Strictly House-based Collections)
  const allHouseTransactions = React.useMemo(() => {
    return transactions.filter((t) => isHouseCollection(t));
  }, [transactions]);

  // Filter by selected year
  const yearManualTransactions = React.useMemo(() => {
    return allManualTransactions.filter((t) => {
      if (selectedYear === 'all') return true;
      return getTransactionYear(t).toString() === selectedYear;
    });
  }, [allManualTransactions, selectedYear]);

  const yearHouseTransactions = React.useMemo(() => {
    return allHouseTransactions.filter((t) => {
      if (selectedYear === 'all') return true;
      return getTransactionYear(t).toString() === selectedYear;
    });
  }, [allHouseTransactions, selectedYear]);

  // ==========================================
  // DIVISION 1: MANUAL FINANCIAL POSTING MATH
  // ==========================================
  const manualTotalIncome = React.useMemo(() => {
    return yearManualTransactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [yearManualTransactions]);

  const manualTotalExpense = React.useMemo(() => {
    return yearManualTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [yearManualTransactions]);

  const manualNetBalance = manualTotalIncome - manualTotalExpense;

  // Opening & Ending Carryover for Manual Central Fund
  const getManualCarryover = () => {
    if (selectedYear === 'all') {
      const allEnding = allManualTransactions.reduce((sum, t) => {
        if (getTransactionYear(t) >= 2023) {
          return sum + (t.type === 'income' ? t.amount : -t.amount);
        }
        return sum;
      }, 0);
      return { opening: 0, ending: allEnding };
    }

    const targetY = parseInt(selectedYear, 10);
    let opening = 0;
    allManualTransactions.forEach((t) => {
      const y = getTransactionYear(t);
      if (y < targetY && y >= 2023) {
        if (t.type === 'income') {
          opening += t.amount;
        } else {
          opening -= t.amount;
        }
      }
    });

    return {
      opening,
      ending: opening + manualNetBalance
    };
  };

  const { opening: manualOpeningBalance, ending: manualEndingBalance } = getManualCarryover();

  // Manual Expense Categories Grouping
  const manualExpenseBreakdown = React.useMemo(() => {
    const expenses = yearManualTransactions.filter((t) => t.type === 'expense');
    const groups: Record<string, number> = {};
    expenses.forEach((t) => {
      const cat = t.category || 'অন্যান্য খরচ';
      groups[cat] = (groups[cat] || 0) + t.amount;
    });
    return Object.entries(groups)
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: manualTotalExpense > 0 ? Math.round((amount / manualTotalExpense) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [yearManualTransactions, manualTotalExpense]);

  // Manual Income Categories Grouping
  const manualIncomeBreakdown = React.useMemo(() => {
    const incomes = yearManualTransactions.filter((t) => t.type === 'income');
    const groups: Record<string, number> = {};
    incomes.forEach((t) => {
      const cat = t.category || 'সাধারণ অনুদান';
      groups[cat] = (groups[cat] || 0) + t.amount;
    });
    return Object.entries(groups)
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: manualTotalIncome > 0 ? Math.round((amount / manualTotalIncome) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [yearManualTransactions, manualTotalIncome]);

  // Detailed Income Categories & Breakdown for selected year (specifically 2026 data visibility)
  const detailedIncomeCategoriesForYear = React.useMemo(() => {
    const incList = yearManualTransactions.filter((t) => t.type === 'income');
    const map: Record<string, { category: string; total: number; count: number; transactions: Transaction[] }> = {};

    incList.forEach((t) => {
      const cat = t.category?.trim() || 'অন্যান্য আয়';
      if (!map[cat]) {
        map[cat] = { category: cat, total: 0, count: 0, transactions: [] };
      }
      map[cat].total += t.amount;
      map[cat].count += 1;
      map[cat].transactions.push(t);
    });

    return Object.values(map)
      .map((item) => ({
        ...item,
        percentage: manualTotalIncome > 0 ? Math.round((item.total / manualTotalIncome) * 1000) / 10 : 0,
        transactions: sortTransactionsFIFO(item.transactions)
      }))
      .sort((a, b) => b.total - a.total);
  }, [yearManualTransactions, manualTotalIncome]);

  // Filtered Manual Transactions for table view - strictly sorted FIFO (প্রথমের পোস্টিং প্রথমে)
  const filteredManualTransactions = React.useMemo(() => {
    const list = yearManualTransactions.filter((t) => {
      if (manualFilterType === 'income' && t.type !== 'income') return false;
      if (manualFilterType === 'expense' && t.type !== 'expense') return false;
      if (manualFilterType === 'auto' && !isAutoUploadedTransaction(t)) return false;
      if (manualFilterType === 'manual' && isAutoUploadedTransaction(t)) return false;
      if (manualSelectedCategory !== 'all' && t.category !== manualSelectedCategory) return false;

      if (manualSearchQuery.trim()) {
        const q = manualSearchQuery.toLowerCase();
        const catMatch = (t.category || '').toLowerCase().includes(q);
        const donorMatch = (t.donorName || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const receiptMatch = (t.receiptNo || '').toLowerCase().includes(q);
        const byMatch = (t.recordedBy || '').toLowerCase().includes(q);
        if (!catMatch && !donorMatch && !descMatch && !receiptMatch && !byMatch) {
          return false;
        }
      }
      return true;
    });
    return sortTransactionsFIFO(list);
  }, [yearManualTransactions, manualFilterType, manualSelectedCategory, manualSearchQuery]);

  // Yearly summary list for manual central fund
  const manualYearlySummaryList = React.useMemo(() => {
    const years = [2023, 2024, 2025, 2026, 2027];
    let cumulative = 0;
    return years.map((y) => {
      const yrTrans = allManualTransactions.filter((t) => getTransactionYear(t) === y);
      const inc = yrTrans.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = yrTrans.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const net = inc - exp;
      const opening = cumulative;
      const totalAvailable = opening + inc;
      cumulative += net;
      return {
        year: y,
        opening,
        income: inc,
        totalAvailable,
        expense: exp,
        net,
        cumulative
      };
    });
  }, [allManualTransactions]);

  // ==========================================
  // DIVISION 2: HOUSE ACCOUNTING MATH
  // ==========================================
  const houseTotalIncome = React.useMemo(() => {
    return yearHouseTransactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [yearHouseTransactions]);

  // Group house transactions by house name
  const houseSummaryList = React.useMemo(() => {
    const map = new Map<
      string,
      {
        houseName: string;
        total: number;
        count: number;
        maxDonation: number;
        donors: Transaction[];
      }
    >();

    yearHouseTransactions.forEach((t) => {
      const h = (t.houseName && t.houseName.trim()) || 'অন্যান্য / সাধারণ কালেকশন';
      if (!map.has(h)) {
        map.set(h, {
          houseName: h,
          total: 0,
          count: 0,
          maxDonation: 0,
          donors: []
        });
      }
      const item = map.get(h)!;
      if (t.type === 'income') {
        item.total += t.amount;
        item.count += 1;
        if (t.amount > item.maxDonation) item.maxDonation = t.amount;
        item.donors.push(t);
      }
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [yearHouseTransactions]);

  const activeHousesCount = houseSummaryList.filter((h) => h.total > 0).length;
  const totalHouseDonorsCount = houseSummaryList.reduce((sum, h) => sum + h.count, 0);
  const topHouse = houseSummaryList[0] || null;

  // Filtered houses list for search
  const filteredHouseList = React.useMemo(() => {
    if (!houseSearchQuery.trim()) return houseSummaryList;
    const q = houseSearchQuery.toLowerCase();
    return houseSummaryList.filter((h) => {
      const nameMatch = h.houseName.toLowerCase().includes(q);
      const donorMatch = h.donors.some(
        (d) =>
          (d.donorName || '').toLowerCase().includes(q) ||
          (d.receiptNo || '').toLowerCase().includes(q)
      );
      return nameMatch || donorMatch;
    });
  }, [houseSummaryList, houseSearchQuery]);

  // Export functions
  const exportManualToCSV = () => {
    const headers = ['তারিখ,ধরন,খাত,দাতার নাম/বিবরণ,ভাউচার/রশিদ নং,টাকা,উৎস,এন্ট্রি কারী\n'];
    const rows = filteredManualTransactions.map((t) => {
      const typeLabel = t.type === 'income' ? 'আয়' : 'ব্যয়';
      const details = t.type === 'income' ? t.donorName || '' : t.description || '';
      const sourceLabel = isAutoUploadedTransaction(t) ? 'অটো আপলোড' : 'ম্যানুয়াল';
      return `"${t.date}","${typeLabel}","${t.category}","${details.replace(/"/g, '""')}","${t.receiptNo || ''}",${t.amount},"${sourceLabel}","${t.recordedBy}"\n`;
    });

    const blob = new Blob(['\uFEFF' + headers.concat(rows).join('')], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Manual_Finance_Ledger_${selectedYear}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportHouseToCSV = () => {
    const headers = ['বাড়ির নাম,দাতার নাম,রশিদ নং,তারিখ,টাকা,এন্ট্রি কারী\n'];
    const rows: string[] = [];
    houseSummaryList.forEach((h) => {
      h.donors.forEach((d) => {
        rows.push(`"${h.houseName}","${(d.donorName || '').replace(/"/g, '""')}","${d.receiptNo || ''}","${d.date}",${d.amount},"${d.recordedBy}"\n`);
      });
    });

    const blob = new Blob(['\uFEFF' + headers.concat(rows).join('')], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `House_Collections_${selectedYear}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div id="finance-section" className="space-y-8 pb-16 animate-fade-in print:p-0 text-[#2F343D]">
      {/* Title & Organization Header */}
      <div className="text-center max-w-3xl mx-auto space-y-2 print:hidden">
        <span className="text-xs sm:text-sm font-bold tracking-wider text-[#243B6B] uppercase bg-[#243B6B]/10 px-3.5 py-1 rounded-full border border-[#CFC9BC]">
          আর্থিক ব্যবস্থাপনা ও রিয়েল-টাইম খতিয়ান কেন্দ্র
        </span>
        <h2 className="text-2xl sm:text-3xl font-black text-[#17223B] tracking-tight">
          তহবিল ও আয়-ব্যয় অডিট বিভাগ
        </h2>
        <div className="h-0.5 w-24 bg-gradient-to-r from-transparent via-[#A97D32] to-transparent mx-auto mt-2"></div>
        <p className="text-[#2F343D]/80 text-xs sm:text-sm leading-relaxed font-light pt-1">
          হিসাবের শতভাগ স্বচ্ছতা বজায় রাখতে পরিষদের <b>কেন্দ্রীয় ম্যানুয়াল আয়-ব্যয় পোস্টিং</b> এবং <b>পাড়া/বাড়ি ভিত্তিক চাঁদা কালেকশন</b> সম্পূর্ণ আলাদা দুইটি স্বতন্ত্র বিভাগে হিসাবায়ন করা হয়েছে।
        </p>
      </div>

      {/* Admin Quick Visibility Control Banner */}
      {isAdminLoggedIn && (
        <div className="bg-gradient-to-r from-[#17223B] to-[#243B6B] text-white p-4 sm:p-5 rounded-2xl shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-[#2F4B85] print:hidden">
          <div className="flex items-center space-x-3.5">
            <div className={`p-2.5 rounded-xl shrink-0 ${isFinancePublic ? 'bg-[#3B5E9E]/20 text-[#B8CBEB] border border-[#7E9CD0]/30' : 'bg-amber-400/20 text-[#E2C27D] border border-amber-400/30'}`}>
              {isFinancePublic ? <CheckCircle2 className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#D4E0F5]">পাবলিক ভিজিবিলিটি স্ট্যাটাস</span>
                <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${isFinancePublic ? 'bg-[#2E4B85] text-white' : 'bg-amber-500 text-slate-950 font-extrabold'}`}>
                  {isFinancePublic ? '🟢 সবার জন্য উন্মুক্ত (Public Approved)' : '🔒 অ্যাডমিন সংরক্ষিত (Restricted)'}
                </span>
              </div>
              <p className="text-xs text-slate-200 font-light mt-0.5">
                {isFinancePublic
                  ? 'বর্তমানে সর্বসাধারণ যেকোনো সময় এই হিসাব ও খতিয়ান দেখতে ও ডাউনলোড করতে পারছে।'
                  : 'সাধারণ দর্শকরা এই হিসাব দেখতে পাচ্ছে না। অনুমোদন দিলে সবার জন্য উন্মুক্ত হবে।'}
              </p>
            </div>
          </div>
          {onToggleFinancePublic && (
            <button
              id="admin-toggle-finance-public-btn"
              type="button"
              onClick={() => onToggleFinancePublic(!isFinancePublic)}
              className={`px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm transition cursor-pointer flex items-center space-x-2 shrink-0 ${
                isFinancePublic
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-[#3B5E9E] hover:bg-[#C9D4E8] text-slate-950'
              }`}
            >
              {isFinancePublic ? (
                <>
                  <Lock className="h-4 w-4" />
                  <span>অপ্রকাশিত / প্রাইভেট করুন</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>অনুমোদন দিন ও পাবলিক করুন</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🌟 CRITICAL USER DIRECTIVE: দুইটা হিসাব পদ্ধতি আলাদা বিভাগে হিসাবে দেখাবেন 🌟 */}
      {/* ========================================================================= */}
      <div className="bg-white border-2 border-[#CFC9BC] rounded-3xl p-3 sm:p-4 shadow-sm space-y-3 print:hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-[#E4DFD4] pb-3">
          <div className="flex items-center space-x-2">
            <span className="p-2 bg-[#243B6B]/10 text-[#243B6B] rounded-xl">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#17223B]">
                হিসাব পদ্ধতি ও বিভাগ নির্বাচন (Accounting Divisions)
              </h3>
              <p className="text-[11px] text-gray-500 font-medium">
                হিসাবের নির্ভুলতা নিশ্চিত করতে কেন্দ্রীয় লেজার ও বাড়ি কালেকশন সম্পূর্ণ আলাদাভাবে পরিচালিত হচ্ছে
              </p>
            </div>
          </div>

          {/* Year Filter Dropdown */}
          <div className="flex items-center space-x-2 w-full md:w-auto">
            <span className="text-xs font-bold text-gray-600 whitespace-nowrap">অর্থবছর:</span>
            <select
              id="global-finance-year-filter"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="flex-1 md:flex-none px-3.5 py-2 bg-[#F6F4EF] border-2 border-[#243B6B]/30 rounded-xl text-xs sm:text-sm font-bold text-[#17223B] focus:outline-none focus:border-[#243B6B] cursor-pointer"
            >
              <option value="2027">২০২৭ খ্রি. অর্থবছর</option>
              <option value="2026">২০২৬ খ্রি. অর্থবছর</option>
              <option value="2025">২০২৫ খ্রি. অর্থবছর</option>
              <option value="2024">২০২৪ খ্রি. অর্থবছর</option>
              <option value="2023">২০২৩ খ্রি. অর্থবছর</option>
              <option value="all">সর্বকালীন হিসাব (২০২৩-বর্তমান)</option>
            </select>
          </div>
        </div>

        {/* Division Selector Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {/* Division 1: Manual Central Ledger */}
          <button
            type="button"
            id="division-tab-manual-ledger"
            onClick={() => setActiveDivision('manual-ledger')}
            className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer relative ${
              activeDivision === 'manual-ledger'
                ? 'bg-[#243B6B] text-white border-[#17223B] shadow-md scale-[1.01]'
                : 'bg-[#F6F4EF] hover:bg-[#EDE9E0] text-[#1A2420] border-[#E4DFD4]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center space-x-1.5 font-black text-xs sm:text-sm">
                <FileSpreadsheet className={`h-4 w-4 ${activeDivision === 'manual-ledger' ? 'text-[#E2C27D]' : 'text-[#243B6B]'}`} />
                <span>বিভাগ ১: ম্যানুয়াল আয়-ব্যয় পোস্টিং</span>
              </span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                activeDivision === 'manual-ledger' ? 'bg-white/20 text-white' : 'bg-[#E6ECF6] text-[#10192B]'
              }`}>
                কেন্দ্রীয় লেজার
              </span>
            </div>
            <p className={`text-[11px] leading-relaxed font-light ${activeDivision === 'manual-ledger' ? 'text-[#E6ECF6]' : 'text-gray-500'}`}>
              কেন্দ্রীয় সাধারণ আয়, দান এবং মাহফিলের কেন্দ্রীয় খরচ (মঞ্চ, মাইক, অতিথি হাদিয়া, তাবাররুক ইত্যাদি ভাউচার)।
            </p>
          </button>

          {/* Division 2: House-based Accounting */}
          <button
            type="button"
            id="division-tab-house-accounting"
            onClick={() => setActiveDivision('house-accounting')}
            className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer relative ${
              activeDivision === 'house-accounting'
                ? 'bg-[#17223B] text-white border-[#17223B] shadow-md scale-[1.01]'
                : 'bg-[#F6F4EF] hover:bg-[#EDE9E0] text-[#1A2420] border-[#E4DFD4]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center space-x-1.5 font-black text-xs sm:text-sm">
                <Building2 className={`h-4 w-4 ${activeDivision === 'house-accounting' ? 'text-[#E2C27D]' : 'text-[#17223B]'}`} />
                <span>বিভাগ ২: বাড়ি ভিত্তিক আয়-ব্যয়ের হিসাব</span>
              </span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                activeDivision === 'house-accounting' ? 'bg-white/20 text-white' : 'bg-amber-100 text-[#593C08]'
              }`}>
                পাড়া চাঁদা কালেকশন
              </span>
            </div>
            <p className={`text-[11px] leading-relaxed font-light ${activeDivision === 'house-accounting' ? 'text-[#E6ECF6]' : 'text-gray-500'}`}>
              গ্রামের প্রতিটি বাড়ি (যেমন বৈদ্য বাড়ী, সওদাগর বাড়ী) ও পরিবারসমূহের নিকট থেকে উত্তোলিত চাঁদা ও দাতার তালিকা।
            </p>
          </button>

          {/* Division 3: Comparative Overview */}
          <button
            type="button"
            id="division-tab-audit-comparison"
            onClick={() => setActiveDivision('audit-comparison')}
            className={`p-3.5 rounded-2xl text-left transition-all border cursor-pointer relative ${
              activeDivision === 'audit-comparison'
                ? 'bg-[#A97D32] text-white border-[#825D1D] shadow-md scale-[1.01]'
                : 'bg-[#F6F4EF] hover:bg-[#EDE9E0] text-[#1A2420] border-[#E4DFD4]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center space-x-1.5 font-black text-xs sm:text-sm">
                <ShieldCheck className={`h-4 w-4 ${activeDivision === 'audit-comparison' ? 'text-white' : 'text-[#825D1D]'}`} />
                <span>বিভাগ ৩: তুলনামূলক ও অডিট সারসংক্ষেপ</span>
              </span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                activeDivision === 'audit-comparison' ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-900'
              }`}>
                স্বচ্ছতা চিত্র
              </span>
            </div>
            <p className={`text-[11px] leading-relaxed font-light ${activeDivision === 'audit-comparison' ? 'text-amber-50' : 'text-gray-500'}`}>
              উভয় হিসাব পদ্ধতির পৃথক কলাম ও চার্ট পাশাপাশি পরিদর্শন এবং হিসাবনীতির আনুষ্ঠানিক নিরীক্ষা নোট।
            </p>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RENDER DIVISION 1: MANUAL CENTRAL LEDGER & FINANCIAL POSTINGS            */}
      {/* ========================================================================= */}
      {activeDivision === 'manual-ledger' && (
        <div className="space-y-6 animate-fade-in">
          {/* Informational Division Banner */}
          <div className="bg-[#EDF1F8]/80 border border-[#C9D4E8] rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start space-x-3">
              <span className="p-2 bg-[#E6ECF6] text-[#243B6B] rounded-xl shrink-0 mt-0.5">
                <FileSpreadsheet className="h-5 w-5" />
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#17223B]">
                  বিভাগ ১: কেন্দ্রীয় ম্যানুয়াল আয়-ব্যয় লেজার ও ভাউচার বিল
                </h4>
                <p className="text-[11px] text-gray-600 font-light leading-relaxed">
                  এই বিভাগে শুধুমাত্র কেন্দ্রীয় পরিচালন আয় ও ব্যয় প্রদর্শিত হচ্ছে। কোনো বাড়ি ভিত্তিক ব্যক্তি চাঁদা এই হিসাবে অন্তর্ভুক্ত করা হয়নি, যাতে কেন্দ্রীয় তহবিলের সঠিক হিসাব অক্ষুণ্ণ থাকে।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                id="open-manual-posting-modal-btn"
                onClick={() => setShowManualPostingModal(true)}
                className="px-3.5 py-2 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
              >
                <PlusCircle className="h-4 w-4 text-[#E2C27D]" />
                <span>+ নতুন ভাউচার পোস্টিং</span>
              </button>

              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('posting')}
                  className="px-3 py-2 bg-white hover:bg-[#EDE9E0] text-[#17223B] border border-[#CFC9BC] rounded-xl text-xs font-bold shadow-2xs transition flex items-center space-x-1 cursor-pointer"
                >
                  <span>পোস্টিং পেজ</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Division 1 Summary Cards (Manual Central Only) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* Total Manual Income */}
            <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs relative overflow-hidden flex items-center justify-between group">
              <div className="space-y-1.5 flex-1 mr-2">
                <span className="text-[#243B6B] text-xs font-semibold tracking-wide flex items-center gap-1">
                  <TrendingUp className="h-3.5 w-3.5 text-[#243B6B]" />
                  <span>{selectedYear === 'all' ? 'কেন্দ্রীয় সর্বমোট সংগৃহীত আয়' : `${toBanglaNum(selectedYear)} খ্রি. কেন্দ্রীয় মোট আয়`}</span>
                </span>
                <div className="text-2xl sm:text-3xl font-black text-[#17223B] flex items-center">
                  <span className="text-[#825D1D] mr-1">৳</span>
                  <span>{toBanglaNum(manualTotalIncome.toLocaleString('bn-BD'))}</span>
                </div>
                <div className="text-[10px] text-gray-500 font-medium">
                  সাধারণ অনুদান, সদস্য চাঁদা, রশিদ বই ও কেন্দ্রীয় প্রাপ্তি
                </div>
              </div>
              <div className="h-11 w-11 bg-[#EDF1F8] border border-[#C9D4E8] rounded-xl flex items-center justify-center text-[#243B6B] group-hover:scale-105 transition shrink-0">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>

            {/* Total Manual Expense */}
            <div className="bg-white border border-[#E4DFD4] rounded-2xl p-5 shadow-xs relative overflow-hidden flex items-center justify-between group">
              <div className="space-y-1.5 flex-1 mr-2">
                <span className="text-[#991B1B] text-xs font-semibold tracking-wide flex items-center gap-1">
                  <TrendingDown className="h-3.5 w-3.5 text-[#991B1B]" />
                  <span>{selectedYear === 'all' ? 'কেন্দ্রীয় সর্বমোট ব্যয়' : `${toBanglaNum(selectedYear)} খ্রি. কেন্দ্রীয় মোট ব্যয়`}</span>
                </span>
                <div className="text-2xl sm:text-3xl font-black text-[#17223B] flex items-center tabular-nums">
                  <span className="text-[#825D1D] mr-1">৳</span>
                  <span>{toBanglaNum(manualTotalExpense.toLocaleString('bn-BD'))}</span>
                </div>
                <div className="text-[10px] text-[#646873] font-medium">
                  মঞ্চ, তাবাররুক, মাইক, বক্তা হাদিয়া ও ডেকোরেশন খরচ
                </div>
              </div>
              <div className="h-11 w-11 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex items-center justify-center text-[#991B1B] group-hover:scale-105 transition shrink-0">
                <TrendingDown className="h-5 w-5" />
              </div>
            </div>

            {/* Net Balance (Closing Cash in Hand for Central Manual Fund) */}
            <div className="bg-[#17223B] text-[#F6F4EF] border border-[#A97D32]/60 rounded-2xl p-5 shadow-md relative overflow-hidden flex items-center justify-between group sm:col-span-1">
              <div className="space-y-1.5 flex-1 mr-2">
                <span className="text-[#E2C27D] text-xs font-bold tracking-wide flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5 text-[#E2C27D]" />
                  <span>{selectedYear === 'all' ? 'কেন্দ্রীয় উদ্বৃত্ত তহবিল' : `${toBanglaNum(selectedYear)} খ্রি. কেন্দ্রীয় সমাপনী হাতে নগদ`}</span>
                </span>
                <div className={`text-2xl sm:text-3xl font-black flex items-center tabular-nums ${manualEndingBalance >= 0 ? 'text-[#F6F4EF]' : 'text-red-300'}`}>
                  <span className="text-[#E2C27D] mr-1">৳</span>
                  <span>{toBanglaNum(manualEndingBalance.toLocaleString('bn-BD'))}</span>
                </div>
                {selectedYear !== 'all' ? (
                  <div className="text-[10px] text-[#F6F4EF]/85 space-y-0.5 bg-[#10192B]/60 p-2 rounded-lg border border-white/10">
                    <div className="flex justify-between">
                      <span>প্রারম্ভিক উদ্বৃত্ত:</span>
                      <span className="font-mono tabular-nums font-bold">৳ {toBanglaNum(manualOpeningBalance.toLocaleString('bn-BD'))}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>চলতি নিট স্থিতি:</span>
                      <span className="font-mono tabular-nums font-bold">
                        {manualNetBalance >= 0 ? '+' : '-'} ৳ {toBanglaNum(Math.abs(manualNetBalance).toLocaleString('bn-BD'))}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-[10px] text-[#E2C27D]/90 flex items-center space-x-1">
                    <span>২০২৩ হতে বর্তমান কেন্দ্রীয় তহবিল স্থিতি</span>
                  </div>
                )}
              </div>
              <div className="h-11 w-11 bg-white/10 border border-[#E2C27D]/30 rounded-xl flex items-center justify-center text-[#E2C27D] shrink-0">
                <Coins className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Central Expense & Income Categories Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Expense Breakdown */}
            <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-2.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#17223B] flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4 text-red-600" />
                  <span>কেন্দ্রীয় ব্যয়ের খাতভিত্তিক হিসাব ({toBanglaNum(selectedYear === 'all' ? 'সর্বকালীন' : selectedYear)})</span>
                </h4>
                <span className="text-[11px] font-mono font-bold text-red-700">
                  মোট: ৳{toBanglaNum(manualTotalExpense.toLocaleString('bn-BD'))}
                </span>
              </div>

              {manualExpenseBreakdown.length > 0 ? (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {manualExpenseBreakdown.map((item) => (
                    <div key={item.category} className="space-y-1">
                      <div className="flex justify-between text-xs text-gray-700">
                        <span className="font-semibold">{item.category}</span>
                        <div className="space-x-1.5 font-mono">
                          <span className="font-bold text-red-700">৳{toBanglaNum(item.amount.toLocaleString('bn-BD'))}</span>
                          <span className="text-gray-400 text-[10px]">({toBanglaNum(item.percentage)}%)</span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-[#EDE9E0] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-600 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(item.percentage, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500 py-6 text-center">কোনো কেন্দ্রীয় ব্যয়ের রেকর্ড পাওয়া যায়নি।</p>
              )}
            </div>

            {/* Income Breakdown */}
            <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-2.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#17223B] flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-[#243B6B]" />
                  <span>কেন্দ্রীয় আয়ের খাতভিত্তিক হিসাব ({toBanglaNum(selectedYear === 'all' ? 'সর্বকালীন' : selectedYear)})</span>
                </h4>
                <span className="text-[11px] font-mono font-bold text-[#243B6B]">
                  মোট: ৳{toBanglaNum(manualTotalIncome.toLocaleString('bn-BD'))}
                </span>
              </div>

              {manualIncomeBreakdown.length > 0 ? (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {manualIncomeBreakdown.map((item) => (
                    <div key={item.category} className="space-y-1">
                      <div className="flex justify-between text-xs text-gray-700">
                        <span className="font-semibold">{item.category}</span>
                        <div className="space-x-1.5 font-mono">
                          <span className="font-bold text-[#243B6B]">৳{toBanglaNum(item.amount.toLocaleString('bn-BD'))}</span>
                          <span className="text-gray-400 text-[10px]">({toBanglaNum(item.percentage)}%)</span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-[#EDE9E0] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#243B6B] rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(item.percentage, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500 py-6 text-center">কোনো কেন্দ্রীয় আয়ের রেকর্ড পাওয়া যায়নি।</p>
              )}
            </div>
          </div>

          {/* Dedicated Section: আয়ের সকল খাতের পূর্ণাঙ্গ চিত্র ও পোস্টিং */}
          {(selectedYear === '2027' || selectedYear === '2026' || selectedYear === 'all') && (
            <div className="bg-white border-2 border-[#243B6B]/30 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4DFD4] pb-3">
                <div className="flex items-center gap-2">
                  <span className="p-2 bg-[#E6ECF6] text-[#243B6B] rounded-xl shrink-0">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-base font-black text-[#17223B]">
                        {selectedYear === 'all' ? 'সর্বকালীন' : `${toBanglaNum(selectedYear)}`} সালের সকল আয়ের খাতের বিস্তারিত পোস্ট তালিকা
                      </h4>
                      <span className="inline-flex items-center gap-1 text-[10px] bg-[#E6ECF6] text-[#17223B] font-extrabold px-2.5 py-0.5 rounded-full">
                        📌 মোট {toBanglaNum(detailedIncomeCategoriesForYear.length)}টি খাতের পোস্টিং
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 font-light mt-0.5">
                      পোস্টকৃত সকল আয়ের খাত নিচে আলাদা কার্ডে প্রদর্শিত হচ্ছে। কোনো খাত বাদ পড়েনি।
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setManualFilterType('income');
                      setManualSelectedCategory('all');
                    }}
                    className="px-3 py-1.5 bg-[#EDF1F8] hover:bg-[#E6ECF6] text-[#17223B] border border-[#C9D4E8] rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    সকল আয়ের ভাউচার দেখুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowManualPostingModal(true)}
                    className="px-3 py-1.5 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1 cursor-pointer"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#E2C27D]" />
                    <span>+ নতুন খাত পোস্ট</span>
                  </button>
                </div>
              </div>

              {detailedIncomeCategoriesForYear.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {detailedIncomeCategoriesForYear.map((catItem) => {
                    const isFiltered = manualSelectedCategory === catItem.category;
                    return (
                      <div
                        key={catItem.category}
                        className={`rounded-xl p-3.5 border transition-all ${
                          isFiltered
                            ? 'bg-[#EDF1F8] border-[#3B5E9E] shadow-sm ring-1 ring-[#243B6B]'
                            : 'bg-[#F6F4EF] hover:bg-[#EDE9E0]/80 border-[#E4DFD4]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="text-xs font-extrabold text-[#17223B] leading-snug">
                            {catItem.category}
                          </span>
                          <span className="text-[10px] bg-white border border-[#E4DFD4] text-gray-600 font-mono font-bold px-1.5 py-0.5 rounded shrink-0">
                            {toBanglaNum(catItem.count)}টি পোস্টিং
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between pt-1 border-t border-[#E4DFD4]/60">
                          <span className="text-sm sm:text-base font-black text-[#243B6B] font-mono">
                            ৳{toBanglaNum(catItem.total.toLocaleString('bn-BD'))}
                          </span>
                          <span className="text-[10px] text-gray-500 font-bold">
                            {toBanglaNum(catItem.percentage)}%
                          </span>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-[#E4DFD4]/80 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              if (isFiltered) {
                                setManualSelectedCategory('all');
                              } else {
                                setManualSelectedCategory(catItem.category);
                                setManualFilterType('income');
                              }
                            }}
                            className={`text-[11px] font-bold px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                              isFiltered
                                ? 'bg-[#243B6B] text-white'
                                : 'bg-white hover:bg-[#EDF1F8] text-[#243B6B] border border-[#C9D4E8]'
                            }`}
                          >
                            <span>{isFiltered ? 'ফিল্টার বাতিল' : 'ভাউচারগুলো ফিল্টার করুন'}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-8 text-center bg-[#F6F4EF] rounded-xl border border-dashed border-[#CFC9BC]">
                  <p className="text-xs text-gray-500 font-medium">
                    {toBanglaNum(selectedYear === 'all' ? 'সর্বকালীন' : '২০২৬')} সালের জন্য এখনও কোনো আয়ের খাত পোস্টিং করা হয়নি।
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowManualPostingModal(true)}
                    className="mt-3 px-4 py-2 bg-[#243B6B] text-white text-xs font-bold rounded-xl hover:bg-[#1A2D54] transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <PlusCircle className="h-4 w-4 text-[#E2C27D]" />
                    <span>২০২৬ সালের আয়ের খাত পোস্টিং শুরু করুন</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Central Timeline Summary (২০২৩-বর্তমান) */}
          <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-2">
              <div>
                <h4 className="text-xs sm:text-sm font-black text-[#17223B] flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#243B6B]" />
                  <span>কেন্দ্রীয় তহবিল প্রবাহ টাইমলাইন (২০২৩ হতে বর্তমান)</span>
                </h4>
                <p className="text-[11px] text-gray-500 font-light">
                  শুধুমাত্র কেন্দ্রীয় আয়-ব্যয় ভাউচারের বছরভিত্তিক স্থিতি স্থানান্তর
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {manualYearlySummaryList.map((summary) => (
                <div key={summary.year} className="bg-[#F6F4EF] border border-[#E4DFD4] rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center border-b border-[#E4DFD4] pb-1">
                    <span className="text-xs font-bold text-[#17223B]">{toBanglaNum(summary.year)} অর্থবছর</span>
                    <span className="text-[10px] bg-[#E6ECF6] text-[#10192B] font-bold px-1.5 py-0.5 rounded-md">
                      ভাউচার হিসাব
                    </span>
                  </div>
                  <div className="text-[11px] space-y-1">
                    <div className="flex justify-between text-gray-600">
                      <span>প্রারম্ভিক:</span>
                      <span className="font-mono font-bold">৳{toBanglaNum(summary.opening.toLocaleString('bn-BD'))}</span>
                    </div>
                    <div className="flex justify-between text-[#243B6B]">
                      <span>আয়:</span>
                      <span className="font-mono font-bold">+৳{toBanglaNum(summary.income.toLocaleString('bn-BD'))}</span>
                    </div>
                    <div className="flex justify-between text-red-600">
                      <span>ব্যয়:</span>
                      <span className="font-mono font-bold">-৳{toBanglaNum(summary.expense.toLocaleString('bn-BD'))}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-dashed border-[#E4DFD4] font-bold text-[#17223B]">
                      <span>সমাপনী স্থিতি:</span>
                      <span className="font-mono text-[#243B6B]">৳{toBanglaNum(summary.cumulative.toLocaleString('bn-BD'))}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Central Ledger Table with Search & Filter */}
          <section className="bg-white border border-[#CFC9BC] rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-[#F6F4EF] border-b border-[#CFC9BC] space-y-3">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#17223B]">
                      কেন্দ্রীয় ম্যানুয়াল ভাউচার ও আয়-ব্যয় তালিকা
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] bg-[#EDF1F8] text-[#17223B] font-bold px-2 py-0.5 rounded-full border border-[#C9D4E8]">
                      📌 প্রথমের পোস্টিং প্রথমে (FIFO ক্রম)
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 font-medium">
                    মোট প্রদর্শিত ভাউচার: {toBanglaNum(filteredManualTransactions.length)} টি (বাড়ি ভিত্তিক চাঁদা আলাদা)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={exportManualToCSV}
                    className="px-3 py-1.5 bg-white hover:bg-[#EDE9E0] border border-[#CFC9BC] rounded-lg text-xs font-bold text-[#17223B] shadow-2xs transition flex items-center space-x-1 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#243B6B]" />
                    <span>CSV ডাউনলোড</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      executeWithAdminAuth(() => {
                        setReportModalYear(selectedYear);
                        setShowReportModal(true);
                      });
                    }}
                    className="px-3 py-1.5 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-lg text-xs font-bold shadow-2xs transition flex items-center space-x-1 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>PDF ও প্রিন্ট ভিউ</span>
                  </button>
                </div>
              </div>

              {/* Filters row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                {/* Search */}
                <div className="sm:col-span-4 relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Search className="h-3.5 w-3.5" />
                  </div>
                  <input
                    type="text"
                    placeholder="খাত, বিবরণ, দাতা বা ভাউচার নং..."
                    value={manualSearchQuery}
                    onChange={(e) => setManualSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#CFC9BC] rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#243B6B]"
                  />
                </div>

                {/* Type buttons */}
                <div className="sm:col-span-5 flex rounded-xl bg-slate-200/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setManualFilterType('all')}
                    className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${
                      manualFilterType === 'all' ? 'bg-[#243B6B] text-white shadow-2xs' : 'text-gray-700 hover:text-black'
                    }`}
                  >
                    সকল
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualFilterType('income')}
                    className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${
                      manualFilterType === 'income' ? 'bg-[#17223B] text-white shadow-2xs' : 'text-gray-700 hover:text-black'
                    }`}
                  >
                    আয়
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualFilterType('expense')}
                    className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${
                      manualFilterType === 'expense' ? 'bg-red-600 text-white shadow-2xs' : 'text-gray-700 hover:text-black'
                    }`}
                  >
                    ব্যয়
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualFilterType('manual')}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition ${
                      manualFilterType === 'manual' ? 'bg-amber-600 text-white shadow-2xs' : 'text-gray-700 hover:text-black'
                    }`}
                  >
                    ✏️ ম্যানুয়াল
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualFilterType('auto')}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition ${
                      manualFilterType === 'auto' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-gray-700 hover:text-black'
                    }`}
                  >
                    ⚡ অটো
                  </button>
                </div>

                {/* Category select */}
                <div className="sm:col-span-3">
                  <select
                    value={manualSelectedCategory}
                    onChange={(e) => setManualSelectedCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#CFC9BC] rounded-xl text-xs text-gray-800 focus:outline-none focus:border-[#243B6B] cursor-pointer"
                  >
                    <option value="all">সকল খাত (All)</option>
                    {Array.from(new Set(yearManualTransactions.map((t) => t.category).filter(Boolean))).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#CFC9BC] text-xs">
                <thead className="bg-[#EDE9E0]">
                  <tr>
                    <th scope="col" className="px-2.5 py-2.5 text-center font-bold text-[#17223B] w-12">ক্রম</th>
                    <th scope="col" className="px-3.5 py-2.5 text-left font-bold text-[#17223B]">তারিখ</th>
                    <th scope="col" className="px-3 py-2.5 text-center font-bold text-[#17223B]">ভাউচার/রশিদ</th>
                    <th scope="col" className="px-3.5 py-2.5 text-left font-bold text-[#17223B]">খাত</th>
                    <th scope="col" className="px-3.5 py-2.5 text-left font-bold text-[#17223B]">বিবরণ / দাতার নাম</th>
                    <th scope="col" className="px-2.5 py-2.5 text-center font-bold text-[#17223B]">উৎস</th>
                    <th scope="col" className="px-2.5 py-2.5 text-center font-bold text-[#17223B]">ধরন</th>
                    <th scope="col" className="px-3.5 py-2.5 text-right font-bold text-[#17223B]">টাকা</th>
                    <th scope="col" className="px-3 py-2.5 text-center font-bold text-[#17223B] print:hidden">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4] bg-white">
                  {filteredManualTransactions.length > 0 ? (
                    filteredManualTransactions.map((t, idx) => {
                      const isAuto = isAutoUploadedTransaction(t);
                      return (
                        <tr key={t.id} className="hover:bg-[#EDE9E0]/60 transition">
                          <td className="px-2.5 py-2.5 whitespace-nowrap text-center font-mono font-bold text-gray-500">
                            {toBanglaNum(idx + 1)}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap text-gray-700">{toBanglaDate(t.date)}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center font-mono font-bold text-[#243B6B]">
                            {t.receiptNo ? toBanglaNum(t.receiptNo) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <span className="font-bold text-[#17223B]">{t.category || 'অন্যান্য'}</span>
                          </td>
                          <td className="px-3.5 py-2.5 max-w-xs truncate text-gray-800">
                            {t.type === 'income' ? t.donorName || '-' : t.description || '-'}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap text-center">
                            {isAuto ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <Zap className="h-2.5 w-2.5" />
                                <span>অটো</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FAF6EC] text-[#704D0D] border border-[#E6D5B0]">
                                <Pencil className="h-2.5 w-2.5" />
                                <span>ম্যানুয়াল</span>
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap text-center">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                t.type === 'income'
                                  ? 'bg-[#243B6B]/10 text-[#243B6B]'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {t.type === 'income' ? 'আয়' : 'ব্যয়'}
                            </span>
                          </td>
                          <td
                            className={`px-3.5 py-2.5 whitespace-nowrap text-right font-black font-mono ${
                              t.type === 'income' ? 'text-[#243B6B]' : 'text-red-700'
                            }`}
                          >
                            {t.type === 'income' ? '+' : '-'} {toBanglaNum(t.amount.toLocaleString('bn-BD'))} ৳
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center print:hidden">
                            <div className="flex items-center justify-center space-x-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setReceiptModalData(t);
                                  setShowDonationReceiptModal(true);
                                }}
                                className="p-1 hover:bg-[#EDE9E0] rounded text-[#243B6B] transition cursor-pointer"
                                title="রশিদ প্রিভিউ"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>

                              {isAdminLoggedIn && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTransaction(t);
                                      setShowEditModal(true);
                                    }}
                                    className="p-1 hover:bg-[#FAF6EC] rounded text-[#825D1D] transition cursor-pointer"
                                    title="এডিট করুন"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>

                                  {onDeleteTransaction && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (confirm(`আপনি কি এই লেনদেনটি (${t.category} - ৳${t.amount}) মুছে ফেলতে চান?`)) {
                                          await onDeleteTransaction(t.id);
                                        }
                                      }}
                                      className="p-1 hover:bg-red-50 rounded text-red-600 transition cursor-pointer"
                                      title="ডিলিট করুন"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-gray-400 text-xs">
                        কোনো ম্যানুয়াল ভাউচার বা লেনদেন পাওয়া যায়নি।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Total */}
            <div className="p-3.5 bg-[#F6F4EF] text-xs font-bold border-t border-[#CFC9BC] flex justify-between items-center text-gray-700">
              <span>প্রদর্শিত রেকর্ড: {toBanglaNum(filteredManualTransactions.length)} টি</span>
              <span className="text-[#17223B]">
                নিট চলতি ব্যালেন্স: <span className={manualNetBalance >= 0 ? 'text-[#243B6B]' : 'text-red-700 font-bold'}>৳ {toBanglaNum(manualNetBalance.toLocaleString('bn-BD'))}</span>
              </span>
            </div>
          </section>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RENDER DIVISION 2: HOUSE-WISE INCOME & COLLECTION ACCOUNTS               */}
      {/* ========================================================================= */}
      {activeDivision === 'house-accounting' && (
        <div className="space-y-6 animate-fade-in">
          {/* Informational Division Banner */}
          <div className="bg-[#FAF6EC]/80 border border-[#E6D5B0] rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start space-x-3">
              <span className="p-2 bg-amber-100 text-[#593C08] rounded-xl shrink-0 mt-0.5">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-amber-950">
                  বিভাগ ২: বাড়ি ভিত্তিক আয় ও চাঁদা কালেকশন হিসাব
                </h4>
                <p className="text-[11px] text-[#593C08]/80 font-light leading-relaxed">
                  গ্রামের প্রতিটি বাড়ি ও পরিবারের ব্যক্তিকেন্দ্রিক চাঁদা আদায়ের বিস্তারিত খতিয়ান। কেন্দ্রীয় মঞ্চ, প্রচার বা অতিথি খরচের হিসাব এই বিভাগে অন্তর্ভুক্ত নয়—তা সম্পূর্ণ আলাদাভাবে বিভাগ ১-এ সংরক্ষিত।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onNavigate && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('house-report')}
                    className="px-3 py-2 bg-[#17223B] hover:bg-[#243B6B] text-white rounded-xl text-xs font-bold shadow-2xs transition flex items-center space-x-1 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#E2C27D]" />
                    <span>বাড়ি রিপোর্ট ও কালেকশন শিট</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('house-donations')}
                    className="px-3 py-2 bg-white hover:bg-[#EDE9E0] text-amber-950 border border-[#D8BE84] rounded-xl text-xs font-bold shadow-2xs transition flex items-center space-x-1 cursor-pointer"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#825D1D]" />
                    <span>বাড়ি চাঁদা এন্ট্রি</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Division 2 Summary Cards (House Collections Only) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* Total House Collection */}
            <div className="bg-white border-2 border-[#243B6B]/30 rounded-2xl p-5 shadow-xs relative overflow-hidden flex items-center justify-between group">
              <div className="space-y-1.5 flex-1 mr-2">
                <span className="text-[#17223B] text-xs font-bold tracking-wide flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-[#243B6B]" />
                  <span>{selectedYear === 'all' ? 'সর্বমোট সংগৃহীত বাড়ি চাঁদা' : `${toBanglaNum(selectedYear)} খ্রি. সর্বমোট বাড়ি চাঁদা`}</span>
                </span>
                <div className="text-2xl sm:text-3xl font-black text-[#17223B] flex items-center">
                  <span className="text-[#825D1D] mr-1">৳</span>
                  <span>{toBanglaNum(houseTotalIncome.toLocaleString('bn-BD'))}</span>
                </div>
                <div className="text-[10px] text-gray-500 font-medium">
                  গ্রামের সকল বাড়ি হতে সংগৃহীত মোট চাঁদা
                </div>
              </div>
              <div className="h-11 w-11 bg-[#EDF1F8] border border-[#C9D4E8] rounded-xl flex items-center justify-center text-[#17223B] group-hover:scale-105 transition shrink-0">
                <Coins className="h-5 w-5" />
              </div>
            </div>

            {/* Total Active Houses */}
            <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs relative overflow-hidden flex items-center justify-between group">
              <div className="space-y-1.5 flex-1 mr-2">
                <span className="text-[#704D0D] text-xs font-bold tracking-wide flex items-center gap-1">
                  <Home className="h-3.5 w-3.5 text-[#825D1D]" />
                  <span>সক্রিয় সংগ্রাহক বাড়ির সংখ্যা</span>
                </span>
                <div className="text-2xl sm:text-3xl font-black text-[#17223B] flex items-center">
                  <span>{toBanglaNum(activeHousesCount)}</span>
                  <span className="text-xs font-semibold text-gray-500 ml-1.5">টি বাড়ি</span>
                </div>
                <div className="text-[10px] text-gray-500 font-medium">
                  যেসব বাড়ি হতে চাঁদা জমা হয়েছে
                </div>
              </div>
              <div className="h-11 w-11 bg-[#FAF6EC] border border-[#E6D5B0] rounded-xl flex items-center justify-center text-[#825D1D] group-hover:scale-105 transition shrink-0">
                <Building2 className="h-5 w-5" />
              </div>
            </div>

            {/* Total Donors Count */}
            <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs relative overflow-hidden flex items-center justify-between group">
              <div className="space-y-1.5 flex-1 mr-2">
                <span className="text-[#243B6B] text-xs font-bold tracking-wide flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#243B6B]" />
                  <span>মোট চাঁতাদাতা পরিবার/সদস্য</span>
                </span>
                <div className="text-2xl sm:text-3xl font-black text-[#17223B] flex items-center">
                  <span>{toBanglaNum(totalHouseDonorsCount)}</span>
                  <span className="text-xs font-semibold text-gray-500 ml-1.5">জন সম্মানিত দাতা</span>
                </div>
                {topHouse && (
                  <div className="text-[10px] text-[#17223B] font-semibold truncate">
                    শীর্ষ বাড়ি: {topHouse.houseName} (৳{toBanglaNum(topHouse.total.toLocaleString('bn-BD'))})
                  </div>
                )}
              </div>
              <div className="h-11 w-11 bg-[#EDF1F8] border border-[#C9D4E8] rounded-xl flex items-center justify-center text-[#243B6B] group-hover:scale-105 transition shrink-0">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* House-by-House Collection Cards & Grid */}
          <div className="bg-white border border-[#CFC9BC] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-[#E4DFD4] pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#17223B] flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-[#243B6B]" />
                  <span>বাড়ি ভিত্তিক চাঁদা কালেকশন তালিকা ({toBanglaNum(selectedYear === 'all' ? 'সর্বকালীন' : selectedYear)})</span>
                </h3>
                <p className="text-[11px] text-gray-500 font-medium">
                  প্রতিটি বাড়ির কার্ডে ক্লিক করে ওই বাড়ির সকল দাতার নাম ও রশিদ নম্বর দেখুন
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Search className="h-3.5 w-3.5" />
                  </div>
                  <input
                    type="text"
                    placeholder="বাড়ির নাম বা দাতার নাম..."
                    value={houseSearchQuery}
                    onChange={(e) => setHouseSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-[#F6F4EF] border border-[#CFC9BC] rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#243B6B]"
                  />
                </div>

                <button
                  type="button"
                  onClick={exportHouseToCSV}
                  className="px-3 py-1.5 bg-white hover:bg-[#EDE9E0] border border-[#CFC9BC] rounded-xl text-xs font-bold text-[#17223B] shadow-2xs transition flex items-center space-x-1 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#243B6B]" />
                  <span>CSV এক্সপোর্ট</span>
                </button>
              </div>
            </div>

            {/* Houses Grid */}
            {filteredHouseList.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredHouseList.map((house, idx) => {
                  const isExpanded = expandedHouse === house.houseName;
                  const avgDonation = house.count > 0 ? Math.round(house.total / house.count) : 0;
                  return (
                    <div
                      key={house.houseName}
                      className="border border-[#E4DFD4] rounded-2xl bg-[#F6F4EF] hover:bg-white transition duration-200 shadow-2xs overflow-hidden"
                    >
                      {/* House Card Header */}
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="h-6 w-6 rounded-full bg-[#E6ECF6] text-[#17223B] font-black text-xs flex items-center justify-center font-mono">
                              {toBanglaNum(idx + 1)}
                            </span>
                            <h4 className="text-sm font-black text-[#17223B]">{house.houseName}</h4>
                          </div>

                          <div className="text-right font-mono">
                            <span className="text-base font-black text-[#243B6B]">
                              ৳ {toBanglaNum(house.total.toLocaleString('bn-BD'))}
                            </span>
                          </div>
                        </div>

                        {/* House Quick Metrics */}
                        <div className="grid grid-cols-3 gap-2 text-center text-[10px] bg-white p-2 rounded-xl border border-[#E4DFD4]">
                          <div>
                            <span className="text-gray-400 block">মোট দাতা</span>
                            <span className="font-bold text-gray-800">{toBanglaNum(house.count)} জন</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block">গড় দান</span>
                            <span className="font-bold text-gray-800">৳{toBanglaNum(avgDonation.toLocaleString('bn-BD'))}</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block">সর্বোচ্চ দান</span>
                            <span className="font-bold text-[#17223B]">৳{toBanglaNum(house.maxDonation.toLocaleString('bn-BD'))}</span>
                          </div>
                        </div>

                        {/* Expand / Collapse Button */}
                        <button
                          type="button"
                          onClick={() => setExpandedHouse(isExpanded ? null : house.houseName)}
                          className="w-full py-1.5 px-3 bg-[#EDF1F8] hover:bg-[#E6ECF6] text-[#17223B] rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <span>{isExpanded ? 'তালিকা লুকান' : 'বিস্তারিত দাতা তালিকা দেখুন'}</span>
                          {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      {/* Expandable Donor List Table */}
                      {isExpanded && (
                        <div className="border-t border-[#E4DFD4] bg-white p-3 space-y-2 max-h-60 overflow-y-auto">
                          <table className="min-w-full divide-y divide-slate-100 text-xs">
                            <thead>
                              <tr className="text-gray-500 text-[10px]">
                                <th className="text-left py-1 font-semibold">ক্রমিক</th>
                                <th className="text-left py-1 font-semibold">দাতার নাম</th>
                                <th className="text-center py-1 font-semibold">রশিদ নং</th>
                                <th className="text-right py-1 font-semibold">টাকা</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {house.donors.map((d, dIdx) => (
                                <tr key={d.id} className="hover:bg-[#F6F4EF]">
                                  <td className="py-1 text-gray-400 font-mono">{toBanglaNum(dIdx + 1)}</td>
                                  <td className="py-1 font-medium text-gray-800">{d.donorName || 'নাম প্রকাশে অনিচ্ছুক'}</td>
                                  <td className="py-1 text-center font-mono text-gray-500">
                                    {d.receiptNo ? toBanglaNum(d.receiptNo) : '-'}
                                  </td>
                                  <td className="py-1 text-right font-black font-mono text-[#243B6B]">
                                    ৳ {toBanglaNum(d.amount.toLocaleString('bn-BD'))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-gray-400 text-center py-8">
                {houseSearchQuery ? 'অনুসন্ধান অনুযায়ী কোনো বাড়ির হিসাব পাওয়া যায়নি।' : 'কোনো বাড়ি ভিত্তিক চাঁদা পাওয়া যায়নি।'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RENDER DIVISION 3: COMPARATIVE & AUDIT OVERVIEW                           */}
      {/* ========================================================================= */}
      {activeDivision === 'audit-comparison' && (
        <div className="space-y-6 animate-fade-in">
          {/* Audit Declaration Banner */}
          <div className="bg-gradient-to-r from-[#A97D32]/10 via-[#335494]/10 to-[#243B6B]/10 border border-[#D8BE84] rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
            <div className="flex items-center space-x-3">
              <span className="p-2 bg-amber-500 text-white rounded-2xl shadow-xs">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-base sm:text-lg font-black text-[#17223B]">
                  হিসাবের স্বচ্ছতা ও সঠিকতার প্রাতিষ্ঠানিক নিরীক্ষা নীতি
                </h3>
                <span className="text-xs font-bold text-[#825D1D]">
                  সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-light bg-white p-4 rounded-2xl border border-[#E6D5B0]">
              <b>কেন দুইটা হিসাব পদ্ধতি আলাদা বিভাগে রাখা হয়েছে?</b>
              <br />
              ১. <b>ম্যানুয়াল আয়-ব্যয় পোস্টিং (বিভাগ ১):</b> মাহফিলের কেন্দ্রীয় তহবিল ও সার্বিক খরচাদি—যেমন তাবাররুক, সাউন্ড সিস্টেম, স্টেজ ডেকোরেশন, মেহমান ও বক্তা হাদিয়া এবং কেন্দ্রীয় সাধারণ অনুদানের খতিয়ান।
              <br />
              ২. <b>বাড়ি ভিত্তিক হিসাব (বিভাগ ২):</b> পাড়ার প্রতিটি পরিবার ও বাড়ির সদস্যদের ব্যক্তিগত চাঁদার সুনির্দিষ্ট তালিকা।
              <br />
              ৩. <b>হিসাবের বিশুদ্ধতা:</b> এই দুইটি ক্ষেত্রকে একসাথে মিশ্রিত করলে কেন্দ্রীয় ভাউচার খরচের সাথে ব্যক্তিকেন্দ্রিক পাড়া চাঁদা মিলে হিসেবে বিভ্রান্তি তৈরি হয়। তাই উভয় হিসাবকে আলাদা বিভাগে সংরক্ষণ করা হয়েছে যাতে আয়-ব্যয়ের হিসাবের শতভাগ নির্ভুলতা বজায় থাকে।
            </p>
          </div>

          {/* Side-by-Side Comparison Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Column 1: Manual Central Ledger Summary */}
            <div className="bg-white border-2 border-[#243B6B]/30 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-3">
                <div className="flex items-center space-x-2">
                  <span className="p-2 bg-[#E6ECF6] text-[#243B6B] rounded-xl">
                    <FileSpreadsheet className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-sm font-black text-[#17223B]">কেন্দ্রীয় ম্যানুয়াল আয়-ব্যয় লেজার</h4>
                    <span className="text-[11px] text-gray-500">বিভাগ ১ এর নির্যাস</span>
                  </div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 bg-[#E6ECF6] text-[#10192B] rounded-full font-mono">
                  {toBanglaNum(selectedYear === 'all' ? 'সব বছর' : `${selectedYear} খ্রি.`)}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4]">
                  <span className="text-gray-600">বিগত বছরের প্রারম্ভিক উদ্বৃত্ত:</span>
                  <span className="font-mono font-bold text-gray-800">৳ {toBanglaNum(manualOpeningBalance.toLocaleString('bn-BD'))}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4] text-[#243B6B]">
                  <span className="font-semibold">কেন্দ্রীয় মোট আয় (প্রাপ্তি):</span>
                  <span className="font-mono font-black">+ ৳ {toBanglaNum(manualTotalIncome.toLocaleString('bn-BD'))}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4] text-red-600">
                  <span className="font-semibold">কেন্দ্রীয় মোট ব্যয় (খরচ):</span>
                  <span className="font-mono font-black">- ৳ {toBanglaNum(manualTotalExpense.toLocaleString('bn-BD'))}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4] text-gray-700">
                  <span>চলতি বছরের নিট স্থিতি:</span>
                  <span className={`font-mono font-bold ${manualNetBalance >= 0 ? 'text-[#243B6B]' : 'text-red-600'}`}>
                    {manualNetBalance >= 0 ? '+' : '-'} ৳ {toBanglaNum(Math.abs(manualNetBalance).toLocaleString('bn-BD'))}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-black text-[#17223B] bg-[#EDF1F8] p-2.5 rounded-xl border border-[#C9D4E8]">
                  <span>সমাপনী হাতে নগদ (তহবিল):</span>
                  <span className="font-mono text-[#243B6B]">৳ {toBanglaNum(manualEndingBalance.toLocaleString('bn-BD'))}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveDivision('manual-ledger')}
                className="w-full py-2 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 cursor-pointer"
              >
                <span>ম্যানুয়াল লেজারের বিস্তারিত দেখুন</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Column 2: House Collections Summary */}
            <div className="bg-white border-2 border-[#A97D32]/30 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-3">
                <div className="flex items-center space-x-2">
                  <span className="p-2 bg-amber-100 text-[#704D0D] rounded-xl">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-sm font-black text-amber-950">পাড়া ও বাড়ি ভিত্তিক চাঁদা আদায়</h4>
                    <span className="text-[11px] text-gray-500">বিভাগ ২ এর নির্যাস</span>
                  </div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 bg-amber-100 text-[#593C08] rounded-full font-mono">
                  {toBanglaNum(selectedYear === 'all' ? 'সব বছর' : `${selectedYear} খ্রি.`)}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4]">
                  <span className="text-gray-600">মোট সক্রিয় বাড়ির সংখ্যা:</span>
                  <span className="font-mono font-bold text-gray-800">{toBanglaNum(activeHousesCount)} টি বাড়ি</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4]">
                  <span className="text-gray-600">মোট চাঁতাদাতার সংখ্যা:</span>
                  <span className="font-mono font-bold text-gray-800">{toBanglaNum(totalHouseDonorsCount)} জন দাতা</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4]">
                  <span className="text-gray-600">শীর্ষ সংগ্রহকারী বাড়ি:</span>
                  <span className="font-bold text-[#17223B]">{topHouse ? topHouse.houseName : '—'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#E4DFD4]">
                  <span className="text-gray-600">শীর্ষ বাড়ির আদায়:</span>
                  <span className="font-mono font-bold text-[#704D0D]">
                    ৳ {toBanglaNum((topHouse?.total || 0).toLocaleString('bn-BD'))}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-black text-[#17223B] bg-[#FAF6EC] p-2.5 rounded-xl border border-[#E6D5B0]">
                  <span>সর্বমোট বাড়ি চাঁদা আদায়:</span>
                  <span className="font-mono text-[#704D0D]">৳ {toBanglaNum(houseTotalIncome.toLocaleString('bn-BD'))}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveDivision('house-accounting')}
                className="w-full py-2 bg-[#17223B] hover:bg-[#243B6B] text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 cursor-pointer"
              >
                <span>বাড়ি ভিত্তিক বিস্তারিত দেখুন</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SHARED MODALS                                                             */}
      {/* ========================================================================= */}

      {/* MODAL 1: Upgraded Donation Receipt Modal */}
      <DonationReceiptModal
        isOpen={showDonationReceiptModal}
        onClose={() => {
          setShowDonationReceiptModal(false);
          setReceiptModalData(null);
        }}
        initialData={receiptModalData}
        existingTransactions={transactions}
      />

      {/* MODAL 2: Full Summary Print Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm">
          <div className="relative bg-[#F6F4EF] border-2 border-[#243B6B] rounded-3xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl animate-scale-in max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 mb-3 border-b border-[#CFC9BC] print:hidden">
              <div className="flex items-center space-x-2">
                <span className="p-1.5 bg-[#243B6B]/10 text-[#243B6B] rounded-lg">
                  <BookOpen className="h-5 w-5" />
                </span>
                <span className="font-bold text-[#17223B] text-base">বার্ষিক আয়-ব্যয় বিবরণী রিপোর্ট</span>
              </div>
              <button
                id="close-report-modal"
                onClick={() => setShowReportModal(false)}
                className="p-1.5 rounded-full bg-[#EDE9E0] hover:bg-[#E4DFD4] text-[#243B6B] hover:text-[#17223B] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <AnnualLedgerReport
              transactions={transactions}
              onClose={() => setShowReportModal(false)}
              defaultYear={reportModalYear}
              isAdminLoggedIn={isAdminLoggedIn}
              isFinancePublic={isFinancePublic}
              onToggleFinancePublic={onToggleFinancePublic}
            />
          </div>
        </div>
      )}

      {/* MODAL 3: Manual Financial Posting Modal */}
      {showManualPostingModal && onAddTransaction && (
        <ManualFinancialPostingModal
          isOpen={showManualPostingModal}
          onClose={() => setShowManualPostingModal(false)}
          onAddTransaction={onAddTransaction}
          onBatchAddTransactions={onBatchAddTransactions}
          onDeleteTransaction={onDeleteTransaction}
          initialYear={selectedYear !== 'all' ? selectedYear : '2026'}
          transactions={transactions}
          isAdminLoggedIn={isAdminLoggedIn}
          setIsAdminLoggedIn={setIsAdminLoggedIn}
        />
      )}

      {/* MODAL 4: Global Edit Transaction Modal */}
      {showEditModal && editingTransaction && onUpdateTransaction && (
        <EditTransactionModal
          transaction={editingTransaction}
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setEditingTransaction(null);
          }}
          onSave={async (updated) => {
            await onUpdateTransaction(updated);
            setShowEditModal(false);
            setEditingTransaction(null);
          }}
          onDelete={
            onDeleteTransaction
              ? async (id) => {
                  await onDeleteTransaction(id);
                  setShowEditModal(false);
                  setEditingTransaction(null);
                }
              : undefined
          }
        />
      )}

      {/* MODAL 5: Admin Password Verification for Report Download */}
      {showAdminAuthModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="relative bg-white border border-[#CFC9BC] rounded-2xl max-w-md w-full p-6 shadow-2xl animate-scale-in space-y-4">
            <div className="flex justify-between items-start">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-[#FAF6EC] text-[#825D1D] rounded-xl border border-[#E6D5B0]/60 shadow-xs">
                  <Lock className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#17223B]">অ্যাডমিন পাসওয়ার্ড আবশ্যক</h3>
                  <p className="text-xs text-gray-500 font-medium">রিপোর্ট ডাউনলোড বা দেখতে অ্যাডমিন অনুমোদন প্রয়োজন</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAdminAuthModal(false);
                  setPendingAuthAction(null);
                  setAdminAuthError('');
                }}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-[#2F343D]/80 leading-relaxed bg-[#F6F4EF] p-3 rounded-xl border border-[#E4DFD4]">
              নিরাপত্তা স্বার্থে পূর্ণাঙ্গ বার্ষিক আয়-ব্যয় রিপোর্ট, হিসাব খতিয়ান শিট ও এক্সপোর্ট ফাইল ডাউনলোডের জন্য নির্ধারিত অ্যাডমিন পাসওয়ার্ড প্রদান করুন।
            </p>

            <form onSubmit={handleAdminAuthSubmit} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#17223B] mb-1.5 flex items-center justify-between">
                  <span>অ্যাডমিন পাসওয়ার্ড</span>
                  <KeyRound className="h-3.5 w-3.5 text-[#243B6B]" />
                </label>
                <input
                  type="password"
                  autoFocus
                  placeholder="পাসওয়ার্ড লিখুন..."
                  value={adminPasswordInput}
                  onChange={(e) => {
                    setAdminPasswordInput(e.target.value);
                    if (adminAuthError) setAdminAuthError('');
                  }}
                  className="w-full bg-[#F6F4EF] border border-[#CFC9BC] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-[#243B6B] focus:outline-none placeholder:text-gray-400"
                />
                {adminAuthError && (
                  <p className="text-xs text-red-600 font-bold mt-1.5 flex items-center space-x-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{adminAuthError}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminAuthModal(false);
                    setPendingAuthAction(null);
                    setAdminAuthError('');
                  }}
                  className="flex-1 py-2.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-3 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>যাচাই ও ডাউনলোড</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
