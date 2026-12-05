import { Shield, Sword, ArrowRightLeft, CheckCircle2, Coins } from 'lucide-react';
import { SOFTWARE_CATALOG } from '../data/softwareCatalog';
import {
  AttackSoftwareKey,
  DefenseSoftwareKey,
  PvpNode,
  SoftwareCatalogItem,
} from '../types/game';

interface SoftwareShopViewProps {
  myNode: PvpNode | null;
  credits: number;
  isSignedIn: boolean;
  onBuySoftware: (item: SoftwareCatalogItem, currency: 'btc' | 'credits') => Promise<void>;
  onExchangeCreditsToBtc: (creditsToSpend: number) => Promise<void>;
  onOpenAuth: () => void;
}

export function SoftwareShopView({
  myNode,
  credits,
  isSignedIn,
  onBuySoftware,
  onExchangeCreditsToBtc,
  onOpenAuth,
}: SoftwareShopViewProps) {
  const defenseItems = SOFTWARE_CATALOG.filter((s) => s.category === 'defense');
  const attackItems = SOFTWARE_CATALOG.filter((s) => s.category === 'attack');

  const getCurrentLevel = (item: SoftwareCatalogItem): number => {
    if (!myNode) return 0;
    if (item.category === 'defense') {
      return myNode.defense[item.key as DefenseSoftwareKey] ?? 0;
    }
    return myNode.attack[item.key as AttackSoftwareKey] ?? 0;
  };

  const renderCard = (item: SoftwareCatalogItem) => {
    const lvl = getCurrentLevel(item);
    const isMax = lvl >= item.maxLevel;
    const nextLvl = lvl + 1;
    const costBtc = Math.round(item.baseCostBtc * (1 + lvl * 0.55) * 100) / 100;
    const costCr = Math.round(item.baseCostCredits * (1 + lvl * 0.55));
    const canBuyBtc = !!myNode && !isMax && myNode.btcBalance >= costBtc;
    const canBuyCr = !!myNode && !isMax && credits >= costCr;

    return (
      <div
        key={item.key}
        className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-4 flex flex-col justify-between gap-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono text-[var(--app-muted)]">
              {item.codeName}
            </span>
            <span className="text-xs font-mono font-semibold text-[var(--app-accent)] tabular-nums">
              Ур. {lvl}/{item.maxLevel}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-[var(--app-text)]">{item.name}</h3>
          <p className="text-xs text-[var(--app-muted)] leading-relaxed">{item.description}</p>
          <div className="text-[11px] font-mono text-[var(--app-code-sys)] pt-1">
            {item.effectPerLevel}
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--app-border)]">
          {!isSignedIn ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2 text-xs font-medium bg-[var(--app-surface)] border border-[var(--app-border)] hover:border-[var(--app-accent)] text-[var(--app-text)] rounded-md transition-colors"
            >
              Войдите для покупки софта
            </button>
          ) : isMax ? (
            <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--app-code-success)] py-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Максимальный уровень</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canBuyBtc}
                onClick={() => void onBuySoftware(item, 'btc')}
                className={`py-2 px-2 text-xs font-mono font-semibold rounded-md transition-opacity whitespace-nowrap ${
                  canBuyBtc
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
                }`}
              >
                Ур.{nextLvl} · {costBtc} BTC
              </button>
              <button
                type="button"
                disabled={!canBuyCr}
                onClick={() => void onBuySoftware(item, 'credits')}
                className={`py-2 px-2 text-xs font-mono font-semibold rounded-md transition-opacity whitespace-nowrap ${
                  canBuyCr
                    ? 'bg-[var(--app-accent)] hover:opacity-90 text-white'
                    : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
                }`}
              >
                Ур.{nextLvl} · {costCr} CR
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Header & Crypto Exchange */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
            Магазин программ (Защита и Атака)
          </h1>
          <p className="text-sm text-[var(--app-muted)] mt-1">
            Улучшайте модули безопасности и взлома за биткоины (BTC) или заработанные кредиты (CR).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="font-mono text-xs tabular-nums space-y-0.5 text-right">
            <div className="text-[var(--app-code-warn)] font-semibold">
              Баланс: {myNode ? `${myNode.btcBalance.toFixed(3)} BTC` : '—'}
            </div>
            <div className="text-[var(--app-text)]">
              Кредиты: {credits} CR {myNode ? `· IP ${myNode.ipAddress}` : ''}
            </div>
          </div>

          {isSignedIn && (
            <button
              type="button"
              disabled={credits < 500}
              onClick={() => void onExchangeCreditsToBtc(500)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap ${
                credits >= 500
                  ? 'bg-[var(--app-surface-2)] border border-[var(--app-border)] hover:border-[var(--app-accent)] text-[var(--app-text)]'
                  : 'bg-black/10 dark:bg-white/5 text-[var(--app-muted)] cursor-not-allowed'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--app-accent)]" />
              <span>Обменять 500 CR → 0.5 BTC</span>
            </button>
          )}
        </div>
      </div>

      {/* Defense Software */}
      <section className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--app-border)]">
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)]">
            <Shield className="w-4 h-4 text-[var(--app-accent)]" />
            <span>Программы защиты</span>
          </div>
          <span className="text-xs text-[var(--app-muted)] font-mono">
            Firewall · Encryptor · Antivirus · Locker
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {defenseItems.map(renderCard)}
        </div>
      </section>

      {/* Attack Software */}
      <section className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--app-border)]">
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)]">
            <Sword className="w-4 h-4 text-[var(--app-code-warn)]" />
            <span>Программы атаки</span>
          </div>
          <span className="text-xs text-[var(--app-muted)] font-mono">
            Bypasser · Cracker · Miner · Spyware · Decompiler
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {attackItems.map(renderCard)}
        </div>
      </section>

      {myNode && myNode.attack.miner > 0 && (
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-[var(--app-text)]">
            <Coins className="w-4 h-4 text-[var(--app-code-warn)] shrink-0" />
            <span>
              Активный модуль <strong>Miner Ур.{myNode.attack.miner}</strong> приносит пассивную добычу BTC пока вы в сети, а также позволяет заражать чужие узлы на PvP Арене.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
