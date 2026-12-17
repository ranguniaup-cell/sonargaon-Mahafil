import React from 'react';
import logo from '../assets/images/logo.jpg';
import { handleLogoError } from '../lib/logoConstants';
import {
  HousePdfPageData,
  DenominationSlab,
  toBanglaNum,
  formatBanglaAmount,
  formatDateShortBn
} from '../utils/housePdfPagination';

interface HousePdfPagesRendererProps {
  pages: HousePdfPageData[];
  idPrefix?: string;
}

/**
 * Splits denomination slabs into rows of 3 cells so the ডেনোট box renders as a
 * crisp, symmetrical 3-column grid table with unbroken horizontal & vertical borders.
 */
function chunkSlabsIntoRows(slabs: DenominationSlab[], cols = 3): (DenominationSlab | null)[][] {
  if (!slabs.length) return [];
  const rows: (DenominationSlab | null)[][] = [];
  for (let i = 0; i < slabs.length; i += cols) {
    const row: (DenominationSlab | null)[] = slabs.slice(i, i + cols);
    while (row.length < cols) {
      row.push(null);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Renders pre-paginated A4 pages (strictly up to 18 donors per page) with:
 * - Crisp, full horizontal & vertical grid lines across header info, donor table, and ডেনোট box
 * - Optically centered Bengali text (pt-[4px] pb-[10px]) compensating for html2canvas baseline drop
 *   so text never touches bottom grid borders and sits dead-center in every cell
 * - End-of-house ডেনোট rendered strictly on each house's final page
 */
export const HousePdfPagesRenderer: React.FC<HousePdfPagesRendererProps> = ({
  pages,
  idPrefix = 'house-pdf-page'
}) => {
  if (!pages.length) return null;

  return (
    <div className="hidden print:block" aria-hidden="true">
      {pages.map((page, idx) => {
        const slabRows = chunkSlabsIntoRows(page.denomination.slabs, 3);

        return (
          <div
            key={page.pageKey}
            id={`${idPrefix}-${idx}`}
            className="bg-white text-[#17223B] w-[794px] p-4 box-border print:break-after-page last:print:break-after-auto"
          >
            {/* Outer Official Ledger Border Frame */}
            <div className="border-2 border-[#17223B] p-3.5 bg-white">
              {/* Centered Official Header */}
              <div className="flex items-center justify-center gap-3.5 border-b-2 border-[#17223B] pb-2.5 mb-2.5">
                <img
                  src={logo}
                  onError={handleLogoError}
                  alt="লোগো"
                  className="h-12 w-12 rounded-full border-2 border-[#A97D32] object-cover shrink-0"
                />
                <div className="text-center">
                  <h2 className="text-[18px] font-extrabold text-[#17223B] leading-snug pt-0.5 pb-1">
                    সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ
                  </h2>
                  <p className="text-[12px] font-bold text-[#243B6B] leading-snug pb-1">
                    বাড়ি ভিত্তিক চাঁদা আদায় ও সম্মানিত দাতাদের তালিকা
                  </p>
                </div>
              </div>

              {/* Structured House Metadata Grid */}
              <table
                data-pdf-grid="true"
                className="w-full border-collapse border-[1.5px] border-[#17223B] mb-2.5 text-[12px]"
              >
                <tbody>
                  <tr className="bg-[#EDF1F8]">
                    <td className="w-[46%] border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-extrabold text-[#17223B]">
                      বাড়ির নাম: {toBanglaNum(page.houseSerial)}. {page.houseName}
                    </td>
                    <td className="w-[24%] border border-[#8C97AB] pt-[4px] pb-[10px] px-2 text-center font-bold text-[#243B6B]">
                      হিসাবকাল: {page.yearLabel}
                    </td>
                    <td className="w-[30%] border border-[#8C97AB] pt-[4px] pb-[10px] px-2 text-center font-bold text-[#17223B] tabular-nums">
                      দাতা: {toBanglaNum(page.denomination.totalDonors)} জন &nbsp;|&nbsp; পৃষ্ঠা {toBanglaNum(page.pageNumber)}/{toBanglaNum(page.totalPagesForHouse)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Main Donors Grid Table (Strictly up to 18 rows per page, full grid borders, all cells centered) */}
              <table
                data-pdf-grid="true"
                className="w-full border-collapse border-[1.5px] border-[#17223B] text-[12px]"
              >
                <thead>
                  <tr className="bg-[#17223B] text-[#F6F4EF]">
                    <th className="w-[62px] border border-[#3B4C73] pt-[5px] pb-[11px] px-2 text-center font-bold">
                      ক্রম
                    </th>
                    <th className="border border-[#3B4C73] pt-[5px] pb-[11px] px-3 text-center font-bold">
                      দাতার নাম
                    </th>
                    <th className="w-[156px] border border-[#3B4C73] pt-[5px] pb-[11px] px-2 text-center font-bold">
                      তারিখ / বিবরণ
                    </th>
                    <th className="w-[138px] border border-[#3B4C73] pt-[5px] pb-[11px] px-2.5 text-center font-bold">
                      চাঁদার পরিমাণ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {page.donors.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="border border-[#8C97AB] pt-[14px] pb-[20px] px-3 text-center text-[12px] text-[#646873] font-medium"
                      >
                        এই বাড়িতে {page.yearLabel}-এ এখনো কোনো চাঁদার এন্ট্রি নেই।
                      </td>
                    </tr>
                  ) : (
                    page.donors.map((donor, rowIdx) => {
                      const serial = page.startSerial + rowIdx;
                      const rowBg = rowIdx % 2 === 1 ? 'bg-[#F6F4EF]' : 'bg-white';
                      const isItemOnly = donor.donationType === 'item' && !(Number(donor.amount) > 0);
                      return (
                        <tr key={donor.id || `${page.pageKey}_${rowIdx}`} className={rowBg}>
                          <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2 text-center font-bold text-[#243B6B] tabular-nums">
                            {toBanglaNum(serial)}
                          </td>
                          <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-3 text-center font-bold text-[#17223B]">
                            {donor.donorName || 'সম্মানিত দাতা'}
                          </td>
                          <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2 text-center text-[11px] text-[#2F343D]">
                            {donor.donationType === 'item' && donor.itemName
                              ? `পণ্য: ${donor.itemName}`
                              : formatDateShortBn(donor.date) || '—'}
                          </td>
                          <td className="border border-[#8C97AB] pt-[4px] pb-[10px] px-2.5 text-center font-extrabold text-[#17223B] tabular-nums whitespace-nowrap">
                            {isItemOnly ? 'পণ্য দান' : `৳ ${formatBanglaAmount(donor.amount)}/-`}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              {/* Continuation Bar for Intermediate Pages (NO ডেনোট here!) */}
              {!page.isLastPageOfHouse && (
                <table
                  data-pdf-grid="true"
                  className="w-full border-collapse border-[1.5px] border-[#17223B] mt-2.5 text-[12px]"
                >
                  <tbody>
                    <tr className="bg-[#F6F4EF]">
                      <td className="w-[55%] border border-[#8C97AB] pt-[5px] pb-[11px] px-3 text-center font-bold text-[#243B6B] tabular-nums">
                        এই পাতার যোগফল (ক্রম {toBanglaNum(page.startSerial)}–{toBanglaNum(page.endSerial)}): ৳ {formatBanglaAmount(page.pageSubtotal)}/-
                      </td>
                      <td className="w-[45%] border border-[#8C97AB] pt-[5px] pb-[11px] px-3 text-center font-extrabold text-[#825D1D]">
                        পরবর্তী পাতায় চলমান (পৃষ্ঠা {toBanglaNum(page.pageNumber)} / {toBanglaNum(page.totalPagesForHouse)}) ⟶
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              {/* End-of-House ডেনোট Grid Section (Strictly ONLY on the final page of the house) */}
              {page.isLastPageOfHouse && (
                <div className="mt-3">
                  {/* Brief page subtotal line when house spans multiple pages */}
                  {page.totalPagesForHouse > 1 && (
                    <table
                      data-pdf-grid="true"
                      className="w-full border-collapse border border-[#8C97AB] mb-2 text-[11px]"
                    >
                      <tbody>
                        <tr className="bg-[#F6F4EF]">
                          <td className="w-1/2 border border-[#8C97AB] pt-[4px] pb-[9px] px-2.5 text-center font-bold text-[#243B6B] tabular-nums">
                            এই পাতার যোগফল (ক্রম {toBanglaNum(page.startSerial)}–{toBanglaNum(page.endSerial)}): ৳ {formatBanglaAmount(page.pageSubtotal)}/-
                          </td>
                          <td className="w-1/2 border border-[#8C97AB] pt-[4px] pb-[9px] px-2.5 text-center font-bold text-[#17223B]">
                            নিম্নে {page.houseName}-এর সর্বমোট ({toBanglaNum(page.denomination.totalDonors)} জন) ডেনোট
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}

                  {/* Full Grid-Lined ডেনোট Table */}
                  <table
                    data-pdf-grid="true"
                    className="w-full border-collapse border-[1.5px] border-[#17223B] text-[11.5px]"
                  >
                    <thead>
                      <tr className="bg-[#17223B] text-[#F6F4EF]">
                        <th
                          colSpan={3}
                          className="border border-[#17223B] pt-[5px] pb-[11px] px-3 text-center font-extrabold tracking-wide"
                        >
                          ডেনোট (আদায় ফিগার বিবরণ) — {page.houseName} &nbsp;|&nbsp; মোট দাতা: {toBanglaNum(page.denomination.totalDonors)} জন
                          {page.denomination.itemDonorCount > 0
                            ? ` (নগদ ${toBanglaNum(page.denomination.cashDonorCount)} + পণ্য ${toBanglaNum(page.denomination.itemDonorCount)})`
                            : ''}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {slabRows.length > 0 ? (
                        slabRows.map((row, rIdx) => (
                          <tr key={`slab-row-${rIdx}`} className={rIdx % 2 === 1 ? 'bg-[#F6F4EF]' : 'bg-white'}>
                            {row.map((slab, cIdx) => (
                              <td
                                key={`slab-cell-${rIdx}-${cIdx}`}
                                className="w-1/3 border border-[#8C97AB] pt-[4px] pb-[10px] px-2 text-center tabular-nums"
                              >
                                {slab ? (
                                  <span>
                                    <strong className="text-[#17223B]">
                                      ৳ {formatBanglaAmount(slab.amount)} × {toBanglaNum(slab.count)} জন
                                    </strong>{' '}
                                    <strong className="text-[#243B6B]">
                                      = ৳ {formatBanglaAmount(slab.subtotal)}
                                    </strong>
                                  </span>
                                ) : (
                                  <span className="text-[#CFC9BC]">—</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={3}
                            className="border border-[#8C97AB] pt-[5px] pb-[11px] px-3 text-center text-[#646873]"
                          >
                            কোনো নগদ টাকার ফিগার নেই
                          </td>
                        </tr>
                      )}

                      {page.denomination.itemDonorCount > 0 && (
                        <tr className="bg-[#EDE9E0]">
                          <td
                            colSpan={3}
                            className="border border-[#8C97AB] pt-[4px] pb-[10px] px-3 text-center text-[#17223B]"
                          >
                            <strong className="text-[#825D1D]">
                              পণ্য/দ্রব্য দান ({toBanglaNum(page.denomination.itemDonorCount)} জন):{' '}
                            </strong>
                            <span className="font-semibold">
                              {page.denomination.itemDescriptions.join(', ') || 'বিবরণ সংরক্ষিত'}
                            </span>
                          </td>
                        </tr>
                      )}

                      {/* Grand Total & Amount in Words Row */}
                      <tr className="bg-[#EDF1F8]">
                        <td
                          colSpan={2}
                          className="border border-[#17223B] pt-[5px] pb-[11px] px-3 text-center text-[12px]"
                        >
                          <strong className="text-[#17223B]">কথায়: </strong>
                          <strong className="text-[#243B6B]">
                            {page.denomination.amountInWords} টাকা মাত্র।
                          </strong>
                        </td>
                        <td className="border border-[#17223B] pt-[5px] pb-[11px] px-2.5 text-center bg-[#EDE9E0] tabular-nums">
                          <span className="text-[11px] font-bold text-[#825D1D]">সর্বমোট: </span>
                          <strong className="text-[13.5px] text-[#17223B]">
                            ৳ {formatBanglaAmount(page.denomination.totalAmount)}/-
                          </strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Official 3-Column Signature Strip */}
                  <div className="pt-9 px-4 grid grid-cols-3 gap-8 text-center text-[11.5px] font-bold text-[#17223B]">
                    <div className="border-t border-[#17223B] pt-1 pb-1.5">আদায়কারী</div>
                    <div className="border-t border-[#17223B] pt-1 pb-1.5">অর্থ-সম্পাদক</div>
                    <div className="border-t border-[#17223B] pt-1 pb-1.5">সভাপতি</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
