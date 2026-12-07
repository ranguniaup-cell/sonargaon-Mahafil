import React from 'react';
import { Phone } from 'lucide-react';

interface FooterProps {
  setActiveTab: (tab: string) => void;
}

export default function Footer({ setActiveTab }: FooterProps) {
  const toBanglaNum = (num: number | string): string => {
    const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    if (num === undefined || num === null) return '';
    return num.toString().replace(/\d/g, (digit) => banglaDigits[parseInt(digit, 10)]);
  };

  return (
    <footer id="app-footer" className="bg-[#10192B] text-[#F6F4EF] border-t border-[#A97D32]/50 py-5 pb-24 md:pb-6 print:hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Contact Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#F6F4EF]/90">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1A2742] px-3 py-2 rounded-xl border border-[#A97D32]/25">
              <div>
                <span className="font-bold text-[#E2C27D]">সভাপতি: </span>
                <span className="font-semibold text-[#F6F4EF]">মাস্টার মো: আবদুস সত্তার</span>
              </div>
              <a href="tel:01660116070" className="text-[#E2C27D] hover:text-white font-mono tabular-nums font-bold flex items-center gap-1 bg-[#10192B] px-2 py-0.5 rounded border border-[#A97D32]/20">
                <Phone className="h-3 w-3" />
                <span>01660-116070</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1A2742] px-3 py-2 rounded-xl border border-[#A97D32]/25">
              <div>
                <span className="font-bold text-[#E2C27D]">অর্থ-সম্পাদক: </span>
                <span className="font-semibold text-[#F6F4EF]">মো: তারেক জামাল</span>
              </div>
              <a href="tel:01688055698" className="text-[#E2C27D] hover:text-white font-mono tabular-nums font-bold flex items-center gap-1 bg-[#10192B] px-2 py-0.5 rounded border border-[#A97D32]/20">
                <Phone className="h-3 w-3" />
                <span>01688-055698</span>
              </a>
            </div>
          </div>

          <div className="text-[11px] sm:text-xs text-[#F6F4EF]/85 bg-[#1A2742]/80 border border-[#A97D32]/20 rounded-xl px-3 py-2">
            <span className="text-[#E2C27D] font-bold">নির্মাতার নাম: </span>
            <span className="font-bold text-[#F6F4EF]">মোঃ তারেক জামাল (ব্যাংকার)</span>
            <span className="text-[#F6F4EF]/70 font-light block sm:inline sm:ml-1 text-[10px] sm:text-[11px]">
              (পল্লী সঞ্চয় ব্যাংক, রাঙ্গুনিয়া শাখা, চট্টগ্রাম)
            </span>
          </div>
        </div>

        {/* Legal Row and 6 Quick Links + C-Panel */}
        <div className="pt-3 border-t border-[#F6F4EF]/10 flex flex-col md:flex-row items-center justify-between gap-2.5 text-[11px] text-[#F6F4EF]/65 text-center">
          <p>
            সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ © {toBanglaNum(2026)}।
          </p>
          <div className="flex flex-wrap justify-center items-center gap-2.5 font-medium">
            <button type="button" onClick={() => setActiveTab('home')} className="hover:text-[#E2C27D] cursor-pointer">হোম</button>
            <span className="opacity-30">·</span>
            <button type="button" onClick={() => setActiveTab('committee')} className="hover:text-[#E2C27D] cursor-pointer">কমিটি</button>
            <span className="opacity-30">·</span>
            <button type="button" onClick={() => setActiveTab('finance')} className="hover:text-[#E2C27D] cursor-pointer">আয়-ব্যয়</button>
            <span className="opacity-30">·</span>
            <button type="button" onClick={() => setActiveTab('house-donations')} className="hover:text-[#E2C27D] cursor-pointer">বাড়ির তালিকা</button>
            <span className="opacity-30">·</span>
            <button type="button" onClick={() => setActiveTab('report')} className="hover:text-[#E2C27D] cursor-pointer">রিপোর্ট</button>
            <span className="opacity-30">·</span>
            <button type="button" onClick={() => setActiveTab('posting')} className="hover:text-[#E2C27D] cursor-pointer">পোস্টিং</button>
            <span className="opacity-30">·</span>
            <button type="button" onClick={() => setActiveTab('admin')} className="hover:text-[#E2C27D] cursor-pointer font-bold text-[#E2C27D]/90">সি-প্যানেল</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
