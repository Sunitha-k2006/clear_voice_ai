import React, { useState } from 'react';
import { Mic2, History, Shield, LogOut, Settings, ChevronDown, User, UserRoundPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  onHistoryOpen: () => void;
  onSettingsOpen: () => void;
}

const Header: React.FC<HeaderProps> = ({ onHistoryOpen, onSettingsOpen }) => {
  const { user, logout, isLocalAccountMode } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const isLocalGuest = user?.id === 'local-development-user';
  const accountLabel = isLocalGuest ? 'Local guest mode' : isLocalAccountMode ? 'Local account' : 'Private';

  const createAnotherAccount = async () => {
    window.history.pushState({}, '', '/register');
    setMenuOpen(false);
    await logout();
  };

  const signOut = async () => {
    window.history.replaceState({}, '', '/');
    setMenuOpen(false);
    await logout();
  };

  return (
    <header className="bg-white border-b border-slate-100 sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
            <Mic2 size={16} className="text-white" />
          </div>
          <span className="font-bold text-slate-900 text-base">ClearVoice AI</span>
        </div>

        <div className="flex items-center gap-1">
          <div className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs border ${isLocalGuest || isLocalAccountMode ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-slate-500 bg-slate-50 border-slate-100'}`}>
            <Shield size={11} />
            <span>{accountLabel}</span>
          </div>

          <button
            onClick={onHistoryOpen}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <History size={15} />
            <span className="hidden sm:inline">History</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              <User size={15} />
              <span className="hidden sm:inline max-w-[120px] truncate">{user?.email}</span>
              <ChevronDown size={13} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-slate-100 rounded-xl shadow-lg py-1 z-50">
                <button
                  onClick={() => { onSettingsOpen(); setMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Settings size={14} />
                  Account settings
                </button>
                <div className="border-t border-slate-100 my-1" />
                <button
                  onClick={() => { void createAnotherAccount(); }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <UserRoundPlus size={14} />
                  Create another account
                </button>
                <button
                  onClick={() => { void signOut(); }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
      )}
    </header>
  );
};

export default Header;
