import React, { useState, useEffect } from 'react';
import {
  Download,
  X,
  Maximize2,
  Minimize2,
  WifiOff,
  Settings,
  Timer,
  Volume2,
  Volume1,
  VolumeX,
  Layers,
  Plus,
  LayoutGrid,
} from 'lucide-react';
import { ViewMode, WhiteboardPage } from '../types';
import { soundEffects, SoundMode } from '../services/audio';
import { SlidingTabs } from './ui/SlidingTabs';
import { MatrayanLogo } from './ui/MatrayanLogo';
import { OriginMenu } from './ui/OriginMenu';

interface WindowsTitleBarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onToggleClassroomTools: () => void;
  isClassroomToolsOpen: boolean;
  activeDocName: string;
  soundMode: SoundMode;
  onSoundModeChange: (mode: SoundMode) => void;
  pages: WhiteboardPage[];
  currentPageIndex: number;
  onSelectPage: (index: number) => void;
  onAddPage: () => void;
  onOpenPagesGrid: () => void;
  onTogglePagesSidebar: () => void;
  isPagesSidebarOpen: boolean;
  onSecretUnlock?: () => void;
}

const NAV_ITEMS: { id: Exclude<ViewMode, 'settings' | 'secret-player'>; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'whiteboard', label: 'Board' },
  { id: 'nctb', label: 'Books' },
  { id: 'pdf', label: 'PDF' },
  { id: 'pptx', label: 'Slides' },
  { id: 'lab', label: '3D Lab' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'split', label: 'Split' },
];

