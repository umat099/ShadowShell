import { User } from 'firebase/auth';
import { Volume2, VolumeX, ShieldAlert, ShieldCheck, Shield } from 'lucide-react';
import { STORY_MISSIONS } from '../data/skillsAndMissions';
import { getMaxProxies, getTraceMultiplier } from '../engine/commandProcessor';
import { GameState, PvpNode, WorkspaceTab } from '../types/game';

interface TopBarProps {
  state: GameState;
  user: User | null;
  username: string;
  myNode: PvpNode | null;
  isAdmin: boolean;
  onSelectTab: (tab: WorkspaceTab) => void;
  onPrimaryAction: () => void;
  onToggleSound: () => void;
}

export function TopBar({
  state,
  user,
  username,
  myNode,
  isAdmin,
  onSelectTab,
  onPrimaryAction,
  onToggleSound,
}: TopBarProps) {
  const activeMission = STORY_MISSIONS[state.currentMissionIndex];
  const maxProxies = getMaxProxies(state);
  const traceMult = getTraceMultiplier(state);

  const traceValue = Math.round(state.tracePercent);
  const traceStatus =
    traceValue >= 75 ? 'ТРЕВОГА' : traceValue >= 35 ? 'ПОИСК' : 'СКРЫТО';
  const traceColorClass =
    traceValue >= 75
      ? 'text-[var(--app-code-err)]'
      : traceValue >= 35
      ? 'text-[var(--app-code-warn)]'
      : 'text-[var(--app-code-success)]';
  const traceBarColor =
    traceValue >= 75
      ? 'bg-red-500'
      : traceValue >= 35
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const navItems: Array<{ id: WorkspaceTab; label: string; matchTabs: WorkspaceTab[] }> = [
    { id: 'terminal', label: 'Терминал', matchTabs: ['terminal'] },
    { id: 'missions', label: 'Кампания', matchTabs: ['missions', 'network'] },
    { id: 'pvp', label: 'PvP Арена', matchTabs: ['pvp'] },
    { id: 'shop', label: 'Магазин', matchTabs: ['shop', 'skills'] },
    { id: 'groups', label: 'Группы', matchTabs: ['groups'] },
  ];

  return (
    <div className="shrink-0 bg-[var(--app-surface)] border-b border-[var(--app-border)]">
      {/* Strict 3-zone Top Bar */}
      <header className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark only */}
        <button
          type="button"
          onClick={() => onSelectTab('terminal')}
          className="text-lg font-bold tracking-tight text-[var(--app-text)] hover:text-[var(--app-accent)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] rounded"
        >
          ShadowShell
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav className="flex items-center gap-6 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = item.matchTabs.includes(state.activeTab);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none ${
                  isActive
                    ? 'text-[var(--app-accent)]'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--app-accent)]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-xs font-medium text-white bg-[var(--app-accent)] hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
          >
            {user ? username : 'Войти'}
          </button>
        </div>
      </header>

      {/* Active Game HUD Strip */}
      <div className="bg-[var(--app-bg)] border-t border-[var(--app-border)]">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            <div className="text-[var(--app-text)]">
              <span className="text-[var(--app-muted)]">IP:</span>{' '}
              <span className="font-semibold">
                {myNode ? myNode.ipAddress : 'Локальный'}
              </span>
            </div>
            <span className="text-[var(--app-muted)] opacity-40" aria-hidden="true">/</span>
            <div className="text-[var(--app-text)]">
              <span className="text-[var(--app-muted)]">BTC:</span>{' '}
              <span className="font-semibold text-[var(--app-accent)]">
                {myNode ? myNode.btcBalance.toFixed(3) : '0.000'}
              </span>
            </div>
            <span className="text-[var(--app-muted)] opacity-40" aria-hidden="true">/</span>
            <div className="text-[var(--app-text)]">
              <span className="text-[var(--app-muted)]">Кредиты:</span>{' '}
              <span className="font-semibold text-[var(--app-code-warn)]">
                {state.stats.credits} CR
              </span>
            </div>
            <span className="text-[var(--app-muted)] opacity-40" aria-hidden="true">/</span>
            <div className="text-[var(--app-text)]">
              <span className="text-[var(--app-muted)]">Ур.{state.stats.level}:</span>{' '}
              <span className="font-semibold">
                {state.stats.availableSkillXp} XP
              </span>
            </div>
            <span className="text-[var(--app-muted)] opacity-40" aria-hidden="true">/</span>
            <div className="text-[var(--app-text)]">
              <span className="text-[var(--app-muted)]">Прокси:</span>{' '}
              <span className="font-semibold">
                {state.activeProxyIds.length}/{maxProxies} ({Math.round(traceMult * 100)}%)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('admin')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  state.activeTab === 'admin'
                    ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                    : 'bg-[var(--app-surface)] text-[var(--app-code-warn)] border-[var(--app-border)] hover:border-[var(--app-accent)]'
                }`}
              >
                Админка
              </button>
            )}

            {activeMission && (
              <button
                type="button"
                onClick={() => onSelectTab('missions')}
                className="hidden xl:flex items-center gap-2 text-[var(--app-text)] hover:text-[var(--app-accent)] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="text-[var(--app-muted)]">Контракт:</span>
                <span className="font-medium truncate max-w-[180px]">
                  {activeMission.stageNumber}/{STORY_MISSIONS.length} · {activeMission.title}
                </span>
              </button>
            )}

            {/* Trace Meter */}
            <div className="flex items-center gap-2 font-mono tabular-nums">
              {traceValue >= 75 ? (
                <ShieldAlert className="w-4 h-4 text-[var(--app-code-err)] shrink-0" />
              ) : traceValue >= 35 ? (
                <Shield className="w-4 h-4 text-[var(--app-code-warn)] shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[var(--app-code-success)] shrink-0" />
              )}
              <span className={`font-semibold whitespace-nowrap ${traceColorClass}`}>
                След: {traceValue}% · {traceStatus}
              </span>
              <div className="w-20 h-2 bg-[var(--app-surface)] rounded-sm overflow-hidden border border-[var(--app-border)]">
                <div
                  className={`h-full transition-all duration-150 ${traceBarColor}`}
                  style={{ width: `${Math.min(100, traceValue)}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              title={state.soundEnabled ? 'Выключить звук' : 'Включить звук'}
              aria-label={state.soundEnabled ? 'Выключить звук' : 'Включить звук'}
              className="p-1.5 text-[var(--app-muted)] hover:text-[var(--app-text)] rounded-md hover:bg-black/10 dark:hover:bg-white/5 transition-colors"
            >
              {state.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 opacity-50" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
