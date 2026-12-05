import React from 'react';
import { CheckCircle2, Lock, Cpu, Shield, Search, KeyRound, Globe } from 'lucide-react';
import { HARDWARE_UPGRADES, SKILL_NODES } from '../data/skillsAndMissions';
import { PROXY_NODES } from '../data/worldData';
import { getMaxProxies } from '../engine/commandProcessor';
import { GameState, SkillBranch } from '../types/game';

interface SkillsAndMarketViewProps {
  state: GameState;
  onUnlockSkill: (skillId: string) => void;
  onBuyHardware: (hwId: string) => void;
  onBuyProxy: (proxyId: string) => void;
  onToggleProxyActive: (proxyId: string) => void;
}

const BRANCH_META: Record<
  SkillBranch,
  { title: string; subtitle: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  recon: {
    title: 'Разведка и анализ',
    subtitle: 'Обнаружение уязвимостей, ловушек и топологии сетей',
    Icon: Search,
  },
  exploit: {
    title: 'Эксплуатация и взлом',
    subtitle: 'Пробитие высоких уровней защиты и обход Firewall',
    Icon: Cpu,
  },
  crypto: {
    title: 'Криптография и данные',
    subtitle: 'Дешифровка секретных архивов и монетизация сливов',
    Icon: KeyRound,
  },
  stealth: {
    title: 'Скрытность и маршрутизация',
    subtitle: 'Цепочки прокси, зачистка логов и защита от захвата',
    Icon: Shield,
  },
};

