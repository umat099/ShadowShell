import React, { useEffect, useState } from 'react';
import { Users, Shield, PlusCircle, LogOut, Target, RefreshCw } from 'lucide-react';
import {
  contributeToGroupMission,
  createHackerGroup,
  fetchAllGroups,
  joinHackerGroup,
  leaveHackerGroup,
} from '../services/pvpService';
import { HackerGroup, PvpNode } from '../types/game';
import { soundEngine } from '../utils/sound';

interface GroupsViewProps {
  myNode: PvpNode | null;
  isSignedIn: boolean;
  onRefreshMyNode: () => Promise<void>;
  onOpenAuth: () => void;
}

export function GroupsView({
  myNode,
  isSignedIn,
  onRefreshMyNode,
  onOpenAuth,
}: GroupsViewProps) {
  const [groups, setGroups] = useState<HackerGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Create Group form
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');

  const loadGroups = async () => {
    if (!isSignedIn) return;
    setLoading(true);
    try {
      const list = await fetchAllGroups();
      setGroups(list);
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Не удалось загрузить список групп.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGroups();
  }, [isSignedIn]);

  const myGroup = groups.find((g) => g.id === myNode?.groupId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myNode) return;
    setBusy(true);
    setBanner(null);
    try {
      await createHackerGroup(myNode, name, tag, description);
      soundEngine.missionComplete();
      setName('');
      setTag('');
      setDescription('');
      setBanner({ ok: true, text: 'Хакерская группа создана! Вы стали её лидером.' });
      await onRefreshMyNode();
      await loadGroups();
    } catch (err) {
      soundEngine.error();
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Ошибка создания группы.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (g: HackerGroup) => {
    if (!myNode) return;
    setBusy(true);
    setBanner(null);
    try {
      await joinHackerGroup(myNode, g);
      soundEngine.success();
      setBanner({ ok: true, text: `Вы вступили в группу «${g.name}». Бонус защиты: +${g.defenseBonus}.` });
      await onRefreshMyNode();
      await loadGroups();
    } catch (err) {
      soundEngine.error();
      setBanner({ ok: false, text: err instanceof Error ? err.message : 'Ошибка вступления.' });
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async (g: HackerGroup) => {
    if (!myNode) return;
    setBusy(true);
    setBanner(null);
    try {
      await leaveHackerGroup(myNode, g);
      soundEngine.commandSubmit();
      setBanner({ ok: true, text: `Вы покинули группу «${g.name}».` });
      await onRefreshMyNode();
      await loadGroups();
    } catch (err) {
      soundEngine.error();
      setBanner({ ok: false, text: err instanceof Error ? err.message : 'Ошибка выхода из группы.' });
    } finally {
      setBusy(false);
    }
  };

  const handleContribute = async () => {
    if (!myNode || !myGroup) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await contributeToGroupMission(myNode, myGroup);
      if (res.completed) {
        soundEngine.missionComplete();
        setBanner({
          ok: true,
          text: `Групповое задание выполнено! Сила группы выросла, ваша награда: +${res.rewardBtc} BTC.`,
        });
      } else {
        soundEngine.success();
        setBanner({
          ok: true,
          text: 'Вы выполнили свою часть групповой операции (+15 к силе группы).',
        });
      }
      await onRefreshMyNode();
      await loadGroups();
    } catch (err) {
      soundEngine.error();
      setBanner({ ok: false, text: err instanceof Error ? err.message : 'Ошибка выполнения.' });
    } finally {
      setBusy(false);
    }
  };

  if (!isSignedIn || !myNode) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--app-text)]">
          Хакерские группы и синдикаты
        </h1>
        <p className="text-sm text-[var(--app-muted)]">
          Войдите в аккаунт, чтобы создавать хакерские группы, объединять защиту от PvP-атак и выполнять совместные рейды.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 text-sm font-semibold bg-[var(--app-accent)] text-white rounded-lg"
        >
          Войти в аккаунт
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
            Хакерские группы
          </h1>
          <p className="text-sm text-[var(--app-muted)] mt-1">
            Объединяйтесь с другими игроками для усиления защиты, накопления силы и совместных заданий за BTC.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadGroups()}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium bg-[var(--app-surface)] border border-[var(--app-border)] rounded-lg hover:border-[var(--app-accent)] text-[var(--app-text)] flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Обновить</span>
        </button>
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

      {/* Active Group HQ OR Create Group */}
      {myGroup ? (
        <section className="bg-[var(--app-surface)] border border-[var(--app-accent)] rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[var(--app-accent)]">
                [{myGroup.tag}] · Участников: {myGroup.memberUids.length}/20 · Выполнено рейдов: {myGroup.completedMissionsCount}
              </div>
              <h2 className="text-xl font-bold text-[var(--app-text)]">{myGroup.name}</h2>
              {myGroup.description && (
                <p className="text-sm text-[var(--app-muted)]">{myGroup.description}</p>
              )}
            </div>

            <div className="flex items-center gap-5 font-mono text-xs tabular-nums">
              <div>
                <div className="text-[var(--app-muted)]">Сила группы</div>
                <div className="text-base font-bold text-[var(--app-text)]">{myGroup.power}</div>
              </div>
              <div>
                <div className="text-[var(--app-muted)]">Бонус защиты</div>
                <div className="text-base font-bold text-[var(--app-accent)]">+{myGroup.defenseBonus}</div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLeave(myGroup)}
                className="px-3 py-2 font-sans text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg hover:bg-red-500/20 flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Покинуть</span>
              </button>
            </div>
          </div>

          {/* Active Collaborative Group Mission */}
          <div className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--app-text)]">
                <Target className="w-4 h-4 text-[var(--app-accent)]" />
                <span>Совместное задание: {myGroup.activeMissionTitle}</span>
              </div>
              <div className="text-xs font-mono text-[var(--app-code-warn)] tabular-nums">
                Награда пула: {myGroup.activeMissionRewardBtc} BTC
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-[var(--app-muted)] tabular-nums">
                <span>Прогресс команды</span>
                <span>
                  {myGroup.activeMissionProgress} / {myGroup.activeMissionGoal} этапов
                </span>
              </div>
              <div className="w-full h-2.5 bg-[var(--app-bg)] rounded overflow-hidden border border-[var(--app-border)]">
                <div
                  className="h-full bg-[var(--app-accent)] transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (myGroup.activeMissionProgress / Math.max(1, myGroup.activeMissionGoal)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleContribute()}
                className="px-4 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity disabled:opacity-50"
              >
                Выполнить этап миссии (+Сила)
              </button>
            </div>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleCreate}
          className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)]">
            <PlusCircle className="w-4 h-4 text-[var(--app-accent)]" />
            <span>Создать новую хакерскую группу</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[var(--app-muted)] mb-1">Название группы</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ZeroDay Collective"
                className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--app-muted)] mb-1">Тег (2–8 символов)</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={8}
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase())}
                placeholder="ZDC"
                className="w-full px-3 py-2 text-sm font-mono bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--app-muted)] mb-1">Описание / девиз</label>
              <input
                type="text"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Взаимопомощь и совместные рейды"
                className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity disabled:opacity-50"
            >
              Основать группу
            </button>
          </div>
        </form>
      )}

      {/* All Groups Directory */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--app-text)] flex items-center gap-2">
          <Users className="w-4 h-4 text-[var(--app-accent)]" />
          <span>Реестр хакерских групп ({groups.length})</span>
        </h2>

        {groups.length === 0 ? (
          <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-6 text-xs text-[var(--app-muted)] text-center">
            Групп пока нет. Создайте первую группу выше!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((g) => {
              const isMember = g.memberUids.includes(myNode.uid);
              return (
                <div
                  key={g.id}
                  className={`bg-[var(--app-surface)] border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                    isMember ? 'border-[var(--app-accent)]' : 'border-[var(--app-border)]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--app-muted)]">
                      <span>[{g.tag}]</span>
                      <span className="tabular-nums">{g.memberUids.length}/20 участников</span>
                    </div>
                    <h3 className="text-base font-semibold text-[var(--app-text)]">{g.name}</h3>
                    <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                      {g.description || 'Активный хакерский синдикат.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[var(--app-text)]">
                      <span>Сила: {g.power}</span>
                      <span className="text-[var(--app-accent)] flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5" />+{g.defenseBonus}
                      </span>
                    </div>

                    {!myGroup && (
                      <button
                        type="button"
                        disabled={busy || g.memberUids.length >= 20}
                        onClick={() => void handleJoin(g)}
                        className="px-3 py-1.5 text-xs font-medium bg-[var(--app-accent)] hover:opacity-90 text-white rounded-md transition-opacity disabled:opacity-40"
                      >
                        Вступить
                      </button>
                    )}
                    {isMember && (
                      <span className="text-xs font-medium text-[var(--app-accent)]">
                        Ваша группа
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
