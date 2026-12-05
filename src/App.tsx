import { useCallback, useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { Ban } from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthModal } from './components/AuthModal';
import { GroupsView } from './components/GroupsView';
import { MissionsView } from './components/MissionsView';
import { NetworkMapView } from './components/NetworkMapView';
import { ProfileAndSettingsView } from './components/ProfileAndSettingsView';
import { PvpArenaView } from './components/PvpArenaView';
import { SkillsAndMarketView } from './components/SkillsAndMarketView';
import { SoftwareShopView } from './components/SoftwareShopView';
import { TerminalView } from './components/TerminalView';
import { GameOverModal, TitleScreen, VictoryModal } from './components/TitleAndModals';
import { TopBar } from './components/TopBar';
import { HARDWARE_UPGRADES, SKILL_NODES } from './data/skillsAndMissions';
import { CORPORATE_SERVERS, PROXY_NODES } from './data/worldData';
import {
  executeTerminalCommand,
  getMaxProxies,
  getPrompt,
  getTraceMultiplier,
  makeLine,
  resolveMiniGameSuccess,
} from './engine/commandProcessor';
import { createInitialGameState } from './engine/initialState';
import { auth } from './firebase';
import {
  checkIsAdmin,
  ensureAndLoadPvpNode,
  executePvpAttack,
  fetchAllPvpNodes,
  runAntivirusCleanup,
  syncOwnPvpNode,
} from './services/pvpService';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_PROFILE,
  ensureAndLoadUserBundle,
  logoutUser,
  saveAppearancePreferences,
  saveCloudGameState,
} from './services/userService';
import {
  AppearancePreferences,
  AttackSoftwareKey,
  DefenseSoftwareKey,
  GameState,
  PvpNode,
  SoftwareCatalogItem,
  TerminalLine,
  UserProfileData,
  WorkspaceTab,
} from './types/game';
import { soundEngine } from './utils/sound';

const SAVE_KEY = 'shadowshell_save_v1';
const PREF_KEY = 'shadowshell_prefs_v1';
const PROFILE_KEY = 'shadowshell_profile_v1';

