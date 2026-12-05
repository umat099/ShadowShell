import { CheckCircle2, Circle, Lock, FileSpreadsheet, Coins } from 'lucide-react';
import { SIDE_CONTRACTS, STORY_MISSIONS } from '../data/skillsAndMissions';
import { CORPORATIONS } from '../data/worldData';
import { GameState } from '../types/game';

interface MissionsViewProps {
  state: GameState;
  onSellAllLoot: () => void;
  onGoToTerminal: () => void;
}

export function MissionsView({ state, onSellAllLoot, onGoToTerminal }: MissionsViewProps) {
  const unsoldLoot = state.lootInventory.filter((l) => !l.sold && l.valueCredits > 0);
  const bonusMult = state.unlockedSkills.includes('crypto_4') ? 1.4 : 1.0;
  const totalLootValue = Math.round(
    unsoldLoot.reduce((sum, item) => sum + item.valueCredits, 0) * bonusMult
  );

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
              Сюжетная операция «Протокол Затмение»
            </h1>
            <p className="text-sm text-[var(--app-muted)] mt-1">
              8 связанных этапов расследования — от перехвата груза до взлома центрального ядра.
            </p>
          </div>
          <div className="text-xs font-mono text-[var(--app-muted)] tabular-nums">
            Прогресс: {state.currentMissionIndex} / {STORY_MISSIONS.length}
          </div>
        </div>

        <div className="space-y-4">
          {STORY_MISSIONS.map((mission, idx) => {
            const isCompleted =
              idx < state.currentMissionIndex ||
              (idx === STORY_MISSIONS.length - 1 &&
                mission.objectives.every((o) => state.completedActions.includes(o.actionKey)));
            const isActive = idx === state.currentMissionIndex && !isCompleted;
            const isLocked = idx > state.currentMissionIndex;
            const corp = CORPORATIONS.find((c) => c.id === mission.corpId);

            return (
              <div
                key={mission.id}
                className={`bg-[var(--app-surface)] border rounded-xl p-5 transition-colors ${
                  isActive
                    ? 'border-[var(--app-accent)]'
                    : isCompleted
                    ? 'border-[var(--app-border)] opacity-85'
                    : 'border-[var(--app-border)] opacity-60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-[var(--app-muted)] flex flex-wrap items-center gap-2">
                      <span className="font-mono">Этап {mission.stageNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{corp?.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>Заказчик: {mission.client}</span>
                    </div>
                    <h2 className="text-base font-semibold text-[var(--app-text)] flex items-center gap-2">
                      {isCompleted && <CheckCircle2 className="w-4 h-4 text-[var(--app-code-success)] shrink-0" />}
                      {isLocked && <Lock className="w-4 h-4 text-[var(--app-muted)] shrink-0" />}
                      <span>{mission.title}</span>
                    </h2>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-right">
                    <div className="text-[var(--app-code-warn)]">+{mission.rewardCredits} CR</div>
                    <div className="text-[var(--app-accent)]">+{mission.rewardXp} XP</div>
                  </div>
                </div>

                {!isLocked && (
                  <>
                    <p className="text-sm text-[var(--app-text)] opacity-90 mt-3 leading-relaxed">
                      {mission.briefing}
                    </p>
                    <div className="mt-4 pt-3 border-t border-[var(--app-border)] space-y-2">
                      {mission.objectives.map((obj) => {
                        const done = state.completedActions.includes(obj.actionKey);
                        return (
                          <div key={obj.id} className="flex items-start gap-2.5 text-xs">
                            {done ? (
                              <CheckCircle2 className="w-4 h-4 text-[var(--app-code-success)] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-[var(--app-muted)] shrink-0 mt-0.5" />
                            )}
                            <div>
                              <div className={done ? 'text-[var(--app-muted)] line-through' : 'text-[var(--app-text)]'}>
                                {obj.description}
                              </div>
                              {!done && isActive && (
                                <div className="text-[11px] font-mono text-[var(--app-muted)] mt-0.5">
                                  {obj.hint}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {isActive && (
                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={onGoToTerminal}
                          className="px-4 py-2 text-xs font-medium bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity whitespace-nowrap"
                        >
                          Перейти в терминал
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--app-text)] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[var(--app-accent)]" />
              <span>Хранилище ~/loot</span>
            </h2>
            <span className="text-xs font-mono text-[var(--app-muted)] tabular-nums">
              {state.lootInventory.length} файл(ов)
            </span>
          </div>

          <p className="text-xs text-[var(--app-muted)] leading-relaxed">
            Скачанные корпоративные базы и ключи можно продать брокерам даркнета.
            {bonusMult > 1 && ' Активен бонус «Брокер даркнета» (+40%).'}
          </p>

          {state.lootInventory.length === 0 ? (
            <div className="text-xs text-[var(--app-muted)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3">
              Пока нет выгруженных файлов. Используйте <code className="text-[var(--app-text)]">download &lt;файл&gt;</code> на сервере.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {state.lootInventory.map((item) => (
                <div
                  key={`${item.serverId}-${item.filePath}`}
                  className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-medium text-[var(--app-text)] truncate">
                      {item.fileName}
                    </div>
                    <div className="text-[11px] text-[var(--app-muted)] truncate">
                      {item.serverHostname}
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums shrink-0">
                    {item.valueCredits === 0 ? (
                      <span className="text-[var(--app-muted)]">Улика</span>
                    ) : item.sold ? (
                      <span className="text-[var(--app-muted)]">Продано</span>
                    ) : (
                      <span className="text-[var(--app-code-warn)]">{Math.round(item.valueCredits * bonusMult)} CR</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {unsoldLoot.length > 0 && (
            <button
              type="button"
              onClick={onSellAllLoot}
              className="w-full py-2 px-4 text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Coins className="w-4 h-4" />
              <span>Продать всё за {totalLootValue} CR</span>
            </button>
          )}
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--app-text)]">
            Побочные заказы
          </h2>
          <div className="space-y-3">
            {SIDE_CONTRACTS.map((sc) => {
              const done = state.completedSideContracts.includes(sc.id);
              const corp = CORPORATIONS.find((c) => c.id === sc.corpId);
              return (
                <div
                  key={sc.id}
                  className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[var(--app-muted)]">
                        {corp?.name} · Сложность {sc.difficulty}
                      </div>
                      <div className="text-sm font-medium text-[var(--app-text)] flex items-center gap-1.5 mt-0.5">
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--app-code-success)] shrink-0" />}
                        <span>{sc.title}</span>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] tabular-nums shrink-0">
                      <div className="text-[var(--app-code-warn)]">+{sc.rewardCredits} CR</div>
                      <div className="text-[var(--app-accent)]">+{sc.rewardXp} XP</div>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">{sc.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
