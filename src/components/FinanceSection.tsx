import React from 'react';
import { Transaction } from '../types';
import {
  Search,
  Download,
  PlusCircle,
  Pencil,
  Trash2,
  X
} from 'lucide-react';
import EditTransactionModal from './EditTransactionModal';
import ManualFinancialPostingModal from './ManualFinancialPostingModal';
import {
  isHouseCollection,
  getTransactionYear,
  sortTransactionsFIFO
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

const toBanglaNum = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null || num === '') return '';
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (digit) => banglaDigits[parseInt(digit, 10)]);
};

const formatDateShort = (dateStr?: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${toBanglaNum(parts[2])}/${toBanglaNum(parts[1])}/${toBanglaNum(parts[0])}`;
};

export default function FinanceSection({
  transactions = [],
  isAdminLoggedIn = false,
  setIsAdminLoggedIn,
  onAddTransaction,
  onBatchAddTransactions,
  onUpdateTransaction,
  onDeleteTransaction
}: FinanceSectionProps) {
  const [selectedYear, setSelectedYear] = React.useState<string>('2026');
  const [activeSubTab, setActiveSubTab] = React.useState<'ledger' | 'categories'>('ledger');
  const [filterType, setFilterType] = React.useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  const [showManualPostingModal, setShowManualPostingModal] = React.useState<boolean>(false);
  const [editingTransaction, setEditingTransaction] = React.useState<Transaction | null>(null);
  const [showEditModal, setShowEditModal] = React.useState<boolean>(false);

  const allManualTransactions = React.useMemo(
    () => transactions.filter((t) => !isHouseCollection(t)),
    [transactions]
  );

  const yearOptions = React.useMemo(() => {
    const yearsSet = new Set<number>([2026, 2025, 2024, 2023]);
    allManualTransactions.forEach((t) => yearsSet.add(getTransactionYear(t)));
    return Array.from(yearsSet).sort((a, b) => b - a).map((y) => y.toString());
  }, [allManualTransactions]);

  const yearTransactions = React.useMemo(() => {
    return allManualTransactions.filter((t) => {
      if (selectedYear === 'all') return true;
      return getTransactionYear(t).toString() === selectedYear;
    });
  }, [allManualTransactions, selectedYear]);

  const totalIncome = React.useMemo(
    () => yearTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [yearTransactions]
  );

  const totalExpense = React.useMemo(
    () => yearTransactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [yearTransactions]
  );

  const netBalance = totalIncome - totalExpense;

  const { openingBalance, closingBalance } = React.useMemo(() => {
    if (selectedYear === 'all') {
      return { openingBalance: 0, closingBalance: netBalance };
    }
    const targetY = parseInt(selectedYear, 10);
    let opening = 0;
    allManualTransactions.forEach((t) => {
      const y = getTransactionYear(t);
      if (y < targetY && y >= 2023) {
        opening += t.type === 'income' ? t.amount : -t.amount;
      }
    });
    return { openingBalance: opening, closingBalance: opening + netBalance };
  }, [allManualTransactions, selectedYear, netBalance]);

  const filteredTransactions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = yearTransactions.filter((t) => {
      if (filterType === 'income' && t.type !== 'income') return false;
      if (filterType === 'expense' && t.type !== 'expense') return false;
      if (!q) return true;
      return (
        (t.category || '').toLowerCase().includes(q) ||
        (t.donorName || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.receiptNo || '').toLowerCase().includes(q)
      );
    });
    return sortTransactionsFIFO(list);
  }, [yearTransactions, filterType, searchQuery]);

  const incomeCategories = React.useMemo(() => {
    const map: Record<string, number> = {};
    yearTransactions
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        const cat = t.category || 'সাধারণ আয়';
        map[cat] = (map[cat] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [yearTransactions]);

  const expenseCategories = React.useMemo(() => {
    const map: Record<string, number> = {};
    yearTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        const cat = t.category || 'সাধারণ ব্যয়';
        map[cat] = (map[cat] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [yearTransactions]);

  const exportToCSV = () => {
    const headers = ['তারিখ,ধরন,খাত,বিবরণ/দাতা,রশিদ নং,টাকা\n'];
    const rows = filteredTransactions.map((t) => {
      const typeLabel = t.type === 'income' ? 'আয়' : 'ব্যয়';
      const details = t.type === 'income' ? t.donorName || '' : t.description || '';
      return `"${t.date}","${typeLabel}","${t.category}","${details.replace(/"/g, '""')}","${t.receiptNo || ''}",${t.amount}\n`;
    });
    const blob = new Blob(['\uFEFF' + headers.concat(rows).join('')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Ay_Bay_${selectedYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div id="finance-section" className="space-y-4 sm:space-y-5 animate-fade-in text-[#2F343D] max-w-4xl mx-auto">
      {/* Compact Header */}
      <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#17223B]">আয়-ব্যয় হিসাব</h1>
          <p className="text-[11px] sm:text-xs text-[#646873] mt-0.5">
            {selectedYear === 'all' ? 'সর্বকালীন' : `${toBanglaNum(selectedYear)} সাল`} · কেন্দ্রীয় তহবিল খতিয়ান
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAdminLoggedIn && (
            <button
              type="button"
              onClick={() => setShowManualPostingModal(true)}
              className="h-9 px-3 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5 text-[#E2C27D]" />
              <span>নতুন এন্ট্রি</span>
            </button>
          )}
          <button
            type="button"
            onClick={exportToCSV}
            className="h-9 px-3 bg-white hover:bg-[#EDE9E0] text-[#17223B] border border-[#CFC9BC] rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#243B6B]" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Year Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {yearOptions.map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => setSelectedYear(yr)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition shrink-0 ${
              selectedYear === yr
                ? 'bg-[#243B6B] text-white shadow-xs'
                : 'bg-[#FDFCFA] text-[#2F343D] border border-[#E4DFD4] hover:bg-[#EDE9E0]'
            }`}
          >
            {toBanglaNum(yr)} সাল
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSelectedYear('all')}
          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition shrink-0 ${
            selectedYear === 'all'
              ? 'bg-[#243B6B] text-white shadow-xs'
              : 'bg-[#FDFCFA] text-[#2F343D] border border-[#E4DFD4] hover:bg-[#EDE9E0]'
          }`}
        >
          সব সাল
        </button>
      </div>

      {/* 3 Compact Summary Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="bg-[#FDFCFA] border border-[#C9D4E8] rounded-2xl p-3 text-center">
          <div className="text-[10px] sm:text-xs font-semibold text-[#243B6B]">মোট আয়</div>
          <div className="text-sm sm:text-xl font-extrabold text-[#17223B] mt-1 tabular-nums">
            ৳{toBanglaNum(totalIncome.toLocaleString('en-US'))}
          </div>
        </div>

        <div className="bg-[#FDFCFA] border border-[#FECACA] rounded-2xl p-3 text-center">
          <div className="text-[10px] sm:text-xs font-semibold text-[#9B2C2C]">মোট ব্যয়</div>
          <div className="text-sm sm:text-xl font-extrabold text-[#9B2C2C] mt-1 tabular-nums">
            ৳{toBanglaNum(totalExpense.toLocaleString('en-US'))}
          </div>
        </div>

        <div className="bg-[#17223B] text-white border border-[#A97D32]/50 rounded-2xl p-3 text-center">
          <div className="text-[10px] sm:text-xs font-semibold text-[#E2C27D]">হাতে নগদ</div>
          <div className="text-sm sm:text-xl font-extrabold mt-1 tabular-nums">
            ৳{toBanglaNum(closingBalance.toLocaleString('en-US'))}
          </div>
          {selectedYear !== 'all' && (
            <div className="text-[9px] text-[#F6F4EF]/75 tabular-nums truncate">
              আগের: ৳{toBanglaNum(openingBalance.toLocaleString('en-US'))}
            </div>
          )}
        </div>
      </div>

      {/* Sub-view Switch: Ledger vs Category Summary */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#EDE9E0] p-1 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveSubTab('ledger')}
          className={`min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer ${
            activeSubTab === 'ledger' ? 'bg-[#243B6B] text-white shadow-xs' : 'text-[#2F343D]'
          }`}
        >
          লেনদেন তালিকা
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('categories')}
          className={`min-h-[40px] rounded-lg text-xs font-extrabold transition cursor-pointer ${
            activeSubTab === 'categories' ? 'bg-[#243B6B] text-white shadow-xs' : 'text-[#2F343D]'
          }`}
        >
          খাতওয়ারি হিসাব
        </button>
      </div>

      {activeSubTab === 'ledger' ? (
        <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl overflow-hidden shadow-xs">
          {/* Search & Type Filter */}
          <div className="p-3 bg-[#F6F4EF] border-b border-[#E4DFD4] flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#646873] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="খাত বা বিবরণ খুঁজুন..."
                className="w-full h-10 pl-9 pr-8 bg-white border border-[#CFC9BC] rounded-xl text-xs focus:outline-none focus:border-[#243B6B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#646873] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1 bg-[#EDE9E0] p-1 rounded-xl shrink-0">
              {(['all', 'income', 'expense'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    filterType === t ? 'bg-[#243B6B] text-white' : 'text-[#2F343D]'
                  }`}
                >
                  {t === 'all' ? 'সকল' : t === 'income' ? 'আয়' : 'ব্যয়'}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Card List (No horizontal overflow) */}
          <div className="md:hidden divide-y divide-[#E4DFD4]">
            {filteredTransactions.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#646873]">কোনো লেনদেন পাওয়া যায়নি।</p>
            ) : (
              filteredTransactions.map((t, idx) => (
                <div key={t.id} className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#17223B] break-words">
                      {toBanglaNum(idx + 1)}. {t.category}
                    </div>
                    <div className="text-[11px] text-[#646873] mt-0.5 break-words">
                      {formatDateShort(t.date)}
                      {t.donorName || t.description ? ` · ${t.donorName || t.description}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-xs font-extrabold tabular-nums whitespace-nowrap ${
                        t.type === 'income' ? 'text-[#243B6B]' : 'text-[#9B2C2C]'
                      }`}
                    >
                      {t.type === 'income' ? '+' : '-'}৳{toBanglaNum(t.amount.toLocaleString('en-US'))}
                    </span>
                    {isAdminLoggedIn && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTransaction(t);
                            setShowEditModal(true);
                          }}
                          className="p-1.5 text-[#825D1D] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {onDeleteTransaction && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('এই লেনদেনটি মুছে ফেলতে চান?')) {
                                onDeleteTransaction(t.id);
                              }
                            }}
                            className="p-1.5 text-[#9B2C2C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Clean Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#EDE9E0] border-b border-[#CFC9BC] text-[#17223B] font-bold">
                <tr>
                  <th className="py-2.5 px-3 text-center w-12">ক্রম</th>
                  <th className="py-2.5 px-3 text-left">তারিখ</th>
                  <th className="py-2.5 px-3 text-left">খাত</th>
                  <th className="py-2.5 px-3 text-left">বিবরণ / দাতা</th>
                  <th className="py-2.5 px-3 text-right">পরিমাণ</th>
                  {isAdminLoggedIn && <th className="py-2.5 px-3 text-center">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD4]">
                {filteredTransactions.map((t, idx) => (
                  <tr key={t.id} className="hover:bg-[#F6F4EF]">
                    <td className="py-2.5 px-3 text-center tabular-nums text-[#646873]">{toBanglaNum(idx + 1)}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{formatDateShort(t.date)}</td>
                    <td className="py-2.5 px-3 font-bold text-[#17223B]">{t.category}</td>
                    <td className="py-2.5 px-3 text-[#2F343D]">{t.donorName || t.description || '—'}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-extrabold tabular-nums whitespace-nowrap ${
                        t.type === 'income' ? 'text-[#243B6B]' : 'text-[#9B2C2C]'
                      }`}
                    >
                      {t.type === 'income' ? '+' : '-'} ৳ {toBanglaNum(t.amount.toLocaleString('en-US'))}
                    </td>
                    {isAdminLoggedIn && (
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTransaction(t);
                              setShowEditModal(true);
                            }}
                            className="p-1 text-[#825D1D] hover:bg-[#EDE9E0] rounded cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {onDeleteTransaction && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('এই লেনদেনটি মুছে ফেলতে চান?')) {
                                  onDeleteTransaction(t.id);
                                }
                              }}
                              className="p-1 text-[#9B2C2C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl overflow-hidden">
            <div className="bg-[#EDF1F8] px-3.5 py-2.5 border-b border-[#C9D4E8] flex justify-between text-xs font-extrabold text-[#17223B]">
              <span>আয়ের খাতসমূহ</span>
              <span className="tabular-nums">৳ {toBanglaNum(totalIncome.toLocaleString('en-US'))}</span>
            </div>
            <div className="divide-y divide-[#E4DFD4]">
              {incomeCategories.length === 0 ? (
                <p className="p-4 text-xs text-[#646873] text-center">তথ্য নেই</p>
              ) : (
                incomeCategories.map((c) => (
                  <div key={c.category} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#2F343D]">{c.category}</span>
                    <span className="font-extrabold text-[#243B6B] tabular-nums shrink-0">
                      ৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl overflow-hidden">
            <div className="bg-[#FEF2F2] px-3.5 py-2.5 border-b border-[#FECACA] flex justify-between text-xs font-extrabold text-[#9B2C2C]">
              <span>ব্যয়ের খাতসমূহ</span>
              <span className="tabular-nums">৳ {toBanglaNum(totalExpense.toLocaleString('en-US'))}</span>
            </div>
            <div className="divide-y divide-[#E4DFD4]">
              {expenseCategories.length === 0 ? (
                <p className="p-4 text-xs text-[#646873] text-center">তথ্য নেই</p>
              ) : (
                expenseCategories.map((c) => (
                  <div key={c.category} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#2F343D]">{c.category}</span>
                    <span className="font-extrabold text-[#9B2C2C] tabular-nums shrink-0">
                      ৳ {toBanglaNum(c.amount.toLocaleString('en-US'))}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Posting Modal */}
      {showManualPostingModal && onAddTransaction && (
        <ManualFinancialPostingModal
          isOpen={showManualPostingModal}
          onClose={() => setShowManualPostingModal(false)}
          transactions={transactions}
          onAddTransaction={onAddTransaction}
          onBatchAddTransactions={onBatchAddTransactions}
          initialYear={selectedYear === 'all' ? '2026' : selectedYear}
          isAdminLoggedIn={isAdminLoggedIn}
          setIsAdminLoggedIn={setIsAdminLoggedIn}
        />
      )}

      {/* Edit Modal */}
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
        />
      )}
    </div>
  );
}
