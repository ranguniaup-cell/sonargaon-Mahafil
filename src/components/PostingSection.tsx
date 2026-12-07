import React from 'react';
import { Transaction } from '../types';
import {
  Send,
  Plus,
  Trash2,
  Lock,
  KeyRound,
  Search,
  CheckCircle2,
  X
} from 'lucide-react';
import { cleanNumericInput, toEnglishDigits } from '../lib/numberUtils';
import {
  getTransactionYear,
  GENERAL_EXPENSE_CATEGORIES
} from '../lib/transactionUtils';

const toBanglaNum = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null || num === '') return '';
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (d) => banglaDigits[parseInt(d, 10)]);
};

const formatDateShort = (dateStr?: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${toBanglaNum(parts[2])}/${toBanglaNum(parts[1])}/${toBanglaNum(parts[0])}`;
};

export interface PostingSectionProps {
  transactions: Transaction[];
  onAddTransaction: (newT: Omit<Transaction, 'id'>) => Promise<void> | void;
  onDeleteTransaction?: (id: string) => Promise<void> | void;
  onUpdateTransaction?: (updatedT: Transaction) => Promise<void> | void;
  isAdminLoggedIn?: boolean;
  setIsAdminLoggedIn?: (val: boolean) => void;
  activeHouses?: string[];
  onAddHouse?: (houseName: string) => Promise<void> | void;
  onNavigate?: (tab: string) => void;
  initialYear?: string;
}

const DEFAULT_HOUSES = [
  'বৈদ্য বাড়ী',
  'সওদাগর বাড়ী',
  'চৌধুরী বাড়ী',
  'মিয়াজী বাড়ী',
  'শিকদার বাড়ী',
  'তালুকদার বাড়ী',
  'হাজী বাড়ী',
  'মুন্সী বাড়ী',
  'মাওলানা বাড়ী',
  'ডাক্তার বাড়ী',
  'খান বাড়ী',
  'মোল্লা বাড়ী',
  'মাস্টার বাড়ী',
  'দরবেশ বাড়ী'
];

export default function PostingSection({
  transactions = [],
  onAddTransaction,
  onDeleteTransaction,
  isAdminLoggedIn = false,
  setIsAdminLoggedIn,
  activeHouses = DEFAULT_HOUSES,
  onAddHouse,
  initialYear = '2026'
}: PostingSectionProps) {
  const [type, setType] = React.useState<'income' | 'expense'>('income');
  const [selectedYear, setSelectedYear] = React.useState<string>(initialYear || '2026');
  const [date, setDate] = React.useState<string>(() => new Date().toISOString().split('T')[0]);
  const [selectedHouse, setSelectedHouse] = React.useState<string>('');
  const [donorName, setDonorName] = React.useState<string>('');
  const [amount, setAmount] = React.useState<string>('');
  const [expenseCategory, setExpenseCategory] = React.useState<string>(GENERAL_EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = React.useState<string>('');

  // New House Inline Creation
  const [showNewHouseInput, setShowNewHouseInput] = React.useState<boolean>(false);
  const [newHouseInput, setNewHouseInput] = React.useState<string>('');
  const [localAddedHouses, setLocalAddedHouses] = React.useState<string[]>([]);

  // Feedback & Auth Modal
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [successMsg, setSuccessMsg] = React.useState<string>('');
  const [errorMsg, setErrorMsg] = React.useState<string>('');
  const [showPasswordModal, setShowPasswordModal] = React.useState<boolean>(false);
  const [passwordInput, setPasswordInput] = React.useState<string>('');
  const [passwordError, setPasswordError] = React.useState<string>('');

  // Recent list filter
  const [searchTerm, setSearchTerm] = React.useState<string>('');

  const allHouses = React.useMemo(() => {
    const base = activeHouses && activeHouses.length > 0 ? activeHouses : DEFAULT_HOUSES;
    const combined = [...base];
    localAddedHouses.forEach((h) => {
      if (!combined.includes(h)) combined.push(h);
    });
    return combined;
  }, [activeHouses, localAddedHouses]);

  const currentYearNum = parseInt(selectedYear, 10) || 2026;

  // Keep date's year synchronized when user picks another year
  React.useEffect(() => {
    if (!date) return;
    const parts = date.split('-');
    if (parts.length === 3 && parts[0] !== selectedYear) {
      setDate(`${selectedYear}-${parts[1]}-${parts[2]}`);
    }
  }, [selectedYear, date]);

  const yearTransactions = React.useMemo(() => {
    return transactions
      .filter((t) => getTransactionYear(t) === currentYearNum)
      .sort((a, b) => {
        const timeA = typeof a.createdAt === 'number' ? a.createdAt : 0;
        const timeB = typeof b.createdAt === 'number' ? b.createdAt : 0;
        if (timeA !== timeB) return timeB - timeA;
        return (b.date || '').localeCompare(a.date || '');
      });
  }, [transactions, currentYearNum]);

  const totalIncome = React.useMemo(
    () => yearTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [yearTransactions]
  );

  const totalExpense = React.useMemo(
    () => yearTransactions.filter((t) => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [yearTransactions]
  );

  const filteredPostings = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = q
      ? yearTransactions.filter(
          (t) =>
            (t.houseName || '').toLowerCase().includes(q) ||
            (t.donorName || '').toLowerCase().includes(q) ||
            (t.category || '').toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            t.amount.toString().includes(toEnglishDigits(q))
        )
      : yearTransactions;
    return list.slice(0, 25);
  }, [yearTransactions, searchTerm]);

  const handleAddNewHouse = async () => {
    const trimmed = newHouseInput.trim();
    if (!trimmed) return;
    if (!isAdminLoggedIn && sessionStorage.getItem('mahfil_admin_logged') !== 'true') {
      setShowPasswordModal(true);
      return;
    }
    if (!allHouses.includes(trimmed)) {
      setLocalAddedHouses((prev) => [...prev, trimmed]);
      if (onAddHouse) await onAddHouse(trimmed);
    }
    setSelectedHouse(trimmed);
    setNewHouseInput('');
    setShowNewHouseInput(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const authorized = isAdminLoggedIn || sessionStorage.getItem('mahfil_admin_logged') === 'true';
    if (!authorized) {
      setShowPasswordModal(true);
      return;
    }

    const parsedAmount = parseInt(toEnglishDigits(cleanNumericInput(amount)), 10);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    if (type === 'income' && !selectedHouse) {
      setErrorMsg('অনুগ্রহ করে বাড়ির নাম সিলেক্ট করুন।');
      return;
    }

    setIsSubmitting(true);
    try {
      const isHouse = type === 'income' && selectedHouse !== 'সাধারণ আয়';
      const newTransaction: Omit<Transaction, 'id'> = {
        date: date || `${selectedYear}-09-05`,
        type,
        category: type === 'income' ? (isHouse ? 'বাড়ি ভিত্তিক চাঁদা' : 'সাধারণ অনুদান ও কালেকশন') : expenseCategory,
        amount: parsedAmount,
        donorName: donorName.trim() || undefined,
        description: description.trim() || undefined,
        houseName: isHouse ? selectedHouse : undefined,
        recordedBy: 'অ্যাডমিন',
        year: currentYearNum,
        createdAt: Date.now()
      };

      await onAddTransaction(newTransaction);
      setSuccessMsg(`পোস্টিং সফল হয়েছে: ${isHouse ? selectedHouse : newTransaction.category} — ৳${toBanglaNum(parsedAmount.toLocaleString('en-US'))}`);
      setAmount('');
      setDonorName('');
      setDescription('');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error('Posting error:', err);
      setErrorMsg('পোস্টিং সংরক্ষণে সমস্যা হয়েছে।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === 'T@a546195') {
      sessionStorage.setItem('mahfil_admin_logged', 'true');
      if (setIsAdminLoggedIn) setIsAdminLoggedIn(true);
      setShowPasswordModal(false);
      setPasswordInput('');
      setPasswordError('');
    } else {
      setPasswordError('পাসওয়ার্ড সঠিক নয়।');
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdminLoggedIn && sessionStorage.getItem('mahfil_admin_logged') !== 'true') {
      setShowPasswordModal(true);
      return;
    }
    if (!window.confirm('এই পোস্টিংটি মুছে ফেলতে চান?')) return;
    if (onDeleteTransaction) await onDeleteTransaction(id);
  };

  return (
    <div id="posting-section" className="space-y-4 sm:space-y-5 animate-fade-in text-[#2F343D] max-w-2xl mx-auto">
      {/* Main Clean Posting Card */}
      <div className="bg-[#FDFCFA] border border-[#CFC9BC] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#17223B]">নতুন পোস্টিং</h1>
            <p className="text-[11px] sm:text-xs text-[#646873]">বাড়ির নাম ও টাকার পরিমাণ লিখে সহজে পোস্টিং দিন</p>
          </div>
          {!isAdminLoggedIn && (
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className="h-9 px-3 bg-[#EDE9E0] hover:bg-[#E4DFD4] text-[#17223B] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-[#825D1D]" />
              <span>লগইন</span>
            </button>
          )}
        </div>

        {/* Income vs Expense Switch */}
        <div className="grid grid-cols-2 gap-2 bg-[#EDE9E0] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setType('income')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              type === 'income' ? 'bg-[#243B6B] text-white shadow-xs' : 'text-[#2F343D]'
            }`}
          >
            আয় / বাড়ির চাঁদা
          </button>
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              type === 'expense' ? 'bg-[#9B2C2C] text-white shadow-xs' : 'text-[#2F343D]'
            }`}
          >
            ব্যয় (খরচ)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Year & Date */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#17223B] mb-1">সাল</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full h-11 px-3 bg-white border border-[#CFC9BC] rounded-xl text-xs sm:text-sm font-bold text-[#17223B] focus:outline-none focus:border-[#243B6B]"
              >
                <option value="2026">২০২৬ সাল</option>
                <option value="2025">২০২৫ সাল</option>
                <option value="2024">২০২৪ সাল</option>
                <option value="2023">২০২৩ সাল</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#17223B] mb-1">তারিখ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 bg-white border border-[#CFC9BC] rounded-xl text-xs sm:text-sm font-semibold text-[#17223B] focus:outline-none focus:border-[#243B6B]"
              />
            </div>
          </div>

          {/* House Selector (for Income) OR Category Selector (for Expense) */}
          {type === 'income' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold text-[#17223B]">বাড়ির নাম সিলেক্ট করুন *</label>
                <button
                  type="button"
                  onClick={() => setShowNewHouseInput(!showNewHouseInput)}
                  className="text-[11px] font-bold text-[#243B6B] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>নতুন বাড়ি যোগ</span>
                </button>
              </div>

              <select
                id="posting-house-select"
                value={selectedHouse}
                onChange={(e) => setSelectedHouse(e.target.value)}
                className="w-full h-12 px-3.5 bg-white border-2 border-[#CFC9BC] focus:border-[#243B6B] rounded-xl text-sm font-bold text-[#17223B] focus:outline-none cursor-pointer"
              >
                <option value="">-- বাড়ির নাম বাছাই করুন --</option>
                {allHouses.map((house) => (
                  <option key={house} value={house}>
                    {house}
                  </option>
                ))}
                <option value="সাধারণ আয়">সাধারণ আয় (বাড়ি ব্যতীত)</option>
              </select>

              {showNewHouseInput && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newHouseInput}
                    onChange={(e) => setNewHouseInput(e.target.value)}
                    placeholder="নতুন বাড়ির নাম লিখুন..."
                    className="flex-1 h-10 px-3 bg-white border border-[#243B6B] rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewHouse}
                    className="h-10 px-4 bg-[#243B6B] text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    যোগ
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-extrabold text-[#17223B] mb-1">ব্যয়ের খাত সিলেক্ট করুন *</label>
              <select
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                className="w-full h-12 px-3.5 bg-white border-2 border-[#CFC9BC] focus:border-[#9B2C2C] rounded-xl text-sm font-bold text-[#17223B] focus:outline-none cursor-pointer"
              >
                {GENERAL_EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Amount Input */}
          <div>
            <label className="block text-xs font-extrabold text-[#17223B] mb-1">টাকার পরিমাণ (৳) *</label>
            <input
              id="posting-amount-input"
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(cleanNumericInput(e.target.value))}
              placeholder="যেমন: ৫০০ বা ১০০০"
              className="w-full h-12 px-3.5 bg-white border-2 border-[#CFC9BC] focus:border-[#243B6B] rounded-xl text-lg font-extrabold text-[#17223B] tabular-nums focus:outline-none"
            />
          </div>

          {/* Optional Donor Name & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {type === 'income' && (
              <div>
                <label className="block text-[11px] font-bold text-[#646873] mb-1">দাতার নাম (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  placeholder="ব্যক্তির নাম লিখুন..."
                  className="w-full h-11 px-3 bg-white border border-[#CFC9BC] rounded-xl text-xs sm:text-sm text-[#17223B] focus:outline-none focus:border-[#243B6B]"
                />
              </div>
            )}

            <div className={type === 'expense' ? 'sm:col-span-2' : ''}>
              <label className="block text-[11px] font-bold text-[#646873] mb-1">বিবরণ (ঐচ্ছিক)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="সংক্ষিপ্ত মন্তব্য..."
                className="w-full h-11 px-3 bg-white border border-[#CFC9BC] rounded-xl text-xs sm:text-sm text-[#17223B] focus:outline-none focus:border-[#243B6B]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#9B2C2C] rounded-xl text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-[#EDF1F8] border border-[#C9D4E8] text-[#17223B] rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#243B6B] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            id="posting-submit-btn"
            type="submit"
            disabled={isSubmitting}
            className={`w-full min-h-[48px] rounded-xl text-sm font-extrabold text-white shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition disabled:opacity-60 ${
              type === 'income' ? 'bg-[#243B6B] hover:bg-[#1A2D54]' : 'bg-[#9B2C2C] hover:bg-[#7F1D1D]'
            }`}
          >
            <Send className="h-4 w-4 text-[#E2C27D]" />
            <span>{isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'পোস্টিং সেভ করুন'}</span>
          </button>
        </form>
      </div>

      {/* Compact Year Summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-xl p-2.5 text-center">
          <div className="text-[10px] text-[#646873] font-semibold">{toBanglaNum(selectedYear)} আয়</div>
          <div className="text-xs sm:text-sm font-extrabold text-[#243B6B] tabular-nums mt-0.5">
            ৳{toBanglaNum(totalIncome.toLocaleString('en-US'))}
          </div>
        </div>
        <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-xl p-2.5 text-center">
          <div className="text-[10px] text-[#646873] font-semibold">{toBanglaNum(selectedYear)} ব্যয়</div>
          <div className="text-xs sm:text-sm font-extrabold text-[#9B2C2C] tabular-nums mt-0.5">
            ৳{toBanglaNum(totalExpense.toLocaleString('en-US'))}
          </div>
        </div>
        <div className="bg-[#17223B] text-white rounded-xl p-2.5 text-center">
          <div className="text-[10px] text-[#E2C27D] font-semibold">উদ্বৃত্ত</div>
          <div className="text-xs sm:text-sm font-extrabold tabular-nums mt-0.5">
            ৳{toBanglaNum((totalIncome - totalExpense).toLocaleString('en-US'))}
          </div>
        </div>
      </div>

      {/* Recent Postings (Mobile Card List) */}
      <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl overflow-hidden shadow-xs">
        <div className="p-3 bg-[#EDE9E0]/60 border-b border-[#E4DFD4] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-extrabold text-[#17223B]">
            সাম্প্রতিক পোস্টিং ({toBanglaNum(selectedYear)} সাল)
          </h2>
          <div className="relative w-full sm:w-52">
            <Search className="h-3.5 w-3.5 text-[#646873] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="খুঁজুন..."
              className="w-full h-9 pl-8 pr-2.5 bg-white border border-[#CFC9BC] rounded-lg text-xs focus:outline-none focus:border-[#243B6B]"
            />
          </div>
        </div>

        <div className="divide-y divide-[#E4DFD4]">
          {filteredPostings.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#646873]">কোনো পোস্টিং পাওয়া যায়নি।</p>
          ) : (
            filteredPostings.map((t) => (
              <div key={t.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#17223B] truncate">
                    {t.houseName || t.category}
                    {t.donorName ? ` · ${t.donorName}` : ''}
                  </div>
                  <div className="text-[11px] text-[#646873] truncate">
                    {formatDateShort(t.date)}
                    {t.description ? ` · ${t.description}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                      t.type === 'income' ? 'text-[#243B6B]' : 'text-[#9B2C2C]'
                    }`}
                  >
                    {t.type === 'income' ? '+' : '-'}৳{toBanglaNum(t.amount.toLocaleString('en-US'))}
                  </span>
                  {isAdminLoggedIn && (
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      className="p-1.5 text-[#9B2C2C] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                      title="মুছুন"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Admin Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-[#10192B]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FDFCFA] border border-[#CFC9BC] rounded-2xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#17223B] font-extrabold text-sm">
                <KeyRound className="h-4 w-4 text-[#825D1D]" />
                <span>অ্যাডমিন অনুমোদন</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1 text-[#646873] hover:text-[#17223B] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdminAuth} className="space-y-3">
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError('');
                }}
                placeholder="পাসওয়ার্ড লিখুন..."
                className="w-full h-11 px-3 bg-white border border-[#CFC9BC] rounded-xl text-sm focus:outline-none focus:border-[#243B6B]"
                autoFocus
              />
              {passwordError && <p className="text-xs text-[#9B2C2C] font-bold">{passwordError}</p>}
              <button
                type="submit"
                className="w-full h-11 bg-[#243B6B] text-white rounded-xl text-xs font-extrabold cursor-pointer"
              >
                নিশ্চিত করুন
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
