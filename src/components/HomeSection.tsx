import React from 'react';
import logo from '../assets/images/logo.jpg';
import { handleLogoError } from '../lib/logoConstants';
import { Calendar, MapPin, Clock, Award, BookOpen, Heart, ShieldCheck, ChevronRight, Mic, Sparkles, Users, Share2, Check, QrCode } from 'lucide-react';
import { MahfilDetails, InvitedScholar, ActivityService, GalleryPhoto } from '../types';
import { initial2026Programs } from '../initialData';
import PhotoGallerySection from './PhotoGallerySection';

interface HomeSectionProps {
  onNavigate: (tab: string) => void;
  mahfilDetails: MahfilDetails;
  scholars?: InvitedScholar[];
  activities?: ActivityService[];
  photos?: GalleryPhoto[];
  isAdminLoggedIn?: boolean;
}

export default function HomeSection({ onNavigate, mahfilDetails, scholars = [], activities = [], photos = [], isAdminLoggedIn }: HomeSectionProps) {
  // Translate English digits to Bengali digits
  const toBanglaNum = (num: number | string): string => {
    const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    if (num === undefined || num === null) return '';
    return num.toString().replace(/\d/g, (digit) => banglaDigits[parseInt(digit, 10)]);
  };

  // Convert Gregorian date (YYYY-MM-DD) into Bengali representation
  const getEnglishDateInBangla = (targetDateStr: string): string => {
    if (!targetDateStr) return '০৫ সেপ্টেম্বর, ২০২৬ ইং';
    try {
      const date = new Date(targetDateStr);
      if (isNaN(date.getTime())) return targetDateStr;
      
      const day = date.getDate();
      const year = date.getFullYear();
      
      const monthNamesBangla = [
        'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
        'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
      ];
      const month = monthNamesBangla[date.getMonth()];
      
      const dayNamesBangla = [
        'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'
      ];
      const dayOfWeek = dayNamesBangla[date.getDay()];
      
      return `${toBanglaNum(day)}ই ${month}, ${toBanglaNum(year)} ইং (${dayOfWeek})`;
    } catch (e) {
      return '০৫ সেপ্টেম্বর, ২০২৬ ইং (শনিবার)';
    }
  };

  // State for Countdown to Rabi' al-Awwal
  const [timeLeft, setTimeLeft] = React.useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  // State for share link
  const [copied, setCopied] = React.useState(false);
  const [showQrPopover, setShowQrPopover] = React.useState(false);

  const handleShareClick = async () => {
    const shareData = {
      title: 'সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) মাহফিল',
      text: 'সোনারগাঁও উদযাপন পরিষদের কমিটি ও ২০২৫ সালের সম্পূর্ণ আয়-ব্যয় রিপোর্ট দেখুন।',
      url: 'https://sonargaon-celebration-council-435217603340.asia-southeast1.run.app',
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Error sharing:', err);
        // Fallback copy
        copyToClipboard();
      }
    } else {
      copyToClipboard();
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText('https://sonargaon-celebration-council-435217603340.asia-southeast1.run.app');
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.error('Could not copy link:', err);
    }
  };

  React.useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = +new Date(mahfilDetails.targetDate) - +new Date();
      let left = {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0
      };

      if (difference > 0) {
        left = {
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        };
      }
      return left;
    };

    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    setTimeLeft(calculateTimeLeft());

    return () => clearInterval(timer);
  }, [mahfilDetails.targetDate]);

  return (
    <div id="home-section" className="space-y-10 pb-16 animate-fade-in text-[#2F343D]">
      {/* 1st Top Section: Pure Clean Photo Gallery Slider */}
      {photos.length > 0 && (
        <PhotoGallerySection
          photos={photos}
          onOpenCPanel={() => onNavigate('admin')}
          isAdminLoggedIn={isAdminLoggedIn}
        />
      )}

      {/* Hero Banner Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10192B] via-[#18243E] to-[#233457] border border-[#A97D32]/45 p-5 sm:p-6 md:pb-14 lg:py-10 lg:px-10 shadow-xl text-center">
        {/* Share and QR Code in the upper right corner */}
        <div className="absolute top-3.5 right-3.5 flex items-center space-x-2 z-20">
          <button
            onClick={handleShareClick}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold border text-[11px] sm:text-xs cursor-pointer shadow-xs transition duration-150 ${
              copied
                ? 'bg-[#243B6B] text-white border-[#E2C27D]'
                : 'bg-[#F6F4EF]/95 hover:bg-white text-[#17223B] border-[#CFC9BC]'
            }`}
            title="লিংক কপি করুন"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#E2C27D]" /> : <Share2 className="h-3.5 w-3.5 text-[#825D1D]" />}
            <span>{copied ? 'কপিড!' : 'শেয়ার'}</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setShowQrPopover(!showQrPopover)}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold border text-[11px] sm:text-xs cursor-pointer shadow-xs transition duration-150 ${
                showQrPopover
                  ? 'bg-[#A97D32] text-white border-[#A97D32]'
                  : 'bg-[#F6F4EF]/95 hover:bg-white text-[#17223B] border-[#CFC9BC]'
              }`}
              title="কিউ আর কোড দেখুন"
            >
              <QrCode className={`h-3.5 w-3.5 ${showQrPopover ? 'text-white' : 'text-[#243B6B]'}`} />
              <span>QR Code</span>
            </button>

            {showQrPopover && (
              <div className="absolute right-0 mt-2 w-48 bg-white border border-[#A97D32] rounded-xl p-3 shadow-xl z-30 animate-fade-in text-center flex flex-col items-center">
                <span className="text-[10px] font-bold text-[#17223B] mb-1.5 block">মোবাইলে স্ক্যান করুন:</span>
                <img
                  src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://sonargaon-celebration-council-435217603340.asia-southeast1.run.app"
                  alt="QR Code"
                  className="w-32 h-32 border border-[#E4DFD4] p-1 bg-white rounded-lg shadow-xs"
                />
                <p className="text-[9px] text-[#646873] mt-1.5 leading-tight font-light">
                  এই কিউআর কোডটি স্ক্যান করে যেকোনো মোবাইলে সরাসরি সাইটটি ওপেন করুন।
                </p>
                <button
                  onClick={() => setShowQrPopover(false)}
                  className="text-[10px] text-[#243B6B] font-bold mt-2 hover:underline cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Subtle Architectural Radial Glow */}
        <div className="absolute -top-12 -left-12 w-56 h-56 bg-[#A97D32]/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-16 -right-12 w-64 h-64 bg-[#E2C27D]/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="max-w-3xl mx-auto flex flex-col items-center relative z-10">
          {/* Official Parishad Logo */}
          <div className="mb-4">
            <img
              src={logo}
              onError={handleLogoError}
              alt="পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ লোগো"
              className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full border-2 border-[#E2C27D] ring-4 ring-[#E2C27D]/20 object-cover shadow-xl bg-white p-0.5"
              referrerPolicy="no-referrer"
            />
          </div>

          <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-[#10192B]/60 text-[#E2C27D] border border-[#E2C27D]/30 mb-3 tracking-wide font-serif">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </span>

          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-extrabold text-[#F6F4EF] tracking-tight leading-tight mb-2.5 text-balance">
            সোনার গাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদ
          </h1>

          <p className="text-[#F6F4EF]/85 text-[11px] sm:text-xs md:text-sm max-w-2xl leading-relaxed mb-5 font-light">
            “সোনারগাঁও, রাঙ্গুনিয়া, চট্টগ্রাম” এর ঐতিহ্যবাহী ঈদে মিলাদুন্নবী (দঃ) উদযাপন ও জশনে জুলুস বর্ণাঢ্য এবং সুশৃঙ্খলভাবে সম্পন্ন করার লক্ষ্যে গঠিত উদযাপন পরিষদ।
          </p>

          <div className="flex flex-row flex-wrap justify-center gap-2.5 mt-1 md:absolute md:bottom-0 md:right-0">
            <button
              onClick={() => onNavigate('committee')}
              className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-[#A97D32] hover:bg-[#8F6824] text-white font-bold rounded-lg shadow-sm transition duration-150 text-xs cursor-pointer"
            >
              <span>পরিষদ কমিটি দেখুন</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            {isAdminLoggedIn && (
              <button
                onClick={() => onNavigate('house-report')}
                className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-[#10192B]/80 hover:bg-[#10192B] border border-[#E2C27D]/40 hover:border-[#E2C27D] text-[#F6F4EF] rounded-lg font-bold transition duration-150 text-xs cursor-pointer shadow-sm"
              >
                <span>বাড়ি রিপোর্ট ও শিট</span>
              </button>
            )}
            <button
              onClick={() => onNavigate('finance')}
              className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-lg font-bold transition duration-150 text-xs cursor-pointer"
            >
              <span>আয়-ব্যয় হিসাব</span>
            </button>
          </div>
        </div>
      </section>

      {/* Islamic Verse / Quote Block */}
      <section className="bg-[#EDE9E0] border border-[#CFC9BC] rounded-2xl p-6 sm:p-8 relative">
        <div className="text-center max-w-3xl mx-auto space-y-3.5">
          <p className="text-[#17223B] text-lg sm:text-xl font-bold font-serif leading-relaxed">
            "وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ"
          </p>
          <p className="text-[#2F343D] text-base sm:text-lg font-medium leading-relaxed">
            "আমি আপনাকে সমগ্র বিশ্বজগতের জন্য রহমতস্বরূপই প্রেরণ করেছি।"
          </p>
          <p className="text-[#825D1D] text-xs tracking-wide font-semibold">
            — আল-কুরআন, সূরা আল-আম্বিয়া, আয়াত: ১০৭
          </p>
        </div>
      </section>

      {/* Countdown & Event Details Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Grand Mahfil Information Card */}
        <div className="lg:col-span-7 bg-white border border-[#E4DFD4] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xs">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#17223B] border-b border-[#E4DFD4] pb-3.5 mb-6 flex items-center space-x-2.5">
              <Calendar className="h-5 w-5 text-[#243B6B]" />
              <span>আসন্ন পবিত্র মাহফিল ও জুলুস বিবরণী</span>
            </h2>

            <div className="space-y-5">
              <div className="flex items-start space-x-4">
                <div className="p-3 bg-[#EDE9E0] border border-[#E4DFD4] rounded-xl text-[#243B6B]">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs text-[#825D1D] font-semibold">নির্ধারিত তারিখ</h4>
                  <p className="text-[#17223B] text-sm sm:text-base font-bold mt-0.5">
                    {mahfilDetails.date}
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="p-3 bg-[#EDE9E0] border border-[#E4DFD4] rounded-xl text-[#243B6B]">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs text-[#825D1D] font-semibold">সময়সূচী</h4>
                  <p className="text-[#17223B] text-sm sm:text-base font-bold mt-0.5">
                    {mahfilDetails.time}
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="p-3 bg-[#EDE9E0] border border-[#E4DFD4] rounded-xl text-[#243B6B]">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs text-[#825D1D] font-semibold">মাহফিল ময়দান</h4>
                  <p className="text-[#17223B] text-sm sm:text-base font-bold mt-0.5">
                    {mahfilDetails.location}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-[#E4DFD4] flex items-center justify-between text-xs text-[#243B6B] font-medium">
            <span>সকল ধর্মপ্রাণ মুসলমানকে যথাসময়ে উপস্থিত হওয়ার জন্য বিনীত অনুরোধ রইল।</span>
          </div>
        </div>

        {/* Countdown Timer */}
        <div className="lg:col-span-5 bg-[#18243E] border border-[#A97D32]/40 text-[#F6F4EF] rounded-2xl p-6 sm:p-8 flex flex-col justify-center items-center text-center shadow-md relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#E2C27D]/5 rounded-full blur-2xl pointer-events-none"></div>
          
          <h3 className="text-[#E2C27D] font-bold text-lg mb-3 tracking-wide">
            জুলুস ও মাহফিলের বাকি সময়
          </h3>
          
          <div className="text-[#F6F4EF] text-xs md:text-sm font-semibold bg-[#10192B]/60 px-4 py-2.5 rounded-xl border border-[#E2C27D]/20 mb-6 w-full max-w-sm space-y-1.5">
            <div className="flex flex-col sm:flex-row items-center justify-center sm:space-x-1.5 text-[#F6F4EF]/90">
              <span>হিজরী তারিখ:</span>
              <span className="text-[#E2C27D] font-bold">{mahfilDetails.date.split('(')[0].trim()}</span>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center sm:space-x-1.5 border-t border-white/10 pt-1.5">
              <span>ইংরেজি তারিখ:</span>
              <span className="text-[#E2C27D] font-bold">{getEnglishDateInBangla(mahfilDetails.targetDate)}</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 w-full max-w-sm mb-6">
            <div className="bg-[#213152] border border-[#E2C27D]/20 p-3 sm:p-4 rounded-xl flex flex-col justify-center items-center">
              <span className="text-xl sm:text-3xl font-extrabold text-[#F6F4EF] font-mono tabular-nums">
                {toBanglaNum(timeLeft.days)}
              </span>
              <span className="text-[10px] sm:text-xs text-[#F6F4EF]/75 mt-1">দিন</span>
            </div>
            <div className="bg-[#213152] border border-[#E2C27D]/20 p-3 sm:p-4 rounded-xl flex flex-col justify-center items-center">
              <span className="text-xl sm:text-3xl font-extrabold text-[#F6F4EF] font-mono tabular-nums">
                {toBanglaNum(timeLeft.hours)}
              </span>
              <span className="text-[10px] sm:text-xs text-[#F6F4EF]/75 mt-1">ঘণ্টা</span>
            </div>
            <div className="bg-[#213152] border border-[#E2C27D]/20 p-3 sm:p-4 rounded-xl flex flex-col justify-center items-center">
              <span className="text-xl sm:text-3xl font-extrabold text-[#F6F4EF] font-mono tabular-nums">
                {toBanglaNum(timeLeft.minutes)}
              </span>
              <span className="text-[10px] sm:text-xs text-[#F6F4EF]/75 mt-1">মিনিট</span>
            </div>
            <div className="bg-[#213152] border border-[#E2C27D]/20 p-3 sm:p-4 rounded-xl flex flex-col justify-center items-center">
              <span className="text-xl sm:text-3xl font-extrabold text-[#E2C27D] font-mono tabular-nums">
                {toBanglaNum(timeLeft.seconds)}
              </span>
              <span className="text-[10px] sm:text-xs text-[#F6F4EF]/75 mt-1">সেকেন্ড</span>
            </div>
          </div>

          <p className="text-[#F6F4EF]/85 text-xs sm:text-sm leading-relaxed font-light">
            রাসূল সাল্লাল্লাহু আলাইহি ওয়া সাল্লাম এর শুভাগমনকে স্মরণ করে আকিদা রক্ষার্থে জুলুস উদযাপন করা আমাদের ঈমানী দায়িত্ব।
          </p>
        </div>
      </section>

      {/* Invited Scholars section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#CFC9BC] pb-3">
          <h2 className="text-xl sm:text-2xl font-bold text-[#17223B] flex items-center space-x-2.5">
            <Mic className="h-5 w-5 text-[#825D1D]" />
            <span>২০২৬ সালের দাওয়াতকৃত ওলামায়ে কেরাম ও মেহমানদের তালিকা</span>
          </h2>
          <span className="inline-flex items-center mt-2 sm:mt-0 text-xs font-semibold text-[#243B6B]">
            লাইভ আপডেটকৃত তালিকা
          </span>
        </div>

        {scholars.length === 0 ? (
          <div className="bg-white border border-dashed border-[#CFC9BC] p-8 text-center rounded-2xl text-[#646873] text-sm">
            আপাতত হুজুরদের তালিকা নির্ধারিত হচ্ছে। অতি শীঘ্রই আপডেট করা হবে ইনশাআল্লাহ।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {scholars.map((sch) => (
              <div key={sch.id} className="relative bg-white border border-[#E4DFD4] rounded-2xl p-5 hover:border-[#A97D32] hover:shadow-md transition duration-200 flex flex-col justify-between overflow-hidden group">
                <div className="space-y-3 relative z-10">
                  <div className="flex items-center justify-between border-b border-[#EDE9E0] pb-3">
                    <div className="flex items-center space-x-2.5">
                      <span className="h-8 w-8 bg-[#EDE9E0] rounded-lg border border-[#CFC9BC] flex items-center justify-center text-[#17223B] font-bold font-mono tabular-nums text-xs">
                        {toBanglaNum(sch.serialNo)}
                      </span>
                      <span className="text-xs font-bold text-[#825D1D]">
                        {sch.serialNo === 1 ? 'সভাপতিত্ব করবেন' : 
                         sch.serialNo === 2 ? 'প্রধান মেহমান' : 
                         sch.serialNo === 3 ? 'প্রধান বক্তা' : 
                         sch.serialNo === 4 ? 'উদ্বোধক' : 
                         sch.serialNo === 5 ? 'সংবর্ধেয় অতিথি' : 
                         'আমন্ত্রিত বক্তা'}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-extrabold text-[#17223B] tracking-tight group-hover:text-[#243B6B] transition duration-150 leading-snug">
                    {sch.name}
                  </h3>
                  <p className="text-[#2F343D]/85 text-xs font-medium leading-relaxed bg-[#F6F4EF] p-2.5 rounded-lg border border-[#E4DFD4]">
                    {sch.title}
                  </p>
                </div>

                {sch.topic && (
                  <div className="mt-4 pt-3 border-t border-[#E4DFD4] text-[11px] text-[#243B6B] font-semibold flex items-center space-x-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#825D1D] flex-shrink-0" />
                    <span className="text-[#646873] font-normal">আলোচনার বিষয়:</span>
                    <span className="italic text-[#17223B]">“{sch.topic}”</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2026 Mahfil Full Programs Schedule Section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#CFC9BC] pb-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#17223B] flex items-center space-x-2.5">
              <Clock className="h-5 w-5 text-[#825D1D]" />
              <span>২০২৬ সালের পবিত্র আজিমুশশান মাহফিলের পূর্ণাঙ্গ কর্মসূচি ও সময়সূচী</span>
            </h2>
            <p className="text-xs text-[#646873] mt-1">
              ১২ই রবিউল আউয়াল সকাল থেকে রাত পর্যন্ত অনুষ্ঠিতব্য সকল মোবারক কার্যক্রমের ধারাবাহিক সূচী
            </p>
          </div>
          <span className="inline-flex items-center mt-2 sm:mt-0 text-xs font-bold text-[#243B6B]">
            নির্ধারিত কার্যক্রম
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {((mahfilDetails.programs && mahfilDetails.programs.length > 0) ? mahfilDetails.programs : initial2026Programs).map((prog, idx) => (
            <div 
              key={prog.id || idx} 
              className="bg-white border border-[#E4DFD4] hover:border-[#A97D32] rounded-2xl p-5 shadow-xs hover:shadow-md transition duration-200 flex flex-col justify-between group relative overflow-hidden"
            >
              <div className="space-y-3 relative z-10">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-md bg-[#243B6B] text-white">
                    <Clock className="h-3 w-3 mr-1 text-[#E2C27D]" />
                    {prog.time}
                  </span>
                  <span className="text-[11px] font-bold text-[#825D1D] tabular-nums">
                    পর্ব {toBanglaNum(idx + 1)}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#17223B] group-hover:text-[#243B6B] transition leading-snug">
                  {prog.title}
                </h3>

                {prog.speaker && (
                  <div className="bg-[#F6F4EF] border border-[#E4DFD4] rounded-xl p-2.5 text-xs text-[#2F343D]">
                    <span className="font-bold text-[#243B6B] block text-[11px] mb-0.5">পরিচালনা / আলোচক:</span>
                    <span>{prog.speaker}</span>
                  </div>
                )}

                {prog.details && (
                  <p className="text-xs text-[#646873] leading-relaxed">
                    {prog.details}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Core Activities & Values Section */}
      <section className="space-y-6">
        <div className="text-center space-y-1">
          <h2 className="text-2xl font-bold text-[#17223B] flex items-center justify-center space-x-2">
            <Award className="h-6 w-6 text-[#825D1D]" />
            <span>আমাদের বার্ষিক ও নিয়মিত কার্যক্রম ও সেবাসমূহ</span>
          </h2>
          <p className="text-xs text-[#646873]">
            সোনারগাঁও পবিত্র ঈদে মিলাদুন্নবী (দঃ) উদযাপন পরিষদের সামাজিক, দ্বীনি ও কল্যাণমুখী উদ্যোগ
          </p>
        </div>

        {activities.length === 0 ? (
          <div className="bg-white border border-dashed border-[#CFC9BC] p-8 text-center rounded-2xl text-[#646873] text-sm">
            কোনো কার্যক্রম বা সেবা পাওয়া যায়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activities.map((act, idx) => {
              // Cycle through representative icons
              const icons = [<BookOpen className="h-5 w-5" />, <Heart className="h-5 w-5" />, <ShieldCheck className="h-5 w-5" />, <Users className="h-5 w-5" />];
              const icon = icons[idx % icons.length];
              
              return (
                <div key={act.id} className="bg-white border border-[#E4DFD4] rounded-2xl p-6 hover:border-[#A97D32] hover:shadow-md transition duration-200 group flex flex-col h-full justify-between">
                  <div>
                    <div className="h-11 w-11 bg-[#EDE9E0] rounded-xl flex items-center justify-center text-[#243B6B] mb-4 group-hover:bg-[#EDF1F8] transition duration-200 border border-[#E4DFD4]">
                      {icon}
                    </div>
                    <h3 className="text-lg font-bold text-[#17223B] mb-2">{act.title}</h3>
                    <p className="text-[#2F343D]/85 text-sm leading-relaxed">
                      {act.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
