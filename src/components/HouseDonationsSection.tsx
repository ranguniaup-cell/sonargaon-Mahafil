import React from 'react';
import { Transaction, MahfilDetails } from '../types';
import {
  Building2,
  Search,
  ChevronDown,
  ChevronUp,
  Users,
  Coins,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Printer,
  Download
} from 'lucide-react';
import { isHouseCollection, getTransactionYear, sortTransactionsFIFO } from '../lib/transactionUtils';
import { toEnglishDigits, cleanNumericInput } from '../lib/numberUtils';
import { exportElementToPdf } from '../utils/html2canvasSafe';
import logo from '../assets/images/logo.jpg';
import { handleLogoError } from '../lib/logoConstants';

interface HouseDonationsSectionProps {
  transactions: Transaction[];
  onAddTransaction: (newT: Omit<Transaction, 'id'>) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onUpdateTransaction?: (updatedT: Transaction) => Promise<void>;
  isAdminLoggedIn: boolean;
  setIsAdminLoggedIn?: (val: boolean) => void;
  mahfilDetails?: MahfilDetails;
  activeHouses?: string[];
  deletedHouses?: string[];
  donorOrders?: Record<string, string[]>;
  onUpdateDonorOrder?: (key: string, orderedIds: string[]) => Promise<void> | void;
  onUpdateHouses?: (active: string[], deleted: string[]) => Promise<void> | void;
  onNavigate?: (tab: string) => void;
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

export default function HouseDonationsSection({
  transactions = [],
  onDeleteTransaction,
  onUpdateTransaction,
  isAdminLoggedIn,
  activeHouses: activeHousesProp,
  deletedHouses: deletedHousesProp,
  donorOrders,
  onNavigate
}: HouseDonationsSectionProps) {
  const [selectedYear, setSelectedYear] = React.useState<string>('2026');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [expandedHouse, setExpandedHouse] = React.useState<string | null>(null);
  const [isDownloading, setIsDownloading] = React.useState<boolean>(false);

  // Admin inline edit state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editDonorName, setEditDonorName] = React.useState<string>('');
  const [editAmount, setEditAmount] = React.useState<string>('');
  const [editItemName, setEditItemName] = React.useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = React.useState<boolean>(false);

  const activeHouses = activeHousesProp && activeHousesProp.length > 0 ? activeHousesProp : DEFAULT_HOUSES;
  const deletedHouses = deletedHousesProp || [];

  // Available years dynamically merged with standard years
  const yearOptions = React.useMemo(() => {
    const yearsSet = new Set<number>([2026, 2025, 2024, 2023]);
    transactions.forEach((t) => {
      if (isHouseCollection(t)) {
        yearsSet.add(getTransactionYear(t));
      }
    });
    return Array.from(yearsSet).sort((a, b) => b - a).map((y) => y.toString());
  }, [transactions]);

  // Filter house collections for selected year
  const yearHouseTransactions = React.useMemo(() => {
    return transactions.filter((t) => {
      if (!isHouseCollection(t)) return false;
      if (t.houseName && deletedHouses.includes(t.houseName)) return false;
      if (selectedYear === 'all') return true;
      return getTransactionYear(t).toString() === selectedYear;
    });
  }, [transactions, selectedYear, deletedHouses]);

  // Ordered list of all known houses
  const allKnownHouses = React.useMemo(() => {
    const inDb = yearHouseTransactions.map((t) => t.houseName).filter(Boolean) as string[];
    return Array.from(new Set([...activeHouses, ...inDb])).filter((h) => !deletedHouses.includes(h));
  }, [activeHouses, yearHouseTransactions, deletedHouses]);

  // Build grouped house data with donor list & amounts
  const houseGroups = React.useMemo(() => {
    const map = new Map<string, Transaction[]>();
    allKnownHouses.forEach((h) => map.set(h, []));

    yearHouseTransactions.forEach((t) => {
      const hName = (t.houseName && t.houseName.trim()) || 'অন্যান্য';
      if (!map.has(hName)) map.set(hName, []);
      map.get(hName)!.push(t);
    });

    const groups = Array.from(map.entries()).map(([houseName, rawDonors]) => {
      const orderKey = `${selectedYear}_${houseName}`;
      const savedOrder = donorOrders?.[orderKey];
      let donors = sortTransactionsFIFO(rawDonors);

      if (savedOrder && savedOrder.length > 0) {
        donors = [...donors].sort((a, b) => {
          const idxA = savedOrder.indexOf(a.id);
          const idxB = savedOrder.indexOf(b.id);
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          if (idxA !== -1) return -1;
          if (idxB !== -1) return 1;
          return 0;
        });
      }

      const totalAmount = donors.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      return {
        houseName,
        donors,
        donorCount: donors.length,
        totalAmount
      };
    });

    // Show houses with donations first (preserving activeHouses order among active donors), then empty houses
    return groups.sort((a, b) => {
      if (a.donorCount > 0 && b.donorCount === 0) return -1;
      if (a.donorCount === 0 && b.donorCount > 0) return 1;
      const idxA = activeHouses.indexOf(a.houseName);
      const idxB = activeHouses.indexOf(b.houseName);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return b.totalAmount - a.totalAmount;
    });
  }, [allKnownHouses, yearHouseTransactions, selectedYear, donorOrders, activeHouses]);

  // Apply search filter (matches house name OR any donor name inside that house)
  const filteredGroups = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return houseGroups;
    return houseGroups
      .map((g) => {
        const houseMatches = g.houseName.toLowerCase().includes(q);
        if (houseMatches) return g;
        const matchingDonors = g.donors.filter(
          (d) =>
            (d.donorName || '').toLowerCase().includes(q) ||
            (d.itemName || '').toLowerCase().includes(q)
        );
        if (matchingDonors.length > 0) {
          return {
            ...g,
            donors: matchingDonors,
            donorCount: matchingDonors.length,
            totalAmount: matchingDonors.reduce((s, d) => s + (Number(d.amount) || 0), 0)
          };
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [houseGroups, searchQuery]);

  // Expand first matching house automatically when searching
  React.useEffect(() => {
    if (searchQuery.trim() && filteredGroups.length > 0) {
      setExpandedHouse(filteredGroups[0].houseName);
    }
  }, [searchQuery, filteredGroups]);

  // Overall year totals
  const summaryStats = React.useMemo(() => {
    const contributingHouses = houseGroups.filter((g) => g.donorCount > 0).length;
    const totalDonors = houseGroups.reduce((s, g) => s + g.donorCount, 0);
    const totalAmount = houseGroups.reduce((s, g) => s + g.totalAmount, 0);
    return { contributingHouses, totalDonors, totalAmount };
  }, [houseGroups]);

  const handleStartEdit = (d: Transaction) => {
    setEditingId(d.id);
    setEditDonorName(d.donorName || '');
    setEditAmount(d.amount ? d.amount.toString() : '');
    setEditItemName(d.itemName || '');
  };

  const handleSaveEdit = async (d: Transaction) => {
    if (!onUpdateTransaction) return;
    const parsedAmount = parseInt(toEnglishDigits(cleanNumericInput(editAmount)), 10) || 0;
    setIsSavingEdit(true);
    try {
      await onUpdateTransaction({
        ...d,
        donorName: editDonorName.trim() || d.donorName,
        amount: parsedAmount,
        itemName: d.donationType === 'item' ? editItemName.trim() : d.itemName,
        description: d.donationType === 'item' ? editItemName.trim() : d.description
      });
      setEditingId(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteDonor = async (d: Transaction) => {
    if (!window.confirm(`"${d.donorName || 'দাতা'}"-এর এন্ট্রিটি মুছে ফেলতে চান?`)) return;
    await onDeleteTransaction(d.id);
  };

  const handleDownloadPdf = async () => {
    const el = document.getElementById('house-list-pdf-export');
    if (!el) return;
    setIsDownloading(true);
    try {
      await exportElementToPdf(el, {
        fileName: `Barir_Talika_${selectedYear}.pdf`,
        format: 'a4',
        orientation: 'portrait',
        margin: 8,
        scale: 2.2
      });
    } catch (err) {
      console.error('House list PDF error:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div id="house-donations-section" className="space-y-4 sm:space-y-5 animate-fade-in text-[#2F343D] max-w-4xl mx-auto">
      {/* Compact Header + Download */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl p-3.5 sm:p-4 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#17223B] leading-tight">
            বাড়ির তালিকা ও চাঁদা দাতাবৃন্দ
          </h1>
          <p className="text-[11px] sm:text-xs text-[#646873] mt-0.5">
            {selectedYear === 'all' ? 'সর্বকালীন' : `${toBanglaNum(selectedYear)} সাল`} · বাড়িতে ট্যাপ করে দাতাদের তালিকা দেখুন
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloading}
            className="h-10 px-3 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5 text-[#E2C27D]" />
            <span>{isDownloading ? 'তৈরি হচ্ছে...' : 'PDF ডাউনলোড'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:flex h-10 px-3 bg-white hover:bg-[#EDE9E0] text-[#17223B] border border-[#CFC9BC] rounded-xl text-xs font-bold items-center gap-1.5 cursor-pointer transition"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Year Pills (সাল ভিত্তিক) & Search */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {yearOptions.map((yr) => {
            const active = selectedYear === yr;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  setSelectedYear(yr);
                  setExpandedHouse(null);
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition shrink-0 ${
                  active
                    ? 'bg-[#243B6B] text-white shadow-xs'
                    : 'bg-[#FDFCFA] text-[#2F343D] border border-[#E4DFD4] hover:bg-[#EDE9E0]'
                }`}
              >
                {toBanglaNum(yr)} সাল
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setSelectedYear('all');
              setExpandedHouse(null);
            }}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition shrink-0 ${
              selectedYear === 'all'
                ? 'bg-[#243B6B] text-white shadow-xs'
                : 'bg-[#FDFCFA] text-[#2F343D] border border-[#E4DFD4] hover:bg-[#EDE9E0]'
            }`}
          >
            সব সাল
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="h-4 w-4 text-[#646873] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="বাড়ির নাম বা দাতার নাম লিখুন..."
            className="w-full h-11 pl-10 pr-9 bg-[#FDFCFA] border border-[#CFC9BC] rounded-xl text-xs sm:text-sm text-[#17223B] placeholder:text-[#646873] focus:outline-none focus:border-[#243B6B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#646873] hover:text-[#17223B] cursor-pointer"
              aria-label="মুছুন"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3 Compact Summary Metrics */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-[#646873] font-semibold">
            <Building2 className="h-3.5 w-3.5 text-[#243B6B]" />
            <span>বাড়ি সংখ্যা</span>
          </div>
          <div className="text-base sm:text-xl font-extrabold text-[#17223B] mt-1 tabular-nums">
            {toBanglaNum(summaryStats.contributingHouses)} টি
          </div>
        </div>

        <div className="bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-[#646873] font-semibold">
            <Users className="h-3.5 w-3.5 text-[#825D1D]" />
            <span>মোট দাতা</span>
          </div>
          <div className="text-base sm:text-xl font-extrabold text-[#17223B] mt-1 tabular-nums">
            {toBanglaNum(summaryStats.totalDonors)} জন
          </div>
        </div>

        <div className="bg-[#17223B] text-[#F6F4EF] border border-[#A97D32]/50 rounded-2xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-[#E2C27D] font-semibold">
            <Coins className="h-3.5 w-3.5" />
            <span>মোট টাকা</span>
          </div>
          <div className="text-base sm:text-xl font-extrabold text-white mt-1 tabular-nums">
            ৳{toBanglaNum(summaryStats.totalAmount.toLocaleString('en-US'))}
          </div>
        </div>
      </div>

      {/* Houses Accordion List */}
      <div className="space-y-2.5">
        {filteredGroups.length === 0 ? (
          <div className="bg-[#FDFCFA] border border-dashed border-[#CFC9BC] rounded-2xl p-8 text-center text-xs sm:text-sm text-[#646873]">
            এই অনুসন্ধানে কোনো বাড়ি বা দাতার তথ্য পাওয়া যায়নি।
          </div>
        ) : (
          filteredGroups.map((group, idx) => {
            const isExpanded = expandedHouse === group.houseName;
            return (
              <div
                key={group.houseName}
                className={`bg-[#FDFCFA] border rounded-2xl overflow-hidden transition ${
                  isExpanded ? 'border-[#243B6B] shadow-sm' : 'border-[#E4DFD4]'
                }`}
              >
                {/* House Row Header (Tap to Expand) */}
                <button
                  type="button"
                  onClick={() => setExpandedHouse(isExpanded ? null : group.houseName)}
                  className="w-full min-h-[58px] px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#EDE9E0]/50 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-8 w-8 rounded-xl bg-[#EDF1F8] text-[#243B6B] font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      {toBanglaNum(idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-extrabold text-[#17223B] truncate">
                        {group.houseName}
                      </div>
                      <div className="text-[11px] sm:text-xs text-[#646873] font-medium tabular-nums">
                        দাতা: {toBanglaNum(group.donorCount)} জন
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-sm sm:text-base font-extrabold text-[#243B6B] tabular-nums">
                        ৳ {toBanglaNum(group.totalAmount.toLocaleString('en-US'))}
                      </div>
                    </div>
                    <div className="p-1 text-[#646873]">
                      {isExpanded ? <ChevronUp className="h-4 w-4 text-[#243B6B]" /> : <ChevronDown className="h-4 w-4" />}
                    </div>
                  </div>
                </button>

                {/* Expanded Donor List Table */}
                {isExpanded && (
                  <div className="border-t border-[#E4DFD4] bg-[#F6F4EF]/55 px-3 py-2.5 space-y-2">
                    {group.donors.length === 0 ? (
                      <div className="py-4 text-center text-xs text-[#646873]">
                        {selectedYear === 'all' ? 'এই বাড়িতে' : `${toBanglaNum(selectedYear)} সালে`} এখনো কোনো চাঁদার এন্ট্রি হয়নি।
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E4DFD4] bg-[#FDFCFA] border border-[#E4DFD4] rounded-xl overflow-hidden">
                        {/* Column Header */}
                        <div className="grid grid-cols-12 px-3 py-2 bg-[#EDE9E0] text-[11px] font-bold text-[#17223B]">
                          <div className="col-span-1 text-center">#</div>
                          <div className="col-span-7">দাতার নাম</div>
                          <div className="col-span-4 text-right">চাঁদার পরিমাণ</div>
                        </div>

                        {group.donors.map((d, dIdx) => (
                          <div key={d.id} className="px-3 py-2.5 text-xs sm:text-sm">
                            {editingId === d.id ? (
                              <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={editDonorName}
                                    onChange={(e) => setEditDonorName(e.target.value)}
                                    placeholder="দাতার নাম"
                                    className="px-2.5 py-2 bg-white border border-[#CFC9BC] rounded-lg text-xs"
                                  />
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={editAmount}
                                    onChange={(e) => setEditAmount(cleanNumericInput(e.target.value))}
                                    placeholder="টাকার পরিমাণ"
                                    className="px-2.5 py-2 bg-white border border-[#CFC9BC] rounded-lg text-xs tabular-nums"
                                  />
                                  {d.donationType === 'item' && (
                                    <input
                                      type="text"
                                      value={editItemName}
                                      onChange={(e) => setEditItemName(e.target.value)}
                                      placeholder="পণ্যের বিবরণ"
                                      className="px-2.5 py-2 bg-white border border-[#CFC9BC] rounded-lg text-xs sm:col-span-2"
                                    />
                                  )}
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isSavingEdit}
                                    onClick={() => handleSaveEdit(d)}
                                    className="px-3 py-1.5 bg-[#243B6B] text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>সংরক্ষণ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="px-3 py-1.5 bg-[#EDE9E0] text-[#2F343D] rounded-lg text-xs font-bold cursor-pointer"
                                  >
                                    বাতিল
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-12 items-center gap-1">
                                <div className="col-span-1 text-center text-[11px] font-bold text-[#646873] tabular-nums">
                                  {toBanglaNum(dIdx + 1)}
                                </div>
                                <div className="col-span-7 min-w-0 pr-1">
                                  <div className="font-bold text-[#17223B] break-words leading-snug">
                                    {d.donorName || 'সম্মানিত দাতা'}
                                  </div>
                                  <div className="text-[10px] text-[#646873] flex flex-wrap items-center gap-x-2">
                                    {d.date && <span>{formatDateShort(d.date)}</span>}
                                    {d.donationType === 'item' && d.itemName && (
                                      <span className="text-[#825D1D] font-semibold">পণ্য: {d.itemName}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="col-span-4 flex items-center justify-end gap-1.5">
                                  <span className="font-extrabold text-[#17223B] tabular-nums whitespace-nowrap">
                                    {d.amount > 0 ? `৳ ${toBanglaNum(d.amount.toLocaleString('en-US'))}` : 'পণ্য দান'}
                                  </span>
                                  {isAdminLoggedIn && (
                                    <div className="flex items-center">
                                      <button
                                        type="button"
                                        onClick={() => handleStartEdit(d)}
                                        className="p-1.5 text-[#243B6B] hover:bg-[#EDF1F8] rounded-lg cursor-pointer"
                                        title="সম্পাদনা"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteDonor(d)}
                                        className="p-1.5 text-[#9B2C2C] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                                        title="মুছুন"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {onNavigate && (
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigate('posting')}
                          className="text-xs font-bold text-[#243B6B] hover:text-[#17223B] flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-[#EDF1F8] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>নতুন চাঁদা পোস্টিং দিন</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Hidden Clean A4 Template for PDF / Print Export */}
      <div id="house-list-pdf-export" className="hidden print:block bg-white text-[#17223B] p-6 space-y-5">
        <div className="flex items-center justify-center gap-3 border-b-2 border-[#17223B] pb-3">
          <img src={logo} onError={handleLogoError} alt="লোগো" className="h-12 w-12 rounded-full border border-[#A97D32] object-cover" />
          <div className="text-center">
            <h2 className="text-lg font-extrabold text-[#17223B]">সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ</h2>
            <p className="text-xs font-bold text-[#243B6B]">
              বাড়ি ভিত্তিক চাঁদা ও দাতাদের তালিকা — {selectedYear === 'all' ? 'সর্বকালীন' : `${toBanglaNum(selectedYear)} সাল`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center border border-[#CFC9BC] rounded-lg p-2.5 text-xs font-bold bg-[#F6F4EF]">
          <div>মোট বাড়ি: {toBanglaNum(summaryStats.contributingHouses)} টি</div>
          <div>মোট দাতা: {toBanglaNum(summaryStats.totalDonors)} জন</div>
          <div>সর্বমোট আদায়: ৳ {toBanglaNum(summaryStats.totalAmount.toLocaleString('en-US'))}</div>
        </div>

        <div className="space-y-4">
          {filteredGroups
            .filter((g) => g.donorCount > 0)
            .map((g, gIdx) => (
              <div key={g.houseName} className="border border-[#CFC9BC] rounded-lg overflow-hidden break-inside-avoid">
                <div className="bg-[#EDE9E0] px-3 py-1.5 flex justify-between items-center font-bold text-xs border-b border-[#CFC9BC]">
                  <span>{toBanglaNum(gIdx + 1)}. {g.houseName} ({toBanglaNum(g.donorCount)} জন)</span>
                  <span>মোট: ৳ {toBanglaNum(g.totalAmount.toLocaleString('en-US'))}</span>
                </div>
                <table className="w-full text-[11px] border-collapse">
                  <tbody>
                    {g.donors.map((d, dIdx) => (
                      <tr key={d.id} className="border-b border-[#E4DFD4] last:border-b-0">
                        <td className="py-1 px-2.5 w-8 text-center">{toBanglaNum(dIdx + 1)}</td>
                        <td className="py-1 px-2.5 font-semibold">{d.donorName || 'সম্মানিত দাতা'}{d.itemName ? ` (${d.itemName})` : ''}</td>
                        <td className="py-1 px-2.5 text-right font-bold tabular-nums">৳ {toBanglaNum(d.amount.toLocaleString('en-US'))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
