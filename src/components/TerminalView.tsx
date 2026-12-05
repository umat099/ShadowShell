import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Terminal as TerminalIcon,
  Cpu,
  Lock,
  Unlock,
  CheckCircle2,
  Circle,
  AlertTriangle,
  WifiOff,
  Trash2,
} from 'lucide-react';
import { STORY_MISSIONS } from '../data/skillsAndMissions';
import { CORPORATE_SERVERS, CORPORATIONS } from '../data/worldData';
import {
  getAutocompleteSuggestions,
  getExploitPower,
  getPrompt,
} from '../engine/commandProcessor';
import { ActiveMiniGame, GameState } from '../types/game';
import { soundEngine } from '../utils/sound';

interface TerminalViewProps {
  state: GameState;
  username: string;
  onExecuteCommand: (cmd: string) => void;
  onMiniGameCellClick: (r: number, c: number) => void;
  onCancelMiniGame: () => void;
}

export function TerminalView({
  state,
  username,
  onExecuteCommand,
  onMiniGameCellClick,
  onCancelMiniGame,
}: TerminalViewProps) {
  const [inputValue, setInputValue] = useState('');
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const promptText = useMemo(() => {
    const base = getPrompt(state);
    if (!state.currentServerId && username) {
      return base.replace(/^ghost@/, `${username}@`);
    }
    return base;
  }, [state, username]);

  const activeServer = useMemo(
    () =>
      state.currentServerId
        ? CORPORATE_SERVERS.find((s) => s.id === state.currentServerId) || null
        : null,
    [state.currentServerId]
  );

  const inspectedServer = useMemo(() => {
    const id = state.currentServerId || state.focusedTargetId || 'aether-gate';
    return CORPORATE_SERVERS.find((s) => s.id === id) || CORPORATE_SERVERS[0];
  }, [state.currentServerId, state.focusedTargetId]);

  const inspectedState = state.serverStates[inspectedServer.id];
  const inspectedCorp = CORPORATIONS.find((c) => c.id === inspectedServer.corpId);

  const activeMission = STORY_MISSIONS[state.currentMissionIndex];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.terminalHistory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = inputValue;
    setInputValue('');
    setHistoryIdx(-1);
    setSuggestions([]);
    onExecuteCommand(cmd);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.commandHistory.length === 0) return;
      const nextIdx = Math.min(historyIdx + 1, state.commandHistory.length - 1);
      setHistoryIdx(nextIdx);
      setInputValue(state.commandHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setInputValue('');
      } else {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInputValue(state.commandHistory[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const matches = getAutocompleteSuggestions(inputValue, state);
      if (matches.length === 1) {
        const parts = inputValue.trimStart().split(/\s+/);
        if (parts.length <= 1 && !inputValue.endsWith(' ')) {
          setInputValue(matches[0] + ' ');
        } else {
          const base = inputValue.endsWith(' ')
            ? inputValue
            : parts.slice(0, -1).join(' ') + ' ';
          setInputValue(base + matches[0] + ' ');
        }
        setSuggestions([]);
      } else if (matches.length > 1) {
        setSuggestions(matches.slice(0, 8));
      }
    } else if (e.key.length === 1) {
      soundEngine.keyClick();
      if (suggestions.length > 0) setSuggestions([]);
    }
  };

  const quickCommands = useMemo(() => {
    if (!activeServer) {
      return [
        { label: 'help', cmd: 'help', autoRun: true },
        { label: 'netscan', cmd: 'netscan', autoRun: true },
        { label: `nmap ${inspectedServer.ip}`, cmd: `nmap ${inspectedServer.ip}`, autoRun: true },
        { label: `connect ${inspectedServer.ip}`, cmd: `connect ${inspectedServer.ip}`, autoRun: true },
        { label: 'proxy list', cmd: 'proxy list', autoRun: true },
        { label: 'spoof', cmd: 'spoof', autoRun: true },
        { label: 'sell all', cmd: 'sell all', autoRun: true },
      ];
    }
    const srvState = state.serverStates[activeServer.id];
    const items = [
      { label: 'nmap', cmd: `nmap ${activeServer.ip}`, autoRun: true },
    ];
    if (!srvState.firewallBypassed) {
      items.push({ label: 'bypass', cmd: 'bypass', autoRun: true });
    }
    if (!srvState.compromised) {
      const firstValidPort = activeServer.ports.find((p) => !p.isHoneypot && p.cve);
      if (firstValidPort) {
        items.push({
          label: `exploit ${firstValidPort.port}`,
          cmd: `exploit ${firstValidPort.port}`,
          autoRun: true,
        });
      }
      items.push({ label: 'bruteforce', cmd: 'bruteforce', autoRun: true });
    } else {
      items.push({ label: 'ls', cmd: 'ls', autoRun: true });
      items.push({ label: 'cd ..', cmd: 'cd ..', autoRun: true });
      items.push({ label: 'clear_logs', cmd: 'clear_logs', autoRun: true });
    }
    items.push({ label: 'disconnect', cmd: 'disconnect', autoRun: true });
    return items;
  }, [activeServer, inspectedServer.ip, state.serverStates]);

  const handleQuickClick = (cmd: string, autoRun: boolean) => {
    if (autoRun) {
      onExecuteCommand(cmd);
    } else {
      setInputValue(cmd);
    }
    inputRef.current?.focus();
  };

  const lineClass = (type: string) => {
    switch (type) {
      case 'success':
        return 'text-[var(--app-code-success)]';
      case 'warning':
        return 'text-[var(--app-code-warn)]';
      case 'error':
        return 'text-[var(--app-code-err)]';
      case 'system':
        return 'text-[var(--app-code-sys)]';
      case 'code':
        return 'text-[var(--app-text)] bg-[var(--app-bg)] border border-[var(--app-border)] rounded-md p-3 my-1 whitespace-pre-wrap';
      default:
        return 'text-[var(--app-text)] opacity-90';
    }
  };

  const renderMiniGame = (mg: ActiveMiniGame) => {
    const stepIndex = mg.selectedCoords.length;
    const expectRow = stepIndex % 2 === 0;
    const lastCoord = mg.selectedCoords[mg.selectedCoords.length - 1];
    const activeRow = stepIndex === 0 ? 0 : expectRow ? lastCoord.r : null;
    const activeCol = stepIndex === 0 ? null : !expectRow ? lastCoord.c : null;

    return (
      <div className="bg-[var(--app-surface)] border border-amber-500/50 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--app-code-warn)]">
            <Cpu className="w-4 h-4 shrink-0" />
            <span>
              {mg.type === 'firewall'
                ? `Обход Firewall Lv.${mg.difficulty}`
                : `Крипто-матрица Lv.${mg.difficulty}`}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelMiniGame}
            className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] px-2 py-1 rounded hover:bg-black/10 dark:hover:bg-white/5"
          >
            Отмена
          </button>
        </div>

        <p className="text-xs text-[var(--app-muted)] leading-relaxed">
          Соберите последовательность байтов. Первый выбор — в <strong className="text-[var(--app-text)]">1-й строке</strong>, далее чередуйте столбец и строку.
        </p>

        <div className="flex items-center justify-between bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-md px-3 py-2">
          <span className="text-xs text-[var(--app-muted)]">Сигнатура:</span>
          <div className="flex items-center gap-2 font-mono text-xs">
            {mg.targetSequence.map((hex, i) => {
              const matched = i < mg.selectedCoords.length;
              return (
                <span
                  key={`${hex}-${i}`}
                  className={`px-2 py-0.5 rounded border ${
                    matched
                      ? 'bg-[var(--app-accent-soft)] border-[var(--app-accent)] text-[var(--app-accent)]'
                      : i === stepIndex
                      ? 'bg-amber-500/20 border-amber-500/60 text-[var(--app-code-warn)]'
                      : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
                  }`}
                >
                  {hex}
                </span>
              );
            })}
          </div>
          <span className="text-xs font-mono text-[var(--app-muted)] tabular-nums">
            Попыток: {mg.attemptsLeft}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 font-mono">
          {mg.matrix.map((row, rIdx) =>
            row.map((val, cIdx) => {
              const alreadyPicked = mg.selectedCoords.some(
                (p) => p.r === rIdx && p.c === cIdx
              );
              const isAllowed =
                !alreadyPicked &&
                ((activeRow !== null && rIdx === activeRow) ||
                  (activeCol !== null && cIdx === activeCol));

              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  disabled={!isAllowed}
                  onClick={() => onMiniGameCellClick(rIdx, cIdx)}
                  className={`h-10 rounded text-xs font-semibold transition-colors ${
                    alreadyPicked
                      ? 'bg-[var(--app-accent-soft)] border border-[var(--app-accent)] text-[var(--app-accent)]'
                      : isAllowed
                      ? 'bg-[var(--app-surface-2)] border border-amber-500/50 text-[var(--app-text)] hover:bg-amber-500/20 cursor-pointer'
                      : 'bg-[var(--app-bg)] border border-[var(--app-border)] text-[var(--app-muted)] opacity-45 cursor-not-allowed'
                  }`}
                >
                  {val}
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Interactive Console (Left 8 cols) */}
      <section className="lg:col-span-8 bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-xl flex flex-col h-[calc(100vh-170px)] min-h-[540px] overflow-hidden">
        <div className="px-4 py-2.5 bg-[var(--app-surface)] border-b border-[var(--app-border)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs font-mono text-[var(--app-text)] truncate">
            <TerminalIcon className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
            <span className="truncate">
              {activeServer
                ? `SSH // ${activeServer.hostname} (${activeServer.ip})`
                : `Локальная консоль — ${username || 'ghost'}@shadow-os`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeServer && (
              <button
                type="button"
                onClick={() => onExecuteCommand('disconnect')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-[var(--app-code-warn)] bg-amber-500/10 border border-amber-500/30 rounded hover:bg-amber-500/20 transition-colors"
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span>Отключиться</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onExecuteCommand('clear')}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] rounded hover:bg-black/10 dark:hover:bg-white/5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Очистить</span>
            </button>
          </div>
        </div>

        {/* Scrollable Terminal Buffer */}
        <div
          ref={scrollRef}
          onClick={() => inputRef.current?.focus()}
          style={{ fontSize: 'var(--terminal-size)' }}
          className="flex-1 overflow-y-auto p-4 space-y-1.5 font-mono leading-relaxed cursor-text"
        >
          {state.terminalHistory.map((line) => (
            <div key={line.id} className={lineClass(line.type)}>
              {line.type === 'input' ? (
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[var(--app-accent)] font-semibold select-none">
                    {username && line.prompt?.startsWith('ghost@')
                      ? line.prompt.replace(/^ghost@/, `${username}@`)
                      : line.prompt}
                  </span>
                  <span className="text-[var(--app-text)]">{line.text}</span>
                </div>
              ) : (
                <div className="whitespace-pre-wrap break-words">{line.text}</div>
              )}
            </div>
          ))}
        </div>

        {suggestions.length > 0 && (
          <div className="px-4 py-1.5 bg-[var(--app-surface)] border-t border-[var(--app-border)] flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--app-text)]">
            <span className="text-[var(--app-muted)]">Варианты (Tab):</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  const parts = inputValue.trimStart().split(/\s+/);
                  if (parts.length <= 1 && !inputValue.endsWith(' ')) {
                    setInputValue(s + ' ');
                  } else {
                    const base = inputValue.endsWith(' ')
                      ? inputValue
                      : parts.slice(0, -1).join(' ') + ' ';
                    setInputValue(base + s + ' ');
                  }
                  setSuggestions([]);
                  inputRef.current?.focus();
                }}
                className="px-2 py-0.5 rounded bg-[var(--app-accent-soft)] text-[var(--app-accent)]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="px-4 py-2 bg-[var(--app-surface)] border-t border-[var(--app-border)] flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] text-[var(--app-muted)] whitespace-nowrap shrink-0">
            Быстрые команды:
          </span>
          {quickCommands.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => handleQuickClick(q.cmd, q.autoRun)}
              className="px-2.5 py-1 text-xs font-mono text-[var(--app-text)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded hover:border-[var(--app-accent)] hover:text-[var(--app-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              {q.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ fontSize: 'var(--terminal-size)' }}
          className="px-4 py-3 bg-[var(--app-bg)] border-t border-[var(--app-border)] flex items-center gap-2.5 font-mono"
        >
          <span className="text-[var(--app-accent)] font-semibold whitespace-nowrap shrink-0 select-none">
            {promptText}
          </span>
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Введите команду (Tab — автодополнение, ↑↓ — история)..."
            autoFocus
            spellCheck={false}
            autoComplete="off"
            className="flex-1 bg-transparent text-[var(--app-text)] placeholder:text-[var(--app-muted)] placeholder:opacity-60 focus:outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-sans font-medium bg-[var(--app-accent)] hover:opacity-90 text-white rounded-md transition-opacity whitespace-nowrap shrink-0"
          >
            Выполнить
          </button>
        </form>
      </section>

      {/* Right Column: Tactical Inspector & Active Mission (4 cols) */}
      <aside className="lg:col-span-4 space-y-4">
        {state.activeMiniGame && renderMiniGame(state.activeMiniGame)}

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[var(--app-muted)] truncate">
                {inspectedCorp?.name} · Tier {inspectedServer.securityLevel}
              </div>
              <h2 className="text-base font-semibold text-[var(--app-text)] truncate mt-0.5">
                {inspectedServer.hostname}
              </h2>
              <div className="text-xs font-mono text-[var(--app-muted)] tabular-nums mt-0.5">
                {inspectedServer.ip} · {inspectedServer.role}
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-1.5 text-xs font-medium">
              {inspectedState?.compromised ? (
                <span className="flex items-center gap-1 text-[var(--app-code-success)]">
                  <Unlock className="w-3.5 h-3.5" />
                  Взломан
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[var(--app-muted)]">
                  <Lock className="w-3.5 h-3.5" />
                  Защищён
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--app-border)] text-xs font-mono tabular-nums">
            <div>
              <div className="text-[var(--app-muted)]">Firewall</div>
              <div className={inspectedState?.firewallBypassed ? 'text-[var(--app-code-success)]' : 'text-[var(--app-code-warn)]'}>
                {inspectedState?.firewallBypassed
                  ? 'Обойдён'
                  : `Уровень ${inspectedServer.firewallLevel}`}
              </div>
            </div>
            <div>
              <div className="text-[var(--app-muted)]">Логи</div>
              <div className={inspectedState?.logsCleared ? 'text-[var(--app-code-success)]' : 'text-[var(--app-text)]'}>
                {inspectedState?.logsCleared ? 'Очищены' : 'Активны'}
              </div>
            </div>
            <div>
              <div className="text-[var(--app-muted)]">Exploit</div>
              <div className="text-[var(--app-text)]">Сила Lv.{getExploitPower(state)}</div>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--app-border)]">
            <div className="flex items-center justify-between text-xs text-[var(--app-muted)] mb-2">
              <span>Службы и уязвимые порты</span>
              {!inspectedState?.scanned && (
                <button
                  type="button"
                  onClick={() => onExecuteCommand(`nmap ${inspectedServer.ip}`)}
                  className="text-[var(--app-accent)] hover:underline"
                >
                  Сканировать
                </button>
              )}
            </div>

            {!inspectedState?.scanned ? (
              <div className="text-xs text-[var(--app-muted)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-md p-3">
                Порты не изучены. Выполните <code className="text-[var(--app-text)]">nmap {inspectedServer.ip}</code>.
              </div>
            ) : (
              <div className="space-y-1.5 font-mono text-xs">
                {inspectedServer.ports.map((p) => {
                  const hasAntiHoney = state.unlockedSkills.includes('recon_2');
                  const hasDeep = state.unlockedSkills.includes('recon_1');
                  const isExploited = inspectedState.exploitedPorts.includes(p.port);
                  return (
                    <div
                      key={p.port}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-md"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[var(--app-text)]">
                          <span className="tabular-nums font-semibold">
                            {p.port}/{p.protocol}
                          </span>
                          <span className="text-[var(--app-muted)]">{p.service}</span>
                          {p.isHoneypot && hasAntiHoney && (
                            <span className="text-[var(--app-code-err)] flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Ловушка
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--app-muted)] truncate">
                          {p.cve && !p.isHoneypot && (hasDeep || inspectedServer.securityLevel === 1)
                            ? `${p.cve} · Req Lv.${p.requiredExploitLevel}`
                            : p.version}
                        </div>
                      </div>
                      {activeServer?.id === inspectedServer.id &&
                        p.cve &&
                        !isExploited &&
                        inspectedState.firewallBypassed && (
                          <button
                            type="button"
                            onClick={() => onExecuteCommand(`exploit ${p.port}`)}
                            className="px-2 py-1 text-[11px] bg-[var(--app-accent-soft)] text-[var(--app-accent)] border border-[var(--app-accent)] rounded hover:opacity-80 shrink-0"
                          >
                            Взлом
                          </button>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {activeMission && (
          <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-[var(--app-accent)] font-medium">
                Этап {activeMission.stageNumber} из {STORY_MISSIONS.length}
              </div>
              <div className="text-xs font-mono text-[var(--app-code-warn)] tabular-nums">
                +{activeMission.rewardCredits} CR · +{activeMission.rewardXp} XP
              </div>
            </div>
            <h3 className="text-base font-semibold text-[var(--app-text)]">
              {activeMission.title}
            </h3>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              {activeMission.briefing}
            </p>
            <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
              {activeMission.objectives.map((obj) => {
                const done = state.completedActions.includes(obj.actionKey);
                return (
                  <div key={obj.id} className="flex items-start gap-2.5 text-xs">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--app-code-success)] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[var(--app-muted)] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <div className={done ? 'text-[var(--app-muted)] line-through' : 'text-[var(--app-text)]'}>
                        {obj.description}
                      </div>
                      {!done && (
                        <div className="text-[11px] text-[var(--app-muted)] font-mono">
                          {obj.hint}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
