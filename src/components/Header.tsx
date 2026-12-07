import React from 'react';
import logo from '../assets/images/logo.jpg';
import { handleLogoError } from '../lib/logoConstants';
import { Home, Users, DollarSign, Building2, FileText, Send, ArrowLeft, Settings, LogOut } from 'lucide-react';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onBack?: () => void;
  isAdminLoggedIn: boolean;
  onLogout: () => void;
}

export const PRIMARY_NAV_ITEMS = [
  { id: 'home', label: 'হোম', mobileLabel: 'হোম', icon: Home },
  { id: 'committee', label: 'কমিটি', mobileLabel: 'কমিটি', icon: Users },
  { id: 'finance', label: 'আয়-ব্যয়', mobileLabel: 'আয়-ব্যয়', icon: DollarSign },
  { id: 'house-donations', label: 'বাড়ির তালিকা', mobileLabel: 'বাড়ি তালিকা', icon: Building2 },
  { id: 'report', label: 'রিপোর্ট', mobileLabel: 'রিপোর্ট', icon: FileText },
  { id: 'posting', label: 'পোস্টিং', mobileLabel: 'পোস্টিং', icon: Send }
];

export default function Header({ activeTab, setActiveTab, onBack, isAdminLoggedIn, onLogout }: HeaderProps) {
  const activeItem = PRIMARY_NAV_ITEMS.find((item) => item.id === activeTab);
  const mobilePageTitle = activeTab === 'admin' ? 'সি-প্যানেল' : activeItem?.label || 'হোম';

  return (
    <>
      <header id="app-header" className="sticky top-0 z-40 bg-[#F6F4EF]/95 backdrop-blur-md border-b border-[#CFC9BC] print:hidden">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14 md:h-16 items-center gap-2">
            {/* Left: Mobile Back Arrow + Logo & Brand */}
            <div className="flex items-center gap-2 min-w-0">
              {activeTab !== 'home' && (
                <button
                  id="mobile-back-btn"
                  type="button"
                  onClick={() => (onBack ? onBack() : setActiveTab('home'))}
                  className="md:hidden h-10 w-10 -ml-1 rounded-xl flex items-center justify-center text-[#17223B] hover:bg-[#EDE9E0] active:scale-95 transition cursor-pointer shrink-0"
                  aria-label="পিছনে যান"
                  title="পিছনে যান"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="flex items-center gap-2.5 cursor-pointer group text-left min-w-0"
              >
                <img
                  src={logo}
                  onError={handleLogoError}
                  alt="উদযাপন পরিষদ লোগো"
                  className="h-9 w-9 md:h-11 md:w-11 rounded-full border border-[#A97D32] object-cover bg-white shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-[#17223B] font-extrabold text-xs sm:text-sm md:text-base leading-tight truncate">
                    {activeTab === 'home' ? 'পবিত্র ঈদে মিলাদুন্নবী (দঃ)' : mobilePageTitle}
                  </span>
                  <span className="text-[#243B6B] font-semibold text-[10px] sm:text-xs leading-tight truncate">
                    সোনারগাঁও উদযাপন পরিষদ
                  </span>
                </div>
              </button>
            </div>

            {/* Desktop Navigation: Exact 6 Primary Menus */}
            <nav className="hidden md:flex items-center gap-1">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    id={`nav-btn-${item.id}`}
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#243B6B] text-white shadow-xs'
                        : 'text-[#2F343D] hover:text-[#17223B] hover:bg-[#EDE9E0]'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-[#E2C27D]' : 'text-[#243B6B]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                id="nav-btn-admin"
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`ml-1 p-2 rounded-xl transition cursor-pointer shrink-0 ${
                  activeTab === 'admin'
                    ? 'bg-[#A97D32] text-white'
                    : 'text-[#646873] hover:text-[#17223B] hover:bg-[#EDE9E0]'
                }`}
                title="সি-প্যানেল"
                aria-label="সি-প্যানেল"
              >
                <Settings className="h-4 w-4" />
              </button>

              {isAdminLoggedIn && (
                <button
                  id="logout-desktop-btn"
                  type="button"
                  onClick={onLogout}
                  className="ml-1 px-2.5 py-1.5 border border-[#9B2C2C]/30 text-[#9B2C2C] hover:bg-[#FEF2F2] rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  লগআউট
                </button>
              )}
            </nav>

            {/* Mobile Right Utility: Admin Panel / Logout */}
            <div className="md:hidden flex items-center gap-1.5 shrink-0">
              {isAdminLoggedIn && (
                <button
                  id="logout-mobile-topbar-btn"
                  type="button"
                  onClick={onLogout}
                  className="h-9 px-2.5 rounded-xl border border-[#9B2C2C]/30 text-[#9B2C2C] bg-white text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
                  title="লগআউট"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>লগআউট</span>
                </button>
              )}
              <button
                id="mobile-admin-btn"
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`h-9 w-9 rounded-xl flex items-center justify-center border transition cursor-pointer active:scale-95 ${
                  activeTab === 'admin'
                    ? 'bg-[#243B6B] text-[#E2C27D] border-[#243B6B]'
                    : 'bg-white text-[#243B6B] border-[#E4DFD4]'
                }`}
                aria-label="সি-প্যানেল"
                title="সি-প্যানেল"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar: Exact 6 Primary Menus */}
      <nav
        id="mobile-bottom-nav"
        aria-label="মোবাইল নেভিগেশন"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FDFCFA]/95 backdrop-blur-md border-t border-[#CFC9BC] shadow-[0_-4px_18px_rgba(16,25,43,0.08)] print:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-6 w-full max-w-md mx-auto">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                id={`bottom-nav-btn-${item.id}`}
                key={`bottom-${item.id}`}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[56px] py-1.5 px-0.5 transition-colors cursor-pointer active:scale-95 select-none ${
                  isActive ? 'text-[#243B6B]' : 'text-[#646873] hover:text-[#17223B]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#A97D32]" />
                )}
                <Icon className={`h-[18px] w-[18px] mb-0.5 shrink-0 ${isActive ? 'text-[#243B6B] stroke-[2.3]' : 'text-[#646873]'}`} />
                <span className={`text-[10px] leading-tight tracking-tight truncate max-w-full ${isActive ? 'font-extrabold text-[#17223B]' : 'font-semibold'}`}>
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