function loadSavedState(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.serverStates || !parsed.stats) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadSavedAppearance(): AppearancePreferences {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    return { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

function loadSavedProfile(): UserProfileData {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export default function App() {
  const [savedExists, setSavedExists] = useState<boolean>(() => loadSavedState() !== null);
  const [state, setState] = useState<GameState>(() => createInitialGameState('TITLE_MENU'));

  // Auth, Profile, Appearance, PvP Node & Admin state
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfileData>(() => loadSavedProfile());
  const [appearance, setAppearance] = useState<AppearancePreferences>(() => loadSavedAppearance());
  const [myNode, setMyNode] = useState<PvpNode | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const cloudSyncTimerRef = useRef<number | null>(null);
  const myNodeRef = useRef<PvpNode | null>(null);
  myNodeRef.current = myNode;

  const appendTerminalLines = useCallback((lines: TerminalLine[]) => {
    setState((prev) => ({
      ...prev,
      terminalHistory: [...prev.terminalHistory, ...lines].slice(-400),
    }));
  }, []);

  // Apply Appearance settings to <html> root live
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', appearance.theme);
    root.setAttribute('data-accent', appearance.accentColor);
    root.setAttribute('data-size', appearance.fontSize);
    if (appearance.theme === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    root.style.setProperty('--user-ui-font', `"${appearance.uiFont}"`);
    root.style.setProperty('--user-mono-font', `"${appearance.monoFont}"`);

    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(appearance));
    } catch {
      // Ignore storage error
    }
  }, [appearance]);

  // Persist local profile
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore
    }
  }, [profile]);

  // Listen to Firebase Auth state & load user + PvP node + admin flag
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const bundle = await ensureAndLoadUserBundle(firebaseUser);
          setProfile(bundle.profile);
          setAppearance(bundle.preferences);

          const [pvpNode, adminFlag] = await Promise.all([
            ensureAndLoadPvpNode(firebaseUser, bundle.profile.username),
            checkIsAdmin(firebaseUser),
          ]);
          setMyNode(pvpNode);
          setIsAdmin(adminFlag);

          if (bundle.cloudSave) {
            setState((prev) => {
              const cloudXp = bundle.cloudSave?.stats?.xp ?? 0;
              if (cloudXp > prev.stats.xp) {
                return {
                  ...prev,
                  stats: bundle.cloudSave!.stats ?? prev.stats,
                  currentMissionIndex:
                    bundle.cloudSave!.currentMissionIndex ?? prev.currentMissionIndex,
                  unlockedSkills: bundle.cloudSave!.unlockedSkills ?? prev.unlockedSkills,
                  purchasedHardware:
                    bundle.cloudSave!.purchasedHardware ?? prev.purchasedHardware,
                  unlockedProxies:
                    bundle.cloudSave!.unlockedProxies ?? prev.unlockedProxies,
                  activeProxyIds: bundle.cloudSave!.activeProxyIds ?? prev.activeProxyIds,
                  completedActions:
                    bundle.cloudSave!.completedActions ?? prev.completedActions,
                  completedSideContracts:
                    bundle.cloudSave!.completedSideContracts ?? prev.completedSideContracts,
                  serverStates: bundle.cloudSave!.serverStates ?? prev.serverStates,
                };
              }
              return prev;
            });
            setSavedExists(true);
          }
        } catch (err) {
          console.error('Failed to load user bundle:', err);
        }
      } else {
        setMyNode(null);
        setIsAdmin(false);
      }
    });
    return unsubscribe;
  }, []);

  // Passive Miner BTC generation & enemy miner drain loop (every 45s while playing)
  useEffect(() => {
    if (!user || state.phase !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      const current = myNodeRef.current;
      if (!current || current.isBanned) return;
      const netDelta =
        Math.round((current.attack.miner * 0.015 - current.activeMiners * 0.01) * 1000) / 1000;
      if (netDelta === 0) return;

      const nextBtc = Math.max(0, Math.round((current.btcBalance + netDelta) * 1000) / 1000);
      if (nextBtc === current.btcBalance) return;

      setMyNode((prev) => (prev ? { ...prev, btcBalance: nextBtc } : prev));
      syncOwnPvpNode(current.uid, { btcBalance: nextBtc }).catch(() => {});
    }, 45000);

    return () => window.clearInterval(timer);
  }, [user, state.phase]);

  // Sync soundEngine mute state
  useEffect(() => {
    soundEngine.enabled = state.soundEnabled;
  }, [state.soundEnabled]);

  // Persist game progress locally + debounced cloud sync when signed in
  useEffect(() => {
    if (state.phase === 'PLAYING' || state.phase === 'VICTORY') {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        setSavedExists(true);
      } catch {
        // Ignore quota errors
      }

      if (user) {
        if (cloudSyncTimerRef.current) {
          window.clearTimeout(cloudSyncTimerRef.current);
        }
        cloudSyncTimerRef.current = window.setTimeout(() => {
          saveCloudGameState(user.uid, state).catch(() => {});
        }, 2500);
      }
    }
    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [
    state.phase,
    state.stats.xp,
    state.stats.credits,
    state.currentMissionIndex,
    state.unlockedSkills,
    state.purchasedHardware,
    state.completedActions,
    user,
  ]);

  // Real-time IDS Trace Loop
  useEffect(() => {
    if (state.phase !== 'PLAYING' || !state.traceActive || !state.currentServerId) {
      return;
    }

    const timer = window.setInterval(() => {
      setState((prev) => {
        if (prev.phase !== 'PLAYING' || !prev.traceActive || !prev.currentServerId) {
          return prev;
        }
        const srv = CORPORATE_SERVERS.find((s) => s.id === prev.currentServerId);
        if (!srv) return prev;
        const srvState = prev.serverStates[srv.id];
        if (!srvState || srvState.logsCleared) return prev;

        const mult = getTraceMultiplier(prev);
        const delta = srv.traceRatePerSec * mult * 0.5;
        const nextTrace = prev.tracePercent + delta;

        if (
          nextTrace >= 95 &&
          prev.unlockedSkills.includes('stealth_4') &&
          !prev.emergencyKillSwitchUsed
        ) {
          soundEngine.warningBeep();
          return {
            ...prev,
            currentServerId: null,
            currentDir: '/home/ghost',
            traceActive: false,
            tracePercent: 30,
            emergencyKillSwitchUsed: true,
            activeMiniGame: null,
            stats: {
              ...prev.stats,
              tracesEvaded: prev.stats.tracesEvaded + 1,
            },
            terminalHistory: [
              ...prev.terminalHistory,
              makeLine(
                'warning',
                `[АВАРИЙНЫЙ РУБИЛЬНИК] След достиг 95%! Сессия с ${srv.hostname} экстренно разорвана, след сброшен до 30%.`
              ),
            ],
          };
        }

        if (nextTrace >= 100) {
          soundEngine.error();
          return {
            ...prev,
            phase: 'GAME_OVER',
            tracePercent: 100,
            traceActive: false,
            activeMiniGame: null,
          };
        }

        if (prev.tracePercent < 75 && nextTrace >= 75) {
          soundEngine.warningBeep();
        }

        return {
          ...prev,
          tracePercent: nextTrace,
        };
      });
    }, 500);

    return () => window.clearInterval(timer);
  }, [state.phase, state.traceActive, state.currentServerId]);

  const handleRefreshMyNode = useCallback(async () => {
    if (!user) return;
    const fresh = await ensureAndLoadPvpNode(user, profile.username);
    setMyNode(fresh);
  }, [user, profile.username]);

  const handleStartNew = useCallback(() => {
    const fresh = createInitialGameState('PLAYING');
    localStorage.setItem(SAVE_KEY, JSON.stringify(fresh));
    setSavedExists(true);
    setState(fresh);
    soundEngine.success();
  }, []);

  const handleContinue = useCallback(() => {
    const saved = loadSavedState();
    if (saved) {
      setState({ ...saved, phase: 'PLAYING', traceActive: false });
      soundEngine.commandSubmit();
    } else {
      handleStartNew();
    }
  }, [handleStartNew]);

  const handlePvpTerminalCommand = useCallback(
    async (rawInput: string) => {
      const trimmed = rawInput.trim();
      const parts = trimmed.split(/\s+/);
      const cmd = parts[0]?.toLowerCase() || '';
      const sub = parts[1]?.toLowerCase() || '';
      const arg = parts[2] || '';

      const prompt = getPrompt(state);
      appendTerminalLines([makeLine('input', trimmed, prompt)]);

      const current = myNodeRef.current;
      if (!user || !current) {
        soundEngine.error();
        appendTerminalLines([
          makeLine(
            'error',
            'Вы не авторизованы. Нажмите «Войти» в правом верхнем углу для доступа к PvP-сети и BTC.'
          ),
        ]);
        return;
      }

      if (current.isBanned) {
        soundEngine.error();
        appendTerminalLines([
          makeLine('error', `Доступ к PvP-сети заблокирован: ${current.banReason || 'решение администратора'}`),
        ]);
        return;
      }

      if (cmd === 'wallet') {
        soundEngine.commandSubmit();
        appendTerminalLines([
          makeLine(
            'system',
            `=== УЗЕЛ И КОШЕЛЁК ОПЕРАТОРА ===\n` +
              `Постоянный IP: ${current.ipAddress} (неизменяемый)\n` +
              `Оператор:      ${current.username}\n` +
              `Баланс BTC:    ${current.btcBalance.toFixed(3)} BTC\n` +
              `Группа:        ${current.groupName || 'Не состоит в группе'} (+${current.groupDefenseBonus} защиты)\n` +
              `Защита:        FW:${current.defense.firewall} ENC:${current.defense.encryptor} AV:${current.defense.antivirus} LCK:${current.defense.locker}\n` +
              `Атака:         BYP:${current.attack.bypasser} CRK:${current.attack.cracker} MNR:${current.attack.miner} SPY:${current.attack.spyware} DEC:${current.attack.decompiler}\n` +
              `Чужие майнеры: ${current.activeMiners} | Предупреждения: ${current.warnings}`
          ),
        ]);
        return;
      }

      if (cmd === 'pvp') {
        if (sub === 'scan') {
          soundEngine.scanBlip();
          try {
            const all = await fetchAllPvpNodes();
            const targets = all.filter((n) => n.uid !== current.uid && !n.isBanned);
            if (targets.length === 0) {
              appendTerminalLines([
                makeLine('output', 'Активные цели в PvP-сети пока не обнаружены.'),
              ]);
              return;
            }
            const lines = targets.slice(0, 12).map((t) => {
              const def =
                t.defense.firewall * 12 +
                t.defense.encryptor * 12 +
                t.defense.locker * 10 +
                t.groupDefenseBonus;
              const btcText =
                current.attack.spyware >= 1 ? `${t.btcBalance.toFixed(3)} BTC` : 'скрыто (нужен Spyware)';
              return `  ${t.ipAddress.padEnd(15)} | ${t.username.padEnd(16)} | Защита: ${String(def).padEnd(4)} | ${btcText}`;
            });
            appendTerminalLines([
              makeLine('system', '=== СКАНИРОВАНИЕ PvP-УЗЛОВ (172.24.x.x) ==='),
              makeLine('output', lines.join('\n')),
            ]);
          } catch (err) {
            soundEngine.error();
            appendTerminalLines([
              makeLine('error', err instanceof Error ? err.message : 'Ошибка сканирования PvP.'),
            ]);
          }
          return;
        }

        if (sub === 'hack' || sub === 'miner') {
          if (!arg) {
            appendTerminalLines([
              makeLine('error', `Укажите IP или ник цели: pvp ${sub} <ip|ник>`),
            ]);
            return;
          }
          try {
            const all = await fetchAllPvpNodes();
            const target = all.find(
              (n) =>
                n.uid !== current.uid &&
                (n.ipAddress === arg || n.username.toLowerCase() === arg.toLowerCase())
            );
            if (!target) {
              soundEngine.error();
              appendTerminalLines([
                makeLine('error', `Узел "${arg}" не найден. Выполните \`pvp scan\` для списка IP.`),
              ]);
              return;
            }
            const outcome = await executePvpAttack(
              current,
              target,
              sub === 'miner' ? 'miner' : 'steal'
            );
            if (outcome.success) {
              soundEngine.success();
              appendTerminalLines([makeLine('success', outcome.message)]);
            } else {
              soundEngine.error();
              appendTerminalLines([makeLine('error', outcome.message)]);
            }
            await handleRefreshMyNode();
          } catch (err) {
            soundEngine.error();
            appendTerminalLines([
              makeLine('error', err instanceof Error ? err.message : 'Ошибка PvP-атаки.'),
            ]);
          }
          return;
        }

        if (sub === 'clean') {
          try {
            const cleaned = await runAntivirusCleanup(current);
            soundEngine.success();
            appendTerminalLines([
              makeLine(
                'success',
                cleaned > 0
                  ? `Antivirus очистил узел от ${cleaned} чужих майнеров!`
                  : 'Antivirus проверил узел: активных угроз не найдено.'
              ),
            ]);
            await handleRefreshMyNode();
          } catch (err) {
            soundEngine.error();
            appendTerminalLines([
              makeLine('error', err instanceof Error ? err.message : 'Ошибка запуска Antivirus.'),
            ]);
          }
          return;
        }

        appendTerminalLines([
          makeLine(
            'system',
            'Команды PvP:\n  pvp scan         — поиск игроков\n  pvp hack <ip>    — кража BTC\n  pvp miner <ip>   — внедрение майнера\n  pvp clean        — очистка Antivirus'
          ),
        ]);
      }
    },
    [state, user, appendTerminalLines, handleRefreshMyNode]
  );

  const handleExecuteCommand = useCallback(
    (rawCmd: string) => {
      const cmd = rawCmd.trim().split(/\s+/)[0]?.toLowerCase() || '';
      if (cmd === 'wallet' || cmd === 'pvp') {
        void handlePvpTerminalCommand(rawCmd);
        return;
      }
      setState((prev) => executeTerminalCommand(rawCmd, prev));
    },
    [handlePvpTerminalCommand]
  );

  const handleMiniGameCellClick = useCallback((r: number, c: number) => {
    setState((prev) => {
      const mg = prev.activeMiniGame;
      if (!mg) return prev;
      const stepIdx = mg.selectedCoords.length;
      const pickedHex = mg.matrix[r][c];
      const expectedHex = mg.targetSequence[stepIdx];

      if (pickedHex === expectedHex) {
        soundEngine.scanBlip();
        const nextCoords = [...mg.selectedCoords, { r, c }];
        if (nextCoords.length >= mg.targetSequence.length) {
          const { nextState } = resolveMiniGameSuccess(prev);
          return nextState;
        }
        return {
          ...prev,
          activeMiniGame: { ...mg, selectedCoords: nextCoords },
        };
      } else {
        soundEngine.error();
        const left = mg.attemptsLeft - 1;
        if (left <= 0) {
          const nextTrace = Math.min(99, prev.tracePercent + 15);
          return {
            ...prev,
            activeMiniGame: null,
            tracePercent: nextTrace,
            traceActive: true,
            terminalHistory: [
              ...prev.terminalHistory,
              makeLine(
                'error',
                `[СБОЙ МАТРИЦЫ] Попытки исчерпаны! Сработала защита IDS (+15% следа). Запустите команду снова.`
              ),
            ],
          };
        }
        return {
          ...prev,
          activeMiniGame: {
            ...mg,
            selectedCoords: [],
            attemptsLeft: left,
          },
        };
      }
    });
  }, []);

  const handleCancelMiniGame = useCallback(() => {
    setState((prev) => ({ ...prev, activeMiniGame: null }));
  }, []);

  const handleNetworkQuickAction = useCallback((command: string, targetServerId: string) => {
    setState((prev) => {
      const withFocus: GameState = {
        ...prev,
        activeTab: 'terminal',
        focusedTargetId: targetServerId,
      };
      return executeTerminalCommand(command, withFocus);
    });
  }, []);

  const handleUnlockSkill = useCallback((skillId: string) => {
    setState((prev) => {
      const node = SKILL_NODES.find((s) => s.id === skillId);
      if (!node) return prev;
      if (prev.unlockedSkills.includes(skillId)) return prev;
      if (node.requires && !prev.unlockedSkills.includes(node.requires)) return prev;
      if (prev.stats.availableSkillXp < node.costXp) return prev;

      soundEngine.success();
      return {
        ...prev,
        unlockedSkills: [...prev.unlockedSkills, skillId],
        stats: {
          ...prev.stats,
          availableSkillXp: prev.stats.availableSkillXp - node.costXp,
        },
        terminalHistory: [
          ...prev.terminalHistory,
          makeLine('success', `[НАВЫК ИЗУЧЕН] «${node.name}» — ${node.effectLabel}`),
        ],
      };
    });
  }, []);

  const handleBuyHardware = useCallback((hwId: string) => {
    setState((prev) => {
      const hw = HARDWARE_UPGRADES.find((h) => h.id === hwId);
      if (!hw) return prev;
      if (prev.purchasedHardware.includes(hwId)) return prev;
      if (hw.requiresId && !prev.purchasedHardware.includes(hw.requiresId)) return prev;
      if (prev.stats.credits < hw.costCredits) return prev;

      soundEngine.success();
      return {
        ...prev,
        purchasedHardware: [...prev.purchasedHardware, hwId],
        stats: {
          ...prev.stats,
          credits: prev.stats.credits - hw.costCredits,
        },
        terminalHistory: [
          ...prev.terminalHistory,
          makeLine('success', `[ОБОРУДОВАНИЕ] Установлен модуль «${hw.name}» (${hw.effectLabel}).`),
        ],
      };
    });
  }, []);

  const handleBuyProxy = useCallback((proxyId: string) => {
    setState((prev) => {
      const proxy = PROXY_NODES.find((p) => p.id === proxyId);
      if (!proxy) return prev;
      if (prev.unlockedProxies.includes(proxyId)) return prev;
      if (prev.stats.credits < proxy.unlockCost) return prev;

      soundEngine.success();
      return {
        ...prev,
        unlockedProxies: [...prev.unlockedProxies, proxyId],
        stats: {
          ...prev.stats,
          credits: prev.stats.credits - proxy.unlockCost,
        },
      };
    });
  }, []);

  const handleToggleProxyActive = useCallback((proxyId: string) => {
    setState((prev) => {
      if (!prev.unlockedProxies.includes(proxyId)) return prev;
      const isActive = prev.activeProxyIds.includes(proxyId);
      if (isActive) {
        soundEngine.commandSubmit();
        return {
          ...prev,
          activeProxyIds: prev.activeProxyIds.filter((id) => id !== proxyId),
        };
      }
      const maxP = getMaxProxies(prev);
      if (prev.activeProxyIds.length >= maxP) return prev;
      soundEngine.success();
      return {
        ...prev,
        activeProxyIds: [...prev.activeProxyIds, proxyId],
      };
    });
  }, []);

  const handleBuySoftware = useCallback(
    async (item: SoftwareCatalogItem, currency: 'btc' | 'credits') => {
      if (!user || !myNode || myNode.isBanned) return;
      const lvl =
        item.category === 'defense'
          ? myNode.defense[item.key as DefenseSoftwareKey]
          : myNode.attack[item.key as AttackSoftwareKey];
      if (lvl >= item.maxLevel) return;

      const costBtc = Math.round(item.baseCostBtc * (1 + lvl * 0.55) * 100) / 100;
      const costCr = Math.round(item.baseCostCredits * (1 + lvl * 0.55));

      if (currency === 'btc' && myNode.btcBalance < costBtc) return;
      if (currency === 'credits' && state.stats.credits < costCr) return;

      const nextLvl = lvl + 1;
      const nextDefense =
        item.category === 'defense'
          ? { ...myNode.defense, [item.key as DefenseSoftwareKey]: nextLvl }
          : myNode.defense;
      const nextAttack =
        item.category === 'attack'
          ? { ...myNode.attack, [item.key as AttackSoftwareKey]: nextLvl }
          : myNode.attack;
      const nextBtc =
        currency === 'btc'
          ? Math.round((myNode.btcBalance - costBtc) * 1000) / 1000
          : myNode.btcBalance;

      await syncOwnPvpNode(user.uid, {
        defense: nextDefense,
        attack: nextAttack,
        btcBalance: nextBtc,
      });

      setMyNode((prev) =>
        prev
          ? {
              ...prev,
              defense: nextDefense,
              attack: nextAttack,
              btcBalance: nextBtc,
            }
          : prev
      );

      if (currency === 'credits') {
        setState((prev) => ({
          ...prev,
          stats: {
            ...prev.stats,
            credits: prev.stats.credits - costCr,
          },
          terminalHistory: [
            ...prev.terminalHistory,
            makeLine('success', `[МАГАЗИН ПО] Куплено «${item.name}» ур. ${nextLvl} за ${costCr} CR.`),
          ],
        }));
      } else {
        appendTerminalLines([
          makeLine('success', `[МАГАЗИН ПО] Куплено «${item.name}» ур. ${nextLvl} за ${costBtc} BTC.`),
        ]);
      }

      soundEngine.success();
    },
    [user, myNode, state.stats.credits, appendTerminalLines]
  );

  const handleExchangeCreditsToBtc = useCallback(
    async (creditsToSpend: number) => {
      if (!user || !myNode || myNode.isBanned) return;
      if (creditsToSpend !== 500 || state.stats.credits < 500) return;

      const nextBtc = Math.round((myNode.btcBalance + 0.5) * 1000) / 1000;
      await syncOwnPvpNode(user.uid, { btcBalance: nextBtc });
      setMyNode((prev) => (prev ? { ...prev, btcBalance: nextBtc } : prev));
      setState((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          credits: prev.stats.credits - 500,
        },
        terminalHistory: [
          ...prev.terminalHistory,
          makeLine('success', `[БИРЖА] Обменено 500 CR -> +0.500 BTC. Текущий баланс: ${nextBtc} BTC.`),
        ],
      }));
      soundEngine.success();
    },
    [user, myNode, state.stats.credits]
  );

  const handlePayBail = useCallback(() => {
    setState((prev) => {
      const bailCost = Math.max(150, Math.round(prev.stats.credits * 0.35));
      if (prev.stats.credits < bailCost) return prev;
      soundEngine.success();
      return {
        ...prev,
        phase: 'PLAYING',
        currentServerId: null,
        currentDir: '/home/ghost',
        tracePercent: 0,
        traceActive: false,
        activeMiniGame: null,
        stats: {
          ...prev.stats,
          credits: prev.stats.credits - bailCost,
        },
        terminalHistory: [
          ...prev.terminalHistory,
          makeLine(
            'warning',
            `[РЕЗЕРВНЫЙ ОТКАТ] Списано ${bailCost} CR на смену узлов связи. След сброшен до 0%.`
          ),
        ],
      };
    });
  }, []);

  const handleUpdateProfile = useCallback(
    (next: UserProfileData) => {
      setProfile(next);
      if (user && myNode && next.username.trim().length >= 2 && next.username.trim() !== myNode.username) {
        const clean = next.username.trim().slice(0, 32);
        syncOwnPvpNode(user.uid, { username: clean }).catch(() => {});
        setMyNode((prev) => (prev ? { ...prev, username: clean } : prev));
      }
    },
    [user, myNode]
  );

  const handleUpdateAppearance = useCallback(
    (next: AppearancePreferences) => {
      setAppearance(next);
      if (user) {
        saveAppearancePreferences(user.uid, next).catch(() => {});
      }
    },
    [user]
  );

  const handleSyncCloudNow = useCallback(async () => {
    if (!user) return;
    await saveCloudGameState(user.uid, state);
  }, [user, state]);

  const setActiveTab = (tab: WorkspaceTab) => {
    setState((prev) => ({ ...prev, activeTab: tab }));
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex flex-col">
      {state.phase === 'TITLE_MENU' ? (
        <TitleScreen
          hasSavedGame={savedExists}
          user={user}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      ) : (
        <>
          <TopBar
            state={state}
            user={user}
            username={profile.username}
            myNode={myNode}
            isAdmin={isAdmin}
            onSelectTab={setActiveTab}
            onPrimaryAction={() => {
              if (user) {
                setActiveTab('profile');
              } else {
                setAuthModalOpen(true);
              }
            }}
            onToggleSound={() =>
              setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
          />

          {myNode?.isBanned && (
            <div className="bg-red-500/10 border-b border-red-500/30">
              <div className="max-w-[1440px] mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-[var(--app-code-err)] font-medium">
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>
                    Ваш узел ({myNode.ipAddress}) заблокирован администратором. Причина:{' '}
                    {myNode.banReason || 'нарушение правил сети'}.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void logoutUser()}
                  className="px-3 py-1 rounded bg-red-500 text-white hover:opacity-90 transition-opacity font-medium"
                >
                  Выйти из аккаунта
                </button>
              </div>
            </div>
          )}

          <main className="flex-1">
            {state.activeTab === 'terminal' && (
              <TerminalView
                state={state}
                username={profile.username}
                onExecuteCommand={handleExecuteCommand}
                onMiniGameCellClick={handleMiniGameCellClick}
                onCancelMiniGame={handleCancelMiniGame}
              />
            )}

            {(state.activeTab === 'missions' || state.activeTab === 'network') && (
              <div>
                <div className="max-w-[1440px] mx-auto px-6 pt-5 flex items-center gap-2">
                  <div className="inline-flex bg-[var(--app-surface)] border border-[var(--app-border)] rounded-lg p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('missions')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        state.activeTab === 'missions'
                          ? 'bg-[var(--app-accent)] text-white'
                          : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
                    >
                      Миссии и контракты
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('network')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        state.activeTab === 'network'
                          ? 'bg-[var(--app-accent)] text-white'
                          : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
                    >
                      Корпоративные сети
                    </button>
                  </div>
                </div>

                {state.activeTab === 'missions' ? (
                  <MissionsView
                    state={state}
                    onSellAllLoot={() => handleExecuteCommand('sell all')}
                    onGoToTerminal={() => setActiveTab('terminal')}
                  />
                ) : (
                  <NetworkMapView
                    state={state}
                    onQuickAction={handleNetworkQuickAction}
                  />
                )}
              </div>
            )}

            {state.activeTab === 'pvp' && (
              <PvpArenaView
                myNode={myNode}
                isSignedIn={Boolean(user)}
                onRefreshMyNode={handleRefreshMyNode}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            )}

            {(state.activeTab === 'shop' || state.activeTab === 'skills') && (
              <div>
                <div className="max-w-[1440px] mx-auto px-6 pt-5 flex items-center gap-2">
                  <div className="inline-flex bg-[var(--app-surface)] border border-[var(--app-border)] rounded-lg p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('shop')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        state.activeTab === 'shop'
                          ? 'bg-[var(--app-accent)] text-white'
                          : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
                    >
                      Магазин программ (PvP)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('skills')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        state.activeTab === 'skills'
                          ? 'bg-[var(--app-accent)] text-white'
                          : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
                    >
                      Навыки и железо
                    </button>
                  </div>
                </div>

                {state.activeTab === 'shop' ? (
                  <SoftwareShopView
                    myNode={myNode}
                    credits={state.stats.credits}
                    isSignedIn={Boolean(user)}
                    onBuySoftware={handleBuySoftware}
                    onExchangeCreditsToBtc={handleExchangeCreditsToBtc}
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                ) : (
                  <SkillsAndMarketView
                    state={state}
                    onUnlockSkill={handleUnlockSkill}
                    onBuyHardware={handleBuyHardware}
                    onBuyProxy={handleBuyProxy}
                    onToggleProxyActive={handleToggleProxyActive}
                  />
                )}
              </div>
            )}

            {state.activeTab === 'groups' && (
              <GroupsView
                myNode={myNode}
                isSignedIn={Boolean(user)}
                onRefreshMyNode={handleRefreshMyNode}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            )}

            {state.activeTab === 'profile' && (
              <ProfileAndSettingsView
                user={user}
                profile={profile}
                appearance={appearance}
                onUpdateProfile={handleUpdateProfile}
                onUpdateAppearance={handleUpdateAppearance}
                onOpenAuthModal={() => setAuthModalOpen(true)}
                onSyncCloudNow={handleSyncCloudNow}
              />
            )}

            {state.activeTab === 'admin' && isAdmin && user && (
              <AdminPanelView user={user} onRefreshMyNode={handleRefreshMyNode} />
            )}
          </main>

          {state.phase === 'GAME_OVER' && (
            <GameOverModal
              state={state}
              onPayBail={handlePayBail}
              onRestart={handleStartNew}
            />
          )}

          {state.phase === 'VICTORY' && (
            <VictoryModal
              state={state}
              onContinueFreeplay={() =>
                setState((prev) => ({ ...prev, phase: 'PLAYING' }))
              }
              onRestart={handleStartNew}
            />
          )}
        </>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          soundEngine.success();
        }}
      />
    </div>
  );
}
