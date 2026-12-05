import { User } from 'firebase/auth';
import { Terminal, ShieldAlert, Trophy, RotateCcw, Play, LogIn } from 'lucide-react';
import { STORY_MISSIONS } from '../data/skillsAndMissions';
import { GameState } from '../types/game';

interface TitleScreenProps {
  hasSavedGame: boolean;
  user: User | null;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenAuth: () => void;
}

export function TitleScreen({
  hasSavedGame,
  user,
  onStartNew,
  onContinue,
  onOpenAuth,
}: TitleScreenProps) {
  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex flex-col justify-center px-6 py-12">
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <div className="space-y-4">
          <div className="text-xs font-mono text-[var(--app-accent)]">
            Операционная среда ShadowShell · Кампания из 8 этапов
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--app-text)] text-balance">
            ShadowShell: Протокол «Затмение»
          </h1>
          <p className="text-base text-[var(--app-muted)] max-w-2xl leading-relaxed">
            Реалистичный симулятор взлома корпоративных инфраструктур. Сканируйте порты через консоль, обходите многоуровневые брандмауэры, расшифровывайте секретные архивы и распутайте заговор пяти мировых корпораций, не допустив захвата по цифровому следу.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {hasSavedGame && (
            <button
              type="button"
              onClick={onContinue}
              className="px-6 py-3 text-sm font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>Продолжить операцию</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartNew}
            className={`px-6 py-3 text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
              hasSavedGame
                ? 'bg-[var(--app-surface)] hover:border-[var(--app-accent)] text-[var(--app-text)] border border-[var(--app-border)]'
                : 'bg-[var(--app-accent)] hover:opacity-90 text-white'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>{hasSavedGame ? 'Начать заново' : 'Начать игру'}</span>
          </button>
          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-3 text-sm font-medium bg-[var(--app-surface)] border border-[var(--app-border)] hover:border-[var(--app-accent)] text-[var(--app-text)] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 text-[var(--app-accent)]" />
              <span>Войти (Google / +380 / Пароль)</span>
            </button>
          ) : (
            <span className="text-xs font-mono text-[var(--app-accent)]">
              Аккаунт: {user.displayName || user.email || user.phoneNumber}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-[var(--app-border)]">
          <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--app-text)]">
              1. Реалистичная консоль
            </h2>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              Полноценный bash-интерпретатор с автодополнением по Tab, историей команд, nmap-сканированием, эксплойтами CVE и виртуальной файловой системой на каждом сервере.
            </p>
          </div>
          <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--app-text)]">
              2. Сети 5 корпораций
            </h2>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              14 серверов от логистических шлюзов Aether до банковского ядра Helios, промышленных контроллеров Kurogane SCADA и квантового бастиона Obsidian Core.
            </p>
          </div>
          <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--app-text)]">
              3. Профиль и кастомизация
            </h2>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              Авторизация через Google, телефон +380 или пароль, облачное сохранение прогресса, настройка тем, шрифтов, размеров и акцентных цветов.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  state: GameState;
  onPayBail: () => void;
  onRestart: () => void;
}

export function GameOverModal({ state, onPayBail, onRestart }: GameOverModalProps) {
  const bailCost = Math.max(150, Math.round(state.stats.credits * 0.35));
  const canAffordBail = state.stats.credits >= bailCost;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-[var(--app-surface)] border border-red-500/40 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-3 text-red-400">
          <ShieldAlert className="w-6 h-6 shrink-0" />
          <h2 className="text-xl font-bold text-[var(--app-text)]">
            Трассировка завершена (След 100%)
          </h2>
        </div>

        <p className="text-sm text-[var(--app-muted)] leading-relaxed">
          Служба безопасности корпорации отследила ваш узел до физического сегмента. Соединение экстренно сброшено, но вы можете экстренно сменить инфраструктуру через резервный канал или начать операцию с чистого листа.
        </p>

        <div className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
          <div>
            <span className="text-[var(--app-muted)]">Взломано серверов:</span>{' '}
            <span className="text-[var(--app-text)]">{state.stats.serversHacked}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)]">Этап кампании:</span>{' '}
            <span className="text-[var(--app-text)]">
              {state.currentMissionIndex + 1}/{STORY_MISSIONS.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {canAffordBail && (
            <button
              type="button"
              onClick={onPayBail}
              className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              Экстренный откат (-{bailCost} CR)
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Начать заново</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  state: GameState;
  onContinueFreeplay: () => void;
  onRestart: () => void;
}

export function VictoryModal({ state, onContinueFreeplay, onRestart }: VictoryModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-[var(--app-surface)] border border-[var(--app-accent)] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-3 text-[var(--app-accent)]">
          <Trophy className="w-6 h-6 shrink-0" />
          <h2 className="text-xl font-bold text-[var(--app-text)]">
            Операция «Затмение» завершена
          </h2>
        </div>

        <p className="text-sm text-[var(--app-muted)] leading-relaxed">
          Архив <code className="text-[var(--app-accent)]">eclipse_core.enc</code> расшифрован и опубликован на 48 независимых зеркалах. Консорциум Obsidian Core раскрыт, а автономные цепи Kurogane и Vanguard парализованы.
        </p>

        <div className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
          <div>
            <span className="text-[var(--app-muted)]">Уровень хакера:</span>{' '}
            <span className="text-[var(--app-accent)]">{state.stats.level}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)]">Взломано серверов:</span>{' '}
            <span className="text-[var(--app-text)]">{state.stats.serversHacked}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)]">Скачано файлов:</span>{' '}
            <span className="text-[var(--app-text)]">{state.stats.filesExfiltrated}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)]">Уходов от слежки:</span>{' '}
            <span className="text-[var(--app-text)]">{state.stats.tracesEvaded}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onContinueFreeplay}
            className="px-4 py-2 text-xs font-semibold bg-[var(--app-surface-2)] hover:opacity-90 text-[var(--app-text)] border border-[var(--app-border)] rounded-lg transition-opacity whitespace-nowrap"
          >
            Свободная игра
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="px-4 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Играть снова</span>
          </button>
        </div>
      </div>
    </div>
  );
}