export const WindowsTitleBar: React.FC<WindowsTitleBarProps> = ({
  viewMode,
  onViewModeChange,
  onToggleClassroomTools,
  isClassroomToolsOpen,
  soundMode,
  onSoundModeChange,
  pages,
  currentPageIndex,
  onSelectPage,
  onAddPage,
  onOpenPagesGrid,
  onTogglePagesSidebar,
  isPagesSidebarOpen,
  onSecretUnlock,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showPagesMenu, setShowPagesMenu] = useState(false);
  const pagesBtnRef = React.useRef<HTMLButtonElement>(null);
  const secretTapRef = React.useRef<{ count: number; lastTime: number }>({ count: 0, lastTime: 0 });

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);

    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const toggleFullscreen = () => {
    soundEffects.playClick(600);
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    soundEffects.playClick(660);
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  const cycleSoundMode = () => {
    const next: SoundMode = soundMode === 'on' ? 'half' : soundMode === 'half' ? 'off' : 'on';
    onSoundModeChange(next);
    if (next !== 'off') {
      // Play feedback at the newly selected volume
      soundEffects.playToggle(next === 'on');
    }
  };

  const activeNavValue: Exclude<ViewMode, 'settings' | 'secret-player'> =
    viewMode === 'settings' || viewMode === 'secret-player' ? 'home' : viewMode;

  const handleLogoClick = () => {
    const now = Date.now();
    const state = secretTapRef.current;
    if (now - state.lastTime < 650) {
      state.count += 1;
    } else {
      state.count = 1;
    }
    state.lastTime = now;

    if (state.count >= 5) {
      state.count = 0;
      onSecretUnlock?.();
      return;
    }

    soundEffects.playClick(640);
    onViewModeChange('home');
  };

  return (
    <header className="h-12 bg-white border-b border-neutral-200 text-neutral-800 flex items-center justify-between gap-4 px-3.5 select-none z-40 shrink-0">
      {/* Brand Zone */}
      <button
        type="button"
        onClick={handleLogoClick}
        className="flex items-center gap-2 text-sm font-extrabold tracking-tight text-neutral-900 hover:opacity-80 transition whitespace-nowrap shrink-0 cursor-pointer"
        title="MATRAYAN BOARD Home"
      >
        <MatrayanLogo className="w-6 h-6 shrink-0" />
        <span>MATRAYAN BOARD</span>
      </button>

      {/* Primary Navigation — 04. Tab Pill Glide */}
      <nav className="overflow-x-auto no-scrollbar max-w-full">
        {viewMode === 'settings' ? (
          <div className="inline-flex items-center gap-0.5 bg-neutral-100 border border-neutral-200 p-0.5 rounded-lg">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEffects.playTabGlide();
                  onViewModeChange(item.id);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium text-neutral-600 hover:text-neutral-900 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : (
          <SlidingTabs
            items={NAV_ITEMS}
            value={activeNavValue}
            onChange={(next) => onViewModeChange(next)}
          />
        )}
      </nav>

      {/* Right Utility Actions */}
      <div className="flex items-center gap-1 shrink-0">
        {!isOnline && (
          <span
            className="flex items-center gap-1 px-2 text-xs text-neutral-500"
            title="Offline"
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Offline</span>
          </span>
        )}

        {/* Board Page Switcher Shortcut in Taskbar (07. Origin-Aware Menu) */}
        <button
          ref={pagesBtnRef}
          type="button"
          onClick={() => setShowPagesMenu((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap cursor-pointer tabular-nums ${
            showPagesMenu
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 border border-neutral-200'
          }`}
          title="Switch Board Page"
          aria-expanded={showPagesMenu}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>
            {currentPageIndex + 1}/{pages.length}
          </span>
        </button>

        <OriginMenu
          isOpen={showPagesMenu}
          onClose={() => setShowPagesMenu(false)}
          triggerRef={pagesBtnRef}
          width={220}
          placement="bottom"
          className="p-1.5 flex flex-col gap-1"
        >
          <div className="max-h-60 overflow-y-auto flex flex-col gap-0.5">
            {pages.map((p, idx) => {
              const active = idx === currentPageIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectPage(idx);
                    if (viewMode !== 'whiteboard' && viewMode !== 'split') {
                      onViewModeChange('whiteboard');
                    }
                    setShowPagesMenu(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <span className="truncate">
                    {idx + 1}. {p.title}
                  </span>
                  {active && <span className="text-[10px] opacity-75 shrink-0">Active</span>}
                </button>
              );
            })}
          </div>
          <div className="pt-1 mt-0.5 border-t border-neutral-200 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => {
                onAddPage();
                if (viewMode !== 'whiteboard' && viewMode !== 'split') {
                  onViewModeChange('whiteboard');
                }
                setShowPagesMenu(false);
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-medium cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenPagesGrid();
                setShowPagesMenu(false);
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-neutral-800 text-[11px] font-medium cursor-pointer"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Grid</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick(600);
              if (viewMode !== 'whiteboard') {
                onViewModeChange('whiteboard');
              }
              onTogglePagesSidebar();
              setShowPagesMenu(false);
            }}
            className="w-full px-2 py-1 rounded-lg hover:bg-neutral-100 text-[11px] text-neutral-600 text-center transition cursor-pointer"
          >
            {isPagesSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          </button>
        </OriginMenu>

        <button
          type="button"
          onClick={cycleSoundMode}
          className="flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition whitespace-nowrap cursor-pointer"
          title={`Sound Effects: ${
            soundMode === 'on' ? 'On (100%)' : soundMode === 'half' ? 'Half (50%)' : 'Off'
          } — Click to switch`}
        >
          {soundMode === 'on' ? (
            <Volume2 className="w-3.5 h-3.5" />
          ) : soundMode === 'half' ? (
            <Volume1 className="w-3.5 h-3.5" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-neutral-400" />
          )}
          <span className="hidden lg:inline capitalize">
            {soundMode === 'on' ? 'SFX' : soundMode === 'half' ? 'Half' : 'Mute'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEffects.playMenuOpen(!isClassroomToolsOpen);
            onToggleClassroomTools();
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap cursor-pointer ${
            isClassroomToolsOpen
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
          title="Classroom Tools"
        >
          <Timer className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tools</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEffects.playClick(620);
            onViewModeChange('settings');
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap cursor-pointer ${
            viewMode === 'settings'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
          title="Settings & Book Uploads"
        >
          <Settings className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Settings</span>
        </button>

        {!isInstalled && deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-neutral-300 text-neutral-800 hover:bg-neutral-100 transition whitespace-nowrap cursor-pointer"
            title="Install App"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Install</span>
          </button>
        )}

        <div className="flex items-center ml-1 pl-1 border-l border-neutral-200">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-8 h-8 flex items-center justify-center rounded-md text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          {viewMode !== 'home' && (
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(500);
                onViewModeChange('home');
              }}
              className="w-8 h-8 flex items-center justify-center rounded-md text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition cursor-pointer"
              title="Back to Home"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
