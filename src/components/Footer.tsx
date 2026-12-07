import React from 'react';
import { Phone, Award, Shield, UserCheck, Heart } from 'lucide-react';

interface FooterProps {
  setActiveTab: (tab: string) => void;
}

export default function Footer({ setActiveTab }: FooterProps) {
  // Translate numbers to Bengali digits
  const toBanglaNum = (num: number | string): string => {
    const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    if (num === undefined || num === null) return '';
    return num.toString().replace(/\d/g, (digit) => banglaDigits[parseInt(digit, 10)]);
  };

  return (
    <footer id="app-footer" className="bg-[#10192B] text-[#F6F4EF] border-t border-[#A97D32]/50 py-5 sm:py-6 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          
          {/* Left: President & Finance Secretary Contact Details */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 md:gap-6 text-xs text-[#F6F4EF]/90">
            <div className="flex flex-wrap items-center gap-2 bg-[#1A2742] px-3.5 py-2 rounded-xl border border-[#A97D32]/25">
              <span className="font-bold text-[#E2C27D]">সভাপতি:</span>
              <span className="font-semibold text-[#F6F4EF]">মাস্টার মো: আবদুস সত্তার</span>
              <a href="tel:01660116070" className="text-[#E2C27D] hover:text-white hover:underline font-mono tabular-nums font-bold flex items-center gap-1 ml-1 bg-[#10192B] px-2 py-0.5 rounded border border-[#A97D32]/20 transition-all duration-150">
                <Phone className="h-3 w-3 text-[#E2C27D]" />
                <span>01660-116070</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2 bg-[#1A2742] px-3.5 py-2 rounded-xl border border-[#A97D32]/25">
              <span className="font-bold text-[#E2C27D]">অর্থ-সম্পাদক:</span>
              <span className="font-semibold text-[#F6F4EF]">মো: তারেক জামাল</span>
              <a href="tel:01688055698" className="text-[#E2C27D] hover:text-white hover:underline font-mono tabular-nums font-bold flex items-center gap-1 ml-1 bg-[#10192B] px-2 py-0.5 rounded border border-[#A97D32]/20 transition-all duration-150">
                <Phone className="h-3 w-3 text-[#E2C27D]" />
                <span>01688-055698</span>
              </a>
            </div>
          </div>

          {/* Right: Builder Credential */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="text-[11px] sm:text-xs text-[#F6F4EF]/85 leading-relaxed bg-[#1A2742]/80 border border-[#A97D32]/20 rounded-xl px-3.5 py-2">
              <span className="text-[#E2C27D] font-bold">নির্মিতর নাম: </span>
              <span className="font-bold text-[#F6F4EF]">মোঃ তারেক জামাল (ব্যাংকার)</span>
              <span className="text-[#F6F4EF]/70 font-light block sm:inline sm:ml-1 text-[10px] sm:text-[11px]">
                (পল্লী সঞ্চয় ব্যাংক, রাঙ্গুনিয়া শাখা, চট্টগ্রাম)
              </span>
            </div>
          </div>

        </div>

        {/* Legal Row and Quick Links */}
        <div className="mt-4 pt-3 border-t border-[#F6F4EF]/10 flex flex-col md:flex-row items-center justify-between gap-3 text-[11px] text-[#F6F4EF]/60">
          <p>
            সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ © {toBanglaNum(2026)}। সর্বস্বত্ব সংরক্ষিত।
          </p>
          <div className="flex flex-wrap justify-center items-center gap-3 font-medium">
            <button onClick={() => setActiveTab('home')} className="hover:text-[#E2C27D] transition-colors cursor-pointer">মূল পাতা</button>
            <span className="opacity-30">·</span>
            <button onClick={() => setActiveTab('committee')} className="hover:text-[#E2C27D] transition-colors cursor-pointer">উদযাপন পরিষদ</button>
            <span className="opacity-30">·</span>
            <button onClick={() => setActiveTab('finance')} className="hover:text-[#E2C27D] transition-colors cursor-pointer">আয়-ব্যয় হিসাব</button>
            <span className="opacity-30">·</span>
            <button onClick={() => setActiveTab('report')} className="hover:text-[#E2C27D] transition-colors cursor-pointer">রিপোর্ট</button>
            <span className="opacity-30">·</span>
            <button onClick={() => setActiveTab('admin')} className="hover:text-[#E2C27D] transition-colors cursor-pointer font-bold text-[#E2C27D]/85">সি-প্যানেল</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
