import { Lock, Unlock, Server, Scan, Terminal } from 'lucide-react';
import { CORPORATE_SERVERS, CORPORATIONS } from '../data/worldData';
import { GameState } from '../types/game';

interface NetworkMapViewProps {
  state: GameState;
  onQuickAction: (command: string, targetServerId: string) => void;
}

export function NetworkMapView({ state, onQuickAction }: NetworkMapViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
            Карта корпоративных сетей
          </h1>
          <p className="text-sm text-[var(--app-muted)] mt-1">
            Взламывайте внешние шлюзы и изучайте внутренние документы, чтобы обнаружить скрытые подсети.
          </p>
        </div>
        <div className="text-xs font-mono text-[var(--app-muted)] tabular-nums">
          Открыто узлов:{' '}
          <span className="text-[var(--app-text)] font-semibold">
            {Object.values(state.serverStates).filter((s) => s.discovered).length}
          </span>{' '}
          / {CORPORATE_SERVERS.length}
        </div>
      </div>

      <div className="space-y-5">
        {CORPORATIONS.map((corp) => {
          const nodes = CORPORATE_SERVERS.filter((s) => s.corpId === corp.id);
          return (
            <section
              key={corp.id}
              className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--app-muted)] flex flex-wrap items-center gap-2">
                    <span>Уровень защиты {corp.tier}</span>
                    <span aria-hidden="true">·</span>
                    <span>{corp.sector}</span>
                    <span aria-hidden="true">·</span>
                    <span>{corp.headquarters}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--app-text)] mt-1">
                    {corp.name}
                  </h2>
                </div>
                <div className="text-xs font-mono text-[var(--app-muted)]">
                  Домен: <span className="text-[var(--app-text)]">{corp.domain}</span>
                </div>
              </div>

              <p className="text-sm text-[var(--app-muted)] max-w-3xl">{corp.description}</p>

              <div className="pt-3 border-t border-[var(--app-border)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {nodes.map((node) => {
                  const st = state.serverStates[node.id];
                  if (!st?.discovered) {
                    return (
                      <div
                        key={node.id}
                        className="bg-[var(--app-surface-2)] border border-dashed border-[var(--app-border)] rounded-lg p-4 flex flex-col justify-between min-h-[144px]"
                      >
                        <div className="flex items-center gap-2 text-xs text-[var(--app-muted)]">
                          <Server className="w-4 h-4 shrink-0" />
                          <span>Скрытый внутренний узел</span>
                        </div>
                        <p className="text-xs text-[var(--app-muted)] mt-3 leading-relaxed">
                          Адрес скрыт во внутренней подсети. Взломайте шлюз корпорации и прочитайте конфигурационные файлы или письма.
                        </p>
                      </div>
                    );
                  }

                  const isCurrent = state.currentServerId === node.id;

                  return (
                    <div
                      key={node.id}
                      className={`bg-[var(--app-surface-2)] border rounded-lg p-4 flex flex-col justify-between gap-3 ${
                        isCurrent
                          ? 'border-[var(--app-accent)]'
                          : 'border-[var(--app-border)]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-[var(--app-muted)] tabular-nums">
                            {node.ip} · Tier {node.securityLevel}
                          </span>
                          <span
                            className={`flex items-center gap-1 text-xs font-medium ${
                              st.compromised ? 'text-[var(--app-code-success)]' : 'text-[var(--app-muted)]'
                            }`}
                          >
                            {st.compromised ? (
                              <>
                                <Unlock className="w-3.5 h-3.5" />
                                Взломан
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                Закрыт
                              </>
                            )}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-[var(--app-text)] truncate">
                          {node.hostname}
                        </h3>
                        <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                          {node.role} — {node.description}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                        <div className="text-[11px] font-mono text-[var(--app-muted)] tabular-nums">
                          FW Lv.{node.firewallLevel} · IDS {node.traceRatePerSec}%/с
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onQuickAction(`nmap ${node.ip}`, node.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--app-text)] bg-[var(--app-surface)] border border-[var(--app-border)] rounded hover:border-[var(--app-accent)] transition-colors whitespace-nowrap"
                          >
                            <Scan className="w-3.5 h-3.5" />
                            <span>Nmap</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAction(`connect ${node.ip}`, node.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[var(--app-accent)] hover:opacity-90 rounded transition-opacity whitespace-nowrap"
                          >
                            <Terminal className="w-3.5 h-3.5" />
                            <span>Войти</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
