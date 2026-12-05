import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ShieldCheck, AlertTriangle, Ban, Gift, RefreshCw, Zap } from 'lucide-react';
import {
  adminApplyModeration,
  fetchAdminLogs,
  fetchAllPvpNodes,
} from '../services/pvpService';
import { AdminActionType, AdminLog, PvpNode } from '../types/game';
import { soundEngine } from '../utils/sound';

interface AdminPanelViewProps {
  user: User;
  onRefreshMyNode: () => Promise<void>;
}

export function AdminPanelView({ user, onRefreshMyNode }: AdminPanelViewProps) {
  const [players, setPlayers] = useState<PvpNode[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [reason, setReason] = useState('Решение администратора');
  const [amount, setAmount] = useState('0.5');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [allPlayers, allLogs] = await Promise.all([
        fetchAllPvpNodes(true),
        fetchAdminLogs(user.uid, true),
      ]);
      setPlayers(allPlayers);
      setLogs(allLogs);
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Ошибка загрузки данных админки.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user.uid]);

  const handleAction = async (target: PvpNode, actionType: AdminActionType) => {
    setBusyUid(target.uid);
    setStatusMsg(null);
    const numAmount = Math.max(0, parseFloat(amount) || 0);
    try {
      await adminApplyModeration(user, target, actionType, numAmount, reason);
      soundEngine.success();
      setStatusMsg({
        ok: true,
        text: `Действие "${actionType}" применено к игроку ${target.username}.`,
      });
      await onRefreshMyNode();
      await loadAll();
    } catch (err) {
      soundEngine.error();
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Нет прав или ошибка выполнения.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[var(--app-accent)] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>Панель администратора ({user.email})</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)] mt-1">
            Модерация, наказания и поощрения игроков
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg hover:border-[var(--app-accent)] text-[var(--app-text)] flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Обновить</span>
        </button>
      </div>

      {/* Controls for Amount & Reason */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
            Сумма BTC (для штрафа или награды)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
            Причина наказания или комментарий к награде
          </label>
          <input
            type="text"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
          />
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium ${
            statusMsg.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-[var(--app-code-success)]'
              : 'bg-red-500/10 border-red-500/30 text-[var(--app-code-err)]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Players Table (8 cols) */}
        <section className="lg:col-span-8 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--app-text)]">
            Игроки в сети ({players.length})
          </h2>

          <div className="space-y-3">
            {players.map((p) => (
              <div
                key={p.uid}
                className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-xs flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-semibold text-[var(--app-text)]">
                      {p.username}
                    </span>
                    <span className="text-[var(--app-muted)]">{p.ipAddress}</span>
                    <span className="text-[var(--app-code-warn)] tabular-nums">
                      {p.btcBalance.toFixed(3)} BTC
                    </span>
                    <span className="text-[var(--app-muted)] tabular-nums">
                      Предупреждений: {p.warnings}
                    </span>
                    {p.isBanned && (
                      <span className="text-[var(--app-code-err)] font-semibold">
                        ЗАБАНЕН ({p.banReason})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--app-border)]">
                  <button
                    type="button"
                    disabled={busyUid === p.uid}
                    onClick={() => void handleAction(p, 'warn')}
                    className="px-2.5 py-1.5 text-xs font-medium bg-amber-600/15 text-[var(--app-code-warn)] border border-amber-500/30 rounded hover:bg-amber-600/25 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Предупредить</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === p.uid}
                    onClick={() => void handleAction(p, 'fine')}
                    className="px-2.5 py-1.5 text-xs font-medium bg-red-500/10 text-[var(--app-code-err)] border border-red-500/30 rounded hover:bg-red-500/20"
                  >
                    Штраф -{amount} BTC
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === p.uid}
                    onClick={() => void handleAction(p, p.isBanned ? 'unban' : 'ban')}
                    className="px-2.5 py-1.5 text-xs font-medium bg-red-600 hover:bg-red-500 text-white rounded flex items-center gap-1"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{p.isBanned ? 'Разбанить' : 'Забанить'}</span>
                  </button>

                  <span className="text-[var(--app-muted)] mx-1">|</span>

                  <button
                    type="button"
                    disabled={busyUid === p.uid}
                    onClick={() => void handleAction(p, 'reward_btc')}
                    className="px-2.5 py-1.5 text-xs font-medium bg-[var(--app-accent)] hover:opacity-90 text-white rounded flex items-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Наградить +{amount} BTC</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === p.uid}
                    onClick={() => void handleAction(p, 'boost_software')}
                    className="px-2.5 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded flex items-center gap-1"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Софт +1</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Admin Audit Log (4 cols) */}
        <aside className="lg:col-span-4 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--app-text)] pb-3 border-b border-[var(--app-border)]">
            Журнал модерации
          </h2>
          {logs.length === 0 ? (
            <div className="text-xs text-[var(--app-muted)]">Записей пока нет.</div>
          ) : (
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
              {logs.map((l) => (
                <div
                  key={l.id}
                  className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-semibold text-[var(--app-text)]">
                      {l.targetName}
                    </span>
                    <span className="text-[var(--app-accent)]">{l.actionType}</span>
                  </div>
                  <div className="text-[var(--app-muted)]">
                    {l.reason} {l.amount > 0 ? `(${l.amount} BTC)` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
