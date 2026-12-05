import { CORPORATE_SERVERS } from '../data/worldData';
import { GamePhase, GameState, ServerRuntimeState } from '../types/game';

export function createInitialServerStates(): Record<string, ServerRuntimeState> {
  const map: Record<string, ServerRuntimeState> = {};
  for (const srv of CORPORATE_SERVERS) {
    map[srv.id] = {
      discovered: srv.discoveredByDefault,
      scanned: false,
      firewallBypassed: srv.firewallLevel === 0,
      compromised: false,
      logsCleared: false,
      exploitedPorts: [],
      decryptedPaths: [],
      patchedPaths: [],
      purgedPaths: [],
      uploadedPayloads: [],
    };
  }
  return map;
}

export function createInitialGameState(phase: GamePhase = 'TITLE_MENU'): GameState {
  return {
    phase,
    activeTab: 'terminal',
    stats: {
      level: 1,
      xp: 0,
      availableSkillXp: 120, // Starter XP so player can explore or buy a Tier 1 skill early
      credits: 300,
      reputation: 0,
      serversHacked: 0,
      filesExfiltrated: 0,
      tracesEvaded: 0,
    },
    unlockedSkills: [],
    purchasedHardware: [],
    unlockedProxies: ['proxy-tor-nl'],
    activeProxyIds: [],
    currentServerId: null,
    currentDir: '/home/ghost',
    focusedTargetId: 'aether-gate',
    tracePercent: 0,
    traceActive: false,
    emergencyKillSwitchUsed: false,
    serverStates: createInitialServerStates(),
    completedActions: [],
    currentMissionIndex: 0,
    completedSideContracts: [],
    lootInventory: [],
    terminalHistory: [
      {
        id: 'boot-1',
        type: 'system',
        text: 'ShadowShell OS [Ядро 6.8.12-hardened] — Сессия оператора "ghost" инициализирована.',
      },
      {
        id: 'boot-2',
        type: 'output',
        text: 'Стартовый контракт активен: «След на трассе» (Aether Logistics).',
      },
      {
        id: 'boot-3',
        type: 'output',
        text: 'Введите `help` для списка команд или начните с разведки: `nmap 192.168.14.2`',
      },
    ],
    commandHistory: [],
    activeMiniGame: null,
    soundEnabled: true,
  };
}
