import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Crosshair,
  ShieldAlert,
  RefreshCw,
  Bug,
  Coins,
  Eye,
  Lock,
} from 'lucide-react';
import {
  HackOutcome,
  executePvpAttack,
  fetchAllPvpNodes,
  fetchPvpEvents,
  runAntivirusCleanup,
} from '../services/pvpService';
import { PvpEvent, PvpNode } from '../types/game';
import { soundEngine } from '../utils/sound';

interface PvpArenaViewProps {
  myNode: PvpNode | null;
  isSignedIn: boolean;
  onRefreshMyNode: () => Promise<void>;
  onOpenAuth: () => void;
}

export function PvpArenaView({
  myNode,
  isSignedIn,
  onRefreshMyNode,
  onOpenAuth,
}: PvpArenaViewProps) {
  const [nodes, setNodes] = useState<PvpNode[]>([]);
  const [events, setEvents] = useState<PvpEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = async () => {
    if (!isSignedIn || !myNode) return;
    setLoading(true);
    try {
      const [allNodes, myEvents] = await Promise.all([
        fetchAllPvpNodes(),
        fetchPvpEvents(myNode.uid),
      ]);
      setNodes(allNodes.filter((n) => n.uid !== myNode.uid));
      setEvents(myEvents);
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Не удалось загрузить узлы сети.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isSignedIn, myNode?.uid]);

  const filteredTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nodes;
    return nodes.filter(
      (n) =>
        n.ipAddress.toLowerCase().includes(q) ||
        n.username.toLowerCase().includes(q) ||
        n.groupName.toLowerCase().includes(q)
    );
  }, [nodes, searchQuery]);

  const myAttackPower = useMemo(() => {
    if (!myNode) return 0;
    return (
      myNode.attack.bypasser * 12 +
      myNode.attack.cracker * 12 +
      myNode.attack.decompiler * 10 +
      myNode.attack.spyware * 4
    );
  }, [myNode]);

  const myDefensePower = useMemo(() => {
    if (!myNode) return 0;
    return (
      myNode.defense.firewall * 12 +
      myNode.defense.encryptor * 12 +
      myNode.defense.locker * 10 +
      myNode.groupDefenseBonus
    );
  }, [myNode]);

  const handleAttack = async (target: PvpNode, mode: 'steal' | 'miner') => {
    if (!myNode) return;
    setBusyUid(target.uid);
    setBanner(null);
    try {
      const outcome: HackOutcome = await executePvpAttack(myNode, target, mode);
      if (outcome.success) {
        soundEngine.success();
      } else {
        soundEngine.error();
      }
      setBanner({ ok: outcome.success, text: outcome.message });
      await onRefreshMyNode();
      await loadData();
    } catch (err) {
      soundEngine.error();
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Ошибка атаки.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleCleanAntivirus = async () => {
    if (!myNode) return;
    setBanner(null);
    try {
      const removed = await runAntivirusCleanup(myNode);
      soundEngine.success();
      setBanner({
        ok: true,
        text:
          removed > 0
            ? `Antivirus Ур.${myNode.defense.antivirus} удалил вредоносные майнеры (${removed} шт.).`
            : 'Угрозы не обнаружены. Ваш узел чист.',
      });
      await onRefreshMyNode();
    } catch (err) {
      soundEngine.error();
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Ошибка проверки антивирусом.',
      });
    }
  };

  if (!isSignedIn || !myNode) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--app-text)]">
          PvP Арена — Сетевые войны
        </h1>
        <p className="text-sm text-[var(--app-muted)]">
          Войдите в аккаунт (Google, +380 или пароль), чтобы получить уникальный неизменяемый IP-адрес, искать других игроков, взламывать их узлы и похищать биткоины.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 text-sm font-semibold bg-[var(--app-accent)] text-white rounded-lg"
        >
          Войти в сеть
        </button>
      </div>
    );
  }

  const spyLevel = myNode.attack.spyware;

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Own Node Telemetry & Immutable IP Card */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[var(--app-muted)] flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[var(--app-accent)]" />
            <span>Постоянный неизменяемый IP-адрес узла</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-xl font-mono font-bold text-[var(--app-text)] tabular-nums">
              {myNode.ipAddress}
            </span>
            <span className="text-sm text-[var(--app-muted)]">
              Оператор: <strong className="text-[var(--app-text)]">{myNode.username}</strong>
            </span>
            {myNode.groupName && (
              <span className="text-xs text-[var(--app-accent)] font-mono">
                Группа: {myNode.groupName} (+{myNode.groupDefenseBonus} защита)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-mono text-xs tabular-nums">
          <div>
            <div className="text-[var(--app-muted)]">Кошелёк</div>
            <div className="text-sm font-bold text-[var(--app-code-warn)]">
              {myNode.btcBalance.toFixed(3)} BTC
            </div>
          </div>
          <div>
            <div className="text-[var(--app-muted)]">Сила атаки</div>
            <div className="text-sm font-bold text-[var(--app-text)]">{myAttackPower}</div>
          </div>
          <div>
            <div className="text-[var(--app-muted)]">Сила защиты</div>
            <div className="text-sm font-bold text-[var(--app-accent)]">{myDefensePower}</div>
          </div>
          <div>
            <div className="text-[var(--app-muted)]">Заражений (Miner)</div>
            <div className={myNode.activeMiners > 0 ? 'text-sm font-bold text-[var(--app-code-err)]' : 'text-sm font-bold text-[var(--app-code-success)]'}>
              {myNode.activeMiners}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleCleanAntivirus()}
            className="px-3.5 py-2 font-sans text-xs font-medium bg-[var(--app-surface-2)] border border-[var(--app-border)] hover:border-[var(--app-accent)] text-[var(--app-text)] rounded-lg flex items-center gap-1.5"
          >
            <Bug className="w-3.5 h-3.5 text-[var(--app-accent)]" />
            <span>Antivirus (Ур.{myNode.defense.antivirus})</span>
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium ${
            banner.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-[var(--app-code-success)]'
              : 'bg-red-500/10 border-red-500/30 text-[var(--app-code-err)]'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Target Scanner List (8 cols) */}
        <section className="lg:col-span-8 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--app-text)]">
              Обнаруженные узлы игроков ({filteredTargets.length})
            </h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по IP, логину, группе..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="p-2 bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg hover:border-[var(--app-accent)] text-[var(--app-text)]"
                title="Обновить список целей"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {spyLevel === 0 && (
            <div className="text-xs text-[var(--app-muted)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
              <span>
                У вас не установлен <strong>Spyware</strong>: точный баланс BTC и уровни защиты целей скрыты. Купите Spyware в магазине!
              </span>
            </div>
          )}

          {filteredTargets.length === 0 ? (
            <div className="text-xs text-[var(--app-muted)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-6 text-center">
              Другие игроки пока не зарегистрированы или не найдены по запросу. Пригласите друзей или создайте второй аккаунт для тестов PvP!
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTargets.map((target) => {
                const targetDef =
                  target.defense.firewall * 12 +
                  target.defense.encryptor * 12 +
                  target.defense.locker * 10 +
                  target.groupDefenseBonus;

                return (
                  <div
                    key={target.uid}
                    className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 font-mono text-xs">
                        <span className="font-bold text-[var(--app-text)] tabular-nums">
                          {target.ipAddress}
                        </span>
                        <span className="text-[var(--app-muted)]">·</span>
                        <span className="text-[var(--app-accent)] font-semibold">
                          {target.username}
                        </span>
                        {target.groupName && (
                          <span className="text-[var(--app-muted)]">[{target.groupName}]</span>
                        )}
                        {target.isBanned && (
                          <span className="text-[var(--app-code-err)] font-semibold">ЗАБЛОКИРОВАН</span>
                        )}
                      </div>

                      <div className="text-xs text-[var(--app-muted)] font-mono tabular-nums flex flex-wrap items-center gap-3">
                        <span>
                          Кошелёк:{' '}
                          <strong className="text-[var(--app-code-warn)]">
                            {spyLevel >= 1 ? `${target.btcBalance.toFixed(3)} BTC` : '??? BTC'}
                          </strong>
                        </span>
                        <span>
                          Защита:{' '}
                          <strong className="text-[var(--app-text)]">
                            {spyLevel >= 1 ? `${targetDef} (FW ${target.defense.firewall} / ENC ${target.defense.encryptor} / LCK ${target.defense.locker})` : 'Скрыта'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyUid === target.uid || target.isBanned}
                        onClick={() => void handleAttack(target, 'steal')}
                        className="px-3 py-1.5 text-xs font-medium bg-[var(--app-accent)] hover:opacity-90 text-white rounded-md transition-opacity flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Украсть BTC</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyUid === target.uid || target.isBanned || myNode.attack.miner < 1}
                        onClick={() => void handleAttack(target, 'miner')}
                        className="px-3 py-1.5 text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white rounded-md transition-colors flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>Внедрить Miner</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Intrusion Feed (4 cols) */}
        <aside className="lg:col-span-4 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)] pb-3 border-b border-[var(--app-border)]">
            <ShieldAlert className="w-4 h-4 text-[var(--app-code-warn)]" />
            <span>Журнал атак и вторжений</span>
          </div>

          {events.length === 0 ? (
            <div className="text-xs text-[var(--app-muted)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3">
              Сетевых инцидентов пока не зафиксировано.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {events.map((ev) => {
                const iAmAttacker = ev.attackerUid === myNode.uid;
                return (
                  <div
                    key={ev.id}
                    className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span
                        className={
                          ev.type === 'failed'
                            ? 'text-[var(--app-muted)]'
                            : iAmAttacker
                            ? 'text-[var(--app-code-success)]'
                            : 'text-[var(--app-code-err)]'
                        }
                      >
                        {iAmAttacker ? 'Исходящая атака' : 'Вторжение на ваш IP'}
                      </span>
                      <span className="text-[var(--app-code-warn)] tabular-nums">
                        {ev.btcAmount > 0 ? `${ev.btcAmount.toFixed(3)} BTC` : 'Отражено'}
                      </span>
                    </div>
                    <div className="text-[var(--app-muted)] font-mono">
                      {ev.attackerName} ({ev.attackerIp}) → {ev.targetName} ({ev.targetIp})
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
