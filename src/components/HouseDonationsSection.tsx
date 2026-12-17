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
  Download,
  FileText
} from 'lucide-react';
import { isHouseCollection, getTransactionYear, sortTransactionsFIFO } from '../lib/transactionUtils';
import { toEnglishDigits, cleanNumericInput } from '../lib/numberUtils';
import {
  DONORS_PER_PAGE,
  HousePdfPageData,
  buildHousePdfPages,
  exportHousePagesToPdf,
  sanitizeFileNamePart,
  toBanglaNum,
  formatDateShortBn
} from '../utils/housePdfPagination';
import { HousePdfPagesRenderer } from './HousePdfPagesRenderer';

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

  // House-based PDF export state
  const [downloadingTarget, setDownloadingTarget] = React.useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = React.useState<string>('');
  const [exportPages, setExportPages] = React.useState<HousePdfPageData[] | null>(null);

  // Admin inline edit state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editDonorName, setEditDonorName] = React.useState<string>('');
  const [editAmount, setEditAmount] = React.useState<string>('');
  const [editItemName, setEditItemName] = React.useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = React.useState<boolean>(false);

  const activeHouses = activeHousesProp && activeHousesProp.length > 0 ? activeHousesProp : DEFAULT_HOUSES;
  const deletedHouses = deletedHousesProp || [];

  const yearLabel = selectedYear === 'all' ? 'সর্বকালীন' : `${toBanglaNum(selectedYear)} সাল`;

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

    // Show houses with donations first (preserving activeHouses order), then empty houses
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

  // Default printable pages (for browser Print button when no active PDF job)
  const defaultPrintPages = React.useMemo(() => {
    const nonEmpty = filteredGroups.filter((g) => g.donorCount > 0);
    return buildHousePdfPages(
      nonEmpty.map((g, idx) => ({
        houseName: g.houseName,
        houseSerial: idx + 1,
        donors: g.donors
      })),
      yearLabel
    );
  }, [filteredGroups, yearLabel]);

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

  // Shared helper: mounts pages in hidden renderer, captures each 18-donor page to A4 PDF, cleans up
  const runPaginatedPdfExport = async (
    targetKey: string,
    pagesToRender: HousePdfPageData[],
    fileName: string
  ) => {
    if (!pagesToRender.length || downloadingTarget) return;
    setDownloadingTarget(targetKey);
    setDownloadProgress('প্রস্তুত হচ্ছে...');
    setExportPages(pagesToRender);

    try {
      // Wait for React to commit the hidden A4 page nodes
      await new Promise((resolve) => setTimeout(resolve, 140));

      const pageElements: HTMLElement[] = [];
      for (let i = 0; i < pagesToRender.length; i++) {
        const el = document.getElementById(`house-donations-pdf-page-${i}`);
        if (el) pageElements.push(el);
      }

      if (!pageElements.length) {
        throw new Error('PDF page elements were not mounted');
      }

      await exportHousePagesToPdf(pageElements, fileName, (current, total) => {
        setDownloadProgress(
          total > 1 ? `পৃষ্ঠা ${toBanglaNum(current)}/${toBanglaNum(total)}` : 'তৈরি হচ্ছে...'
        );
      });
    } catch (err) {
      console.error('House-based PDF export error:', err);
    } finally {
      setExportPages(null);
      setDownloadingTarget(null);
      setDownloadProgress('');
    }
  };

  // Download PDF for a SINGLE house (18 donors/page + ডেনোট strictly on the final page)
  const handleDownloadSingleHousePdf = async (
    group: { houseName: string; donors: Transaction[] },
    houseSerial: number
  ) => {
    const pages = buildHousePdfPages(
      [
        {
          houseName: group.houseName,
          houseSerial,
          donors: group.donors
        }
      ],
      yearLabel
    );
    const safeHouse = sanitizeFileNamePart(group.houseName) || 'House';
    const fileName = `${safeHouse}_${selectedYear}.pdf`;
    await runPaginatedPdfExport(group.houseName, pages, fileName);
  };

  // Download combined house-by-house PDF (each house starts on fresh page(s), 18 donors/page + end-of-house ডেনোট)
  const handleDownloadAllHousesPdf = async () => {
    const housesWithDonors = filteredGroups.filter((g) => g.donorCount > 0);
    if (!housesWithDonors.length) return;

    const pages = buildHousePdfPages(
      housesWithDonors.map((g, idx) => ({
        houseName: g.houseName,
        houseSerial: idx + 1,
        donors: g.donors
      })),
      yearLabel
    );
    const fileName = `Bari_Vhittik_Talika_${selectedYear}.pdf`;
    await runPaginatedPdfExport('__ALL__', pages, fileName);
  };

  const renderedPdfPages = exportPages ?? defaultPrintPages;

  return (
    <div id="house-donations-section" className="space-y-4 sm:space-y-5 animate-fade-in text-[#2F343D] max-w-4xl mx-auto">
      {/* Compact Header + All-Houses PDF Download */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FDFCFA] border border-[#E4DFD4] rounded-2xl p-3.5 sm:p-4 shadow-xs print:hidden">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#17223B] leading-tight">
            বাড়ির তালিকা ও চাঁদা দাতাবৃন্দ
          </h1>
          <p className="text-[11px] sm:text-xs text-[#646873] mt-0.5">
            {yearLabel} · প্রতি পাতায় ১৮ জন ও বাড়ি শেষে ডেনোটসহ বাড়ি ভিত্তিক PDF
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAllHousesPdf}
            disabled={!!downloadingTarget || summaryStats.totalDonors === 0}
            className="h-10 px-3 bg-[#243B6B] hover:bg-[#1A2D54] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition disabled:opacity-55"
          >
            <Download className="h-3.5 w-3.5 text-[#E2C27D]" />
            <span>
              {downloadingTarget === '__ALL__'
                ? downloadProgress || 'তৈরি হচ্ছে...'
                : 'সব বাড়ির PDF'}
            </span>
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
      <div className="space-y-2.5 print:hidden">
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
      <div className="grid grid-cols-3 gap-2 sm:gap-3 print:hidden">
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

      {/* Houses Accordion List (Each House Has Its Own Direct PDF Button) */}
      <div className="space-y-2.5 print:hidden">
        {filteredGroups.length === 0 ? (
          <div className="bg-[#FDFCFA] border border-dashed border-[#CFC9BC] rounded-2xl p-8 text-center text-xs sm:text-sm text-[#646873]">
            এই অনুসন্ধানে কোনো বাড়ি বা দাতার তথ্য পাওয়া যায়নি।
          </div>
        ) : (
          filteredGroups.map((group, idx) => {
            const isExpanded = expandedHouse === group.houseName;
            const pageCount = Math.max(1, Math.ceil(group.donorCount / DONORS_PER_PAGE));
            const isThisDownloading = downloadingTarget === group.houseName;

            return (
              <div
                key={group.houseName}
                className={`bg-[#FDFCFA] border rounded-2xl overflow-hidden transition ${
                  isExpanded ? 'border-[#243B6B] shadow-sm' : 'border-[#E4DFD4]'
                }`}
              >
                {/* House Row Header: Toggle Area + Direct Per-House PDF Button */}
                <div className="flex items-center justify-between gap-1.5 pr-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedHouse(isExpanded ? null : group.houseName)}
                    className="flex-1 min-w-0 min-h-[60px] pl-3 sm:pl-3.5 py-2.5 pr-1 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#EDE9E0]/45 transition"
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
                          {group.donorCount > DONORS_PER_PAGE && (
                            <span className="text-[#825D1D] font-semibold">
                              {' '}· {toBanglaNum(pageCount)} পাতা
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right">
                        <div className="text-sm sm:text-base font-extrabold text-[#243B6B] tabular-nums whitespace-nowrap">
                          ৳ {toBanglaNum(group.totalAmount.toLocaleString('en-US'))}
                        </div>
                      </div>
                      <div className="p-0.5 text-[#646873]">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-[#243B6B]" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Direct Per-House PDF Download Button */}
                  <button
                    type="button"
                    disabled={!!downloadingTarget || group.donorCount === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadSingleHousePdf(group, idx + 1);
                    }}
                    title={`${group.houseName}-এর PDF ডাউনলোড (১৮ জন/পাতা + ডেনোট)`}
                    className="h-9 px-2.5 rounded-xl bg-[#EDF1F8] hover:bg-[#243B6B] text-[#243B6B] hover:text-white border border-[#C9D4E8] text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isThisDownloading ? (downloadProgress || '...') : 'PDF'}</span>
                  </button>
                </div>

                {/* Expanded Donor List Table */}
                {isExpanded && (
                  <div className="border-t border-[#E4DFD4] bg-[#F6F4EF]/55 px-3 py-2.5 space-y-2.5">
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
                                    {d.date && <span>{formatDateShortBn(d.date)}</span>}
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

                    {/* Expanded Action Footer: Single-House PDF + Quick Posting */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {group.donorCount > 0 ? (
                        <button
                          type="button"
                          disabled={!!downloadingTarget}
                          onClick={() => handleDownloadSingleHousePdf(group, idx + 1)}
                          className="h-9 px-3 bg-[#17223B] hover:bg-[#243B6B] text-[#F6F4EF] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition disabled:opacity-55"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#E2C27D]" />
                          <span>
                            {isThisDownloading
                              ? downloadProgress || 'PDF তৈরি হচ্ছে...'
                              : `এই বাড়ির PDF (${toBanglaNum(pageCount)} পাতা · শেষে ডেনোট)`}
                          </span>
                        </button>
                      ) : (
                        <div />
                      )}

                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('posting')}
                          className="text-xs font-bold text-[#243B6B] hover:text-[#17223B] flex items-center gap-1 py-1.5 px-2.5 rounded-xl hover:bg-[#EDF1F8] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>নতুন চাঁদা পোস্টিং</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Paginated A4 House PDF Renderer (18 donors/page + ডেনোট at end of each house) */}
      <HousePdfPagesRenderer
        pages={renderedPdfPages}
        idPrefix="house-donations-pdf-page"
      />
    </div>
  );
}