export function SkillsAndMarketView({
  state,
  onUnlockSkill,
  onBuyHardware,
  onBuyProxy,
  onToggleProxyActive,
}: SkillsAndMarketViewProps) {
  const branches: SkillBranch[] = ['recon', 'exploit', 'crypto', 'stealth'];
  const maxProxies = getMaxProxies(state);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
            Прокачка навыков и чёрный рынок
          </h1>
          <p className="text-sm text-[var(--app-muted)] mt-1">
            Тратьте очки навыков (XP) на развитие 4 веток и покупайте оборудование за кредиты (CR).
          </p>
        </div>
        <div className="flex items-center gap-6 font-mono text-sm tabular-nums">
          <div>
            <span className="text-[var(--app-muted)]">Доступно XP:</span>{' '}
            <span className="text-[var(--app-accent)] font-semibold">
              {state.stats.availableSkillXp}
            </span>
          </div>
          <div>
            <span className="text-[var(--app-muted)]">Баланс:</span>{' '}
            <span className="text-[var(--app-code-warn)] font-semibold">{state.stats.credits} CR</span>
          </div>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {branches.map((branch) => {
          const meta = BRANCH_META[branch];
          const Icon = meta.Icon;
          const nodes = SKILL_NODES.filter((n) => n.branch === branch).sort(
            (a, b) => a.tier - b.tier
          );

          return (
            <div
              key={branch}
              className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4 flex flex-col gap-3.5"
            >
              <div className="pb-3 border-b border-[var(--app-border)]">
                <div className="flex items-center gap-2 text-[var(--app-text)] font-semibold text-base">
                  <Icon className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                  <span>{meta.title}</span>
                </div>
                <p className="text-xs text-[var(--app-muted)] mt-1">{meta.subtitle}</p>
              </div>

              <div className="space-y-3">
                {nodes.map((node) => {
                  const unlocked = state.unlockedSkills.includes(node.id);
                  const reqMet = !node.requires || state.unlockedSkills.includes(node.requires);
                  const canAfford = state.stats.availableSkillXp >= node.costXp;
                  const available = !unlocked && reqMet && canAfford;

                  return (
                    <div
                      key={node.id}
                      className={`p-3.5 rounded-lg border transition-colors ${
                        unlocked
                          ? 'bg-[var(--app-accent-soft)] border-[var(--app-accent)]'
                          : reqMet
                          ? 'bg-[var(--app-surface-2)] border-[var(--app-border)]'
                          : 'bg-[var(--app-bg)] border-[var(--app-border)] opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[11px] font-mono text-[var(--app-muted)]">
                          Уровень {node.tier}
                        </div>
                        <div className="text-xs font-mono tabular-nums">
                          {unlocked ? (
                            <span className="text-[var(--app-accent)] flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Изучен
                            </span>
                          ) : (
                            <span className={canAfford && reqMet ? 'text-[var(--app-accent)]' : 'text-[var(--app-muted)]'}>
                              {node.costXp} XP
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="text-sm font-semibold text-[var(--app-text)] mt-1">
                        {node.name}
                      </h3>
                      <p className="text-xs text-[var(--app-muted)] mt-1 leading-relaxed">
                        {node.description}
                      </p>
                      <div className="text-[11px] font-mono text-[var(--app-code-sys)] mt-2">
                        {node.effectLabel}
                      </div>

                      {!unlocked && (
                        <button
                          type="button"
                          disabled={!available}
                          onClick={() => onUnlockSkill(node.id)}
                          className={`mt-3 w-full py-1.5 px-3 text-xs font-medium rounded-md transition-opacity flex items-center justify-center gap-1.5 ${
                            available
                              ? 'bg-[var(--app-accent)] hover:opacity-90 text-white cursor-pointer'
                              : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
                          }`}
                        >
                          {!reqMet && <Lock className="w-3.5 h-3.5" />}
                          <span>
                            {!reqMet
                              ? 'Требуется предыдущий уровень'
                              : canAfford
                              ? `Изучить (${node.costXp} XP)`
                              : `Недостаточно XP`}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--app-text)]">
              Модернизация оборудования
            </h2>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              Постоянные аппаратные модули для ускорения взлома и защиты от слежки.
            </p>
          </div>

          <div className="space-y-3">
            {HARDWARE_UPGRADES.map((hw) => {
              const owned = state.purchasedHardware.includes(hw.id);
              const reqMet = !hw.requiresId || state.purchasedHardware.includes(hw.requiresId);
              const canAfford = state.stats.credits >= hw.costCredits;
              return (
                <div
                  key={hw.id}
                  className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-md">
                    <div className="text-sm font-semibold text-[var(--app-text)]">{hw.name}</div>
                    <p className="text-xs text-[var(--app-muted)]">{hw.description}</p>
                    <div className="text-[11px] font-mono text-[var(--app-accent)]">{hw.effectLabel}</div>
                  </div>
                  <div className="shrink-0">
                    {owned ? (
                      <span className="text-xs font-medium text-[var(--app-accent)] flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        Установлено
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!reqMet || !canAfford}
                        onClick={() => onBuyHardware(hw.id)}
                        className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          reqMet && canAfford
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
                        }`}
                      >
                        {!reqMet ? 'Нужен предыдущий модуль' : `Купить · ${hw.costCredits} CR`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--app-text)] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[var(--app-accent)]" />
                <span>Анонимные прокси-узлы</span>
              </h2>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                Маршрутизируйте трафик через цепочку серверов, чтобы замедлить IDS корпораций.
              </p>
            </div>
            <div className="text-xs font-mono text-[var(--app-text)] tabular-nums shrink-0">
              Цепочка: {state.activeProxyIds.length}/{maxProxies}
            </div>
          </div>

          <div className="space-y-3">
            {PROXY_NODES.map((proxy) => {
              const unlocked = state.unlockedProxies.includes(proxy.id);
              const active = state.activeProxyIds.includes(proxy.id);
              const canAfford = state.stats.credits >= proxy.unlockCost;
              const canActivate = unlocked && (active || state.activeProxyIds.length < maxProxies);

              return (
                <div
                  key={proxy.id}
                  className={`bg-[var(--app-surface-2)] border rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 ${
                    active ? 'border-[var(--app-accent)]' : 'border-[var(--app-border)]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[var(--app-text)]">
                      {proxy.name} <span className="text-[var(--app-muted)] font-normal">· {proxy.location}</span>
                    </div>
                    <div className="text-xs font-mono text-[var(--app-muted)] tabular-nums">
                      {proxy.ip} · Замедление следа -{Math.round(proxy.traceReduction * 100)}%
                    </div>
                  </div>

                  <div className="shrink-0">
                    {!unlocked ? (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyProxy(proxy.id)}
                        className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
                        }`}
                      >
                        Арендовать · {proxy.unlockCost} CR
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canActivate}
                        onClick={() => onToggleProxyActive(proxy.id)}
                        className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--app-accent-soft)] text-[var(--app-accent)] border border-[var(--app-accent)]'
                            : canActivate
                            ? 'bg-[var(--app-surface)] text-[var(--app-text)] border border-[var(--app-border)] hover:border-[var(--app-accent)]'
                            : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
                        }`}
                      >
                        {active ? 'Отключить из цепи' : 'Включить в цепь'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
