import { SIDE_CONTRACTS, STORY_MISSIONS } from '../data/skillsAndMissions';
import { CORPORATE_SERVERS, CORPORATIONS, PROXY_NODES } from '../data/worldData';
import {
  ActiveMiniGame,
  CorporateServer,
  GameState,
  TerminalLine,
  VirtualFile,
} from '../types/game';
import { soundEngine } from '../utils/sound';

let lineSeq = 1;
export function makeLine(
  type: TerminalLine['type'],
  text: string,
  prompt?: string
): TerminalLine {
  lineSeq += 1;
  return { id: `ln-${Date.now()}-${lineSeq}`, type, text, prompt };
}

export function getPrompt(state: GameState): string {
  if (!state.currentServerId) {
    return `ghost@shadow-os:${state.currentDir}$`;
  }
  const srv = CORPORATE_SERVERS.find((s) => s.id === state.currentServerId);
  const host = srv ? srv.hostname.split('.')[0] : 'remote';
  const srvState = state.serverStates[state.currentServerId];
  const sym = srvState?.compromised ? '#' : '$';
  return `root@${host}:${state.currentDir}${sym}`;
}

export function getExploitPower(state: GameState): number {
  if (state.unlockedSkills.includes('exploit_3')) return 5;
  if (state.unlockedSkills.includes('exploit_2')) return 3;
  if (state.unlockedSkills.includes('exploit_1')) return 2;
  return 1;
}

export function getCryptoPower(state: GameState): number {
  let lvl = 1;
  if (state.unlockedSkills.includes('crypto_1')) lvl = 3;
  if (state.unlockedSkills.includes('crypto_2')) lvl = 5;
  if (state.purchasedHardware.includes('hw_cpu_2')) lvl += 1;
  return lvl;
}

export function getMaxProxies(state: GameState): number {
  if (state.unlockedSkills.includes('stealth_2')) return 3;
  if (state.unlockedSkills.includes('stealth_1')) return 2;
  return 1;
}

export function getTraceMultiplier(state: GameState): number {
  let mult = 1.0;
  for (const pid of state.activeProxyIds) {
    const p = PROXY_NODES.find((n) => n.id === pid);
    if (p) mult -= p.traceReduction;
  }
  if (state.purchasedHardware.includes('hw_net_1')) mult -= 0.15;
  if (state.purchasedHardware.includes('hw_net_2')) mult -= 0.25;
  return Math.max(0.2, mult);
}

export function findServerByQuery(query: string, state: GameState): CorporateServer | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return CORPORATE_SERVERS.find(
    (s) =>
      state.serverStates[s.id]?.discovered &&
      (s.ip.toLowerCase() === q ||
        s.hostname.toLowerCase() === q ||
        s.id.toLowerCase() === q)
  );
}

// Virtual filesystem path helpers
export function normalizePath(currentDir: string, targetPath: string): string {
  if (!targetPath || targetPath === '~') return '/';
  const raw = targetPath.startsWith('/')
    ? targetPath
    : `${currentDir === '/' ? '' : currentDir}/${targetPath}`;
  const parts = raw.split('/').filter(Boolean);
  const resolved: string[] = [];
  for (const p of parts) {
    if (p === '.') continue;
    if (p === '..') {
      resolved.pop();
    } else {
      resolved.push(p);
    }
  }
  return '/' + resolved.join('/');
}

export function listDirectory(
  srv: CorporateServer,
  dir: string,
  purgedPaths: string[]
): { dirs: string[]; files: VirtualFile[] } {
  const normalizedDir = dir === '/' ? '/' : dir.replace(/\/+$/, '');
  const prefix = normalizedDir === '/' ? '/' : normalizedDir + '/';
  const dirs = new Set<string>();
  const files: VirtualFile[] = [];

  for (const f of srv.files) {
    if (purgedPaths.includes(f.path)) continue;
    if (!f.path.startsWith(prefix)) continue;
    const rest = f.path.slice(prefix.length);
    if (!rest.includes('/')) {
      files.push(f);
    } else {
      const subDir = rest.split('/')[0];
      dirs.add(subDir);
    }
  }
  return { dirs: Array.from(dirs).sort(), files };
}

export function resolveFileInDir(
  srv: CorporateServer,
  currentDir: string,
  arg: string,
  purgedPaths: string[]
): VirtualFile | undefined {
  const full = normalizePath(currentDir, arg);
  return srv.files.find(
    (f) => !purgedPaths.includes(f.path) && (f.path === full || f.name === arg)
  );
}

export function generateMiniGame(
  type: 'firewall' | 'decrypt',
  serverId: string,
  difficulty: number,
  bonusAttempts: number,
  targetPath?: string
): ActiveMiniGame {
  const hexPool = ['1C', 'BD', '55', 'E9', '7A', 'F0', '3B', 'A4'];
  const size = 5;
  const matrix: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => hexPool[Math.floor(Math.random() * hexPool.length)])
  );

  // Build guaranteed solvable alternating row/col sequence
  const seqLen = difficulty >= 4 ? 4 : 3;
  const targetSequence: string[] = [];
  let r = 0;
  let c = Math.floor(Math.random() * size);
  const visited = new Set<string>();

  for (let i = 0; i < seqLen; i++) {
    let attempts = 0;
    while (visited.has(`${r},${c}`) && attempts < 20) {
      if (i % 2 === 0) c = Math.floor(Math.random() * size);
      else r = Math.floor(Math.random() * size);
      attempts++;
    }
    visited.add(`${r},${c}`);
    targetSequence.push(matrix[r][c]);
    if (i % 2 === 0) {
      r = Math.floor(Math.random() * size);
    } else {
      c = Math.floor(Math.random() * size);
    }
  }

  return {
    type,
    serverId,
    targetPath,
    difficulty,
    targetSequence,
    matrix,
    selectedCoords: [],
    attemptsLeft: 4 + bonusAttempts,
  };
}

function recordActionAndCheckMissions(
  state: GameState,
  actionKey: string,
  outLines: TerminalLine[]
): GameState {
  const completedActions = state.completedActions.includes(actionKey)
    ? state.completedActions
    : [...state.completedActions, actionKey];

  let nextState: GameState = { ...state, completedActions };

  // Check Side Contracts
  for (const sc of SIDE_CONTRACTS) {
    if (
      !nextState.completedSideContracts.includes(sc.id) &&
      completedActions.includes(sc.actionKey)
    ) {
      const newXp = nextState.stats.xp + sc.rewardXp;
      const newLevel = 1 + Math.floor(newXp / 250);
      nextState = {
        ...nextState,
        completedSideContracts: [...nextState.completedSideContracts, sc.id],
        stats: {
          ...nextState.stats,
          xp: newXp,
          level: newLevel,
          availableSkillXp: nextState.stats.availableSkillXp + sc.rewardXp,
          credits: nextState.stats.credits + sc.rewardCredits,
          reputation: nextState.stats.reputation + 15,
        },
      };
      outLines.push(
        makeLine(
          'success',
          `[ПОБОЧНЫЙ КОНТРАКТ ВЫПОЛНЕН] «${sc.title}» · +${sc.rewardCredits} CR · +${sc.rewardXp} XP`
        )
      );
      soundEngine.missionComplete();
    }
  }

  // Check active Story Mission
  const activeMission = STORY_MISSIONS[nextState.currentMissionIndex];
  if (activeMission) {
    const allDone = activeMission.objectives.every((obj) =>
      completedActions.includes(obj.actionKey)
    );
    if (allDone) {
      const newXp = nextState.stats.xp + activeMission.rewardXp;
      const newLevel = 1 + Math.floor(newXp / 250);
      const isLast = nextState.currentMissionIndex >= STORY_MISSIONS.length - 1;

      nextState = {
        ...nextState,
        currentMissionIndex: isLast
          ? nextState.currentMissionIndex
          : nextState.currentMissionIndex + 1,
        emergencyKillSwitchUsed: false,
        phase: isLast ? 'VICTORY' : nextState.phase,
        stats: {
          ...nextState.stats,
          xp: newXp,
          level: newLevel,
          availableSkillXp: nextState.stats.availableSkillXp + activeMission.rewardXp,
          credits: nextState.stats.credits + activeMission.rewardCredits,
          reputation: nextState.stats.reputation + 40,
        },
      };

      outLines.push(
        makeLine(
          'success',
          `=========================================================`
        )
      );
      outLines.push(
        makeLine(
          'success',
          `[ЭТАП ${activeMission.stageNumber} ЗАВЕРШЁН] «${activeMission.title}»`
        )
      );
      outLines.push(
        makeLine(
          'success',
          `Награда: +${activeMission.rewardCredits} CR · +${activeMission.rewardXp} XP · Репутация +40`
        )
      );

      if (!isLast) {
        const nextM = STORY_MISSIONS[nextState.currentMissionIndex];
        outLines.push(
          makeLine(
            'system',
            `Новый этап активирован: «${nextM.title}». Откройте вкладку «Миссии» или введите \`missions\`.`
          )
        );
      } else {
        outLines.push(
          makeLine(
            'success',
            `ОПЕРАЦИЯ «ЗАТМЕНИЕ» ЗАВЕРШЕНА! Компромат опубликован в открытую сеть.`
          )
        );
      }
      outLines.push(
        makeLine(
          'success',
          `=========================================================`
        )
      );
      soundEngine.missionComplete();
    }
  }

  return nextState;
}

export function getAutocompleteSuggestions(input: string, state: GameState): string[] {
  const trimmed = input.trimStart();
  const parts = trimmed.split(/\s+/);
  const commands = [
    'help',
    'netscan',
    'whois',
    'nmap',
    'proxy',
    'spoof',
    'connect',
    'ssh',
    'bypass',
    'exploit',
    'bruteforce',
    'ls',
    'cd',
    'pwd',
    'cat',
    'decrypt',
    'download',
    'upload',
    'patch',
    'purge',
    'publish',
    'clear_logs',
    'disconnect',
    'missions',
    'loot',
    'sell',
    'wallet',
    'pvp',
    'clear',
  ];

  if (parts.length <= 1 && !trimmed.endsWith(' ')) {
    const prefix = parts[0]?.toLowerCase() || '';
    return commands.filter((c) => c.startsWith(prefix));
  }

  const cmd = parts[0].toLowerCase();
  const arg = trimmed.endsWith(' ') ? '' : parts[parts.length - 1] || '';

  if (['nmap', 'whois', 'connect', 'ssh'].includes(cmd)) {
    const targets: string[] = [];
    for (const s of CORPORATE_SERVERS) {
      if (state.serverStates[s.id]?.discovered) {
        targets.push(s.ip, s.hostname);
      }
    }
    return targets.filter((t) => t.toLowerCase().startsWith(arg.toLowerCase()));
  }

  if (cmd === 'proxy') {
    const subs = ['list', 'on', 'off', 'clear'];
    if (parts.length === 2 && !trimmed.endsWith(' ')) {
      return subs.filter((s) => s.startsWith(arg));
    }
    return PROXY_NODES.filter((p) => state.unlockedProxies.includes(p.id))
      .map((p) => p.id)
      .filter((id) => id.startsWith(arg));
  }

  if (
    state.currentServerId &&
    ['ls', 'cd', 'cat', 'decrypt', 'download', 'patch', 'purge', 'publish'].includes(cmd)
  ) {
    const srv = CORPORATE_SERVERS.find((s) => s.id === state.currentServerId);
    const srvState = state.serverStates[state.currentServerId];
    if (srv && srvState) {
      const { dirs, files } = listDirectory(srv, state.currentDir, srvState.purgedPaths);
      const candidates = cmd === 'cd' ? dirs : [...dirs, ...files.map((f) => f.name)];
      return candidates.filter((c) => c.toLowerCase().startsWith(arg.toLowerCase()));
    }
  }

  return [];
}

export function executeTerminalCommand(rawInput: string, prevState: GameState): GameState {
  const input = rawInput.trim();
  const prompt = getPrompt(prevState);

  if (!input) {
    return {
      ...prevState,
      terminalHistory: [...prevState.terminalHistory, makeLine('input', '', prompt)],
    };
  }

  const outLines: TerminalLine[] = [makeLine('input', input, prompt)];
  let state: GameState = {
    ...prevState,
    commandHistory: [input, ...prevState.commandHistory.slice(0, 49)],
  };

  const parts = input.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);
  const arg0 = args[0] || '';

  if (cmd === 'clear') {
    return {
      ...state,
      terminalHistory: [
        makeLine('system', 'Буфер терминала очищен. Введите `help` для справки.'),
      ],
    };
  }

  if (cmd === 'help' || cmd === '?') {
    soundEngine.commandSubmit();
    outLines.push(
      makeLine(
        'system',
        '=== СПРАВКА ПО КОМАНДАМ SHADOWSHELL ===\n' +
          'Разведка и сеть:\n' +
          '  netscan                 — список обнаруженных корпоративных узлов\n' +
          '  whois <ip|домен>        — досье на корпорацию и уровень IDS\n' +
          '  nmap <ip|домен>         — сканирование портов, сервисов и CVE\n' +
          '  proxy [list|on|off]     — управление цепочкой анонимных прокси\n' +
          '  spoof                   — локальный спуфинг MAC/TTL (-15%..30% следа)\n\n' +
          'Проникновение:\n' +
          '  connect <ip|домен>      — подключиться к узлу (или `ssh <ip> <пароль>`)\n' +
          '  bypass                  — запустить матрицу обхода брандмауэра\n' +
          '  exploit <порт>          — атаковать уязвимый сервис на текущем сервере\n' +
          '  bruteforce              — силовой подбор SSH-доступа (сильно шумит!)\n\n' +
          'Работа внутри сервера:\n' +
          '  ls / cd <dir> / pwd     — навигация по файловой системе\n' +
          '  cat <файл>              — прочитать документ (часто содержит пароли и IP!)\n' +
          '  decrypt <файл>          — расшифровать .enc/.key файл\n' +
          '  download <файл>         — скачать файл в локальное хранилище ~/loot\n' +
          '  upload <имя_пакета>     — загрузить троян или прошивку на сервер\n' +
          '  patch <файл>            — модифицировать конфигурацию сервера\n' +
          '  purge <файл>            — безвозвратно уничтожить досье/файл\n' +
          '  publish <файл>          — обнародовать данные в открытую сеть\n' +
          '  clear_logs              — стереть логи вторжения и сбросить след\n' +
          '  disconnect              — разорвать соединение с сервером\n\n' +
          'Утилиты:\n' +
          '  missions / loot / sell  — активные цели и продажа слитых данных\n' +
          '  wallet                  — ваш постоянный IP, баланс BTC и софт защиты/атаки\n' +
          '  pvp scan                — поиск целей среди реальных игроков в сети\n' +
          '  pvp hack <ip>           — взлом игрока и кража биткоинов\n' +
          '  pvp miner <ip>          — скрытое внедрение майнера на узел игрока\n' +
          '  pvp clean               — запуск Antivirus для очистки узла от майнеров'
      )
    );
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'missions') {
    soundEngine.commandSubmit();
    const m = STORY_MISSIONS[state.currentMissionIndex];
    if (!m) {
      outLines.push(makeLine('success', 'Все сюжетные операции завершены!'));
    } else {
      outLines.push(makeLine('system', `ЭТАП ${m.stageNumber}: ${m.title} (${m.client})`));
      outLines.push(makeLine('output', m.briefing));
      for (const obj of m.objectives) {
        const done = state.completedActions.includes(obj.actionKey);
        outLines.push(
          makeLine(
            done ? 'success' : 'output',
            `  [${done ? 'OK' : '  '}] ${obj.description}${!done ? `  -> Подсказка: ${obj.hint}` : ''}`
          )
        );
      }
    }
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'loot') {
    soundEngine.commandSubmit();
    if (state.lootInventory.length === 0) {
      outLines.push(makeLine('output', 'Хранилище ~/loot пусто. Скачивайте ценные файлы командой `download`.'));
    } else {
      outLines.push(makeLine('system', '=== СКАЧАННЫЕ ДАННЫЕ (~/loot) ==='));
      for (const item of state.lootInventory) {
        outLines.push(
          makeLine(
            item.sold ? 'output' : 'success',
            `  ${item.fileName} (${item.serverHostname}) — ${item.sold ? 'ПРОДАНО' : `${item.valueCredits} CR`}`
          )
        );
      }
      outLines.push(makeLine('output', 'Введите `sell all` для продажи всех непроданных файлов на даркнете.'));
    }
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'sell') {
    const unsold = state.lootInventory.filter((l) => !l.sold && l.valueCredits > 0);
    if (unsold.length === 0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Нет новых ценных файлов для продажи.'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const bonusMult = state.unlockedSkills.includes('crypto_4') ? 1.4 : 1.0;
    const total = Math.round(unsold.reduce((acc, i) => acc + i.valueCredits, 0) * bonusMult);
    soundEngine.success();
    state = {
      ...state,
      stats: { ...state.stats, credits: state.stats.credits + total },
      lootInventory: state.lootInventory.map((i) => (i.valueCredits > 0 ? { ...i, sold: true } : i)),
    };
    outLines.push(
      makeLine(
        'success',
        `Продано файлов: ${unsold.length}. На ваш счёт зачислено +${total} CR${bonusMult > 1 ? ' (бонус Брокера даркнета +40%)' : ''}.`
      )
    );
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'netscan') {
    soundEngine.scanBlip();
    outLines.push(makeLine('system', 'IP-АДРЕС          ДОМЕН                         УЗЕЛ                   СТАТУС'));
    for (const s of CORPORATE_SERVERS) {
      const st = state.serverStates[s.id];
      if (!st?.discovered) continue;
      const status = st.compromised ? 'ВЗЛОМАН' : st.scanned ? 'ИЗУЧЕН' : 'ОБНАРУЖЕН';
      outLines.push(
        makeLine(
          st.compromised ? 'success' : 'output',
          `${s.ip.padEnd(17)} ${s.hostname.padEnd(29)} Tier-${s.securityLevel}                 ${status}`
        )
      );
    }
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'whois') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: whois <ip или домен>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const srv = findServerByQuery(arg0, state);
    if (!srv) {
      soundEngine.error();
      outLines.push(makeLine('error', `Узел "${arg0}" не найден в таблице маршрутизации.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const corp = CORPORATIONS.find((c) => c.id === srv.corpId);
    soundEngine.scanBlip();
    outLines.push(
      makeLine(
        'system',
        `WHOIS // ${srv.hostname} (${srv.ip})\n` +
          `  Корпорация:   ${corp?.name} (${corp?.sector})\n` +
          `  Штаб-квартира:${corp?.headquarters}\n` +
          `  Роль узла:    ${srv.role}\n` +
          `  Безопасность: Tier ${srv.securityLevel} | Firewall Lv.${srv.firewallLevel} | IDS: ${srv.traceRatePerSec}%/с`
      )
    );
    return {
      ...state,
      focusedTargetId: srv.id,
      terminalHistory: [...state.terminalHistory, ...outLines],
    };
  }

  if (cmd === 'proxy') {
    const sub = arg0.toLowerCase();
    const maxP = getMaxProxies(state);
    if (!sub || sub === 'list') {
      soundEngine.commandSubmit();
      outLines.push(makeLine('system', `=== ПРОКСИ-МАРШРУТИЗАЦИЯ (Лимит цепочки: ${maxP}) ===`));
      for (const p of PROXY_NODES) {
        const unlocked = state.unlockedProxies.includes(p.id);
        const active = state.activeProxyIds.includes(p.id);
        outLines.push(
          makeLine(
            active ? 'success' : 'output',
            `  ${p.id.padEnd(18)} ${p.location.padEnd(12)} -${Math.round(p.traceReduction * 100)}% Trace   ${
              active ? '[АКТИВЕН]' : unlocked ? '[ДОСТУПЕН]' : `[ЗАКРЫТ: ${p.unlockCost} CR во вкладке Навыки]`
            }`
          )
        );
      }
      outLines.push(makeLine('output', 'Команды: `proxy on <id>` | `proxy off <id>` | `proxy clear`'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    if (sub === 'clear') {
      soundEngine.commandSubmit();
      outLines.push(makeLine('output', 'Все прокси-туннели отключены.'));
      return { ...state, activeProxyIds: [], terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    if (sub === 'on') {
      const targetId = args[1];
      const node = PROXY_NODES.find((p) => p.id === targetId);
      if (!node || !state.unlockedProxies.includes(node.id)) {
        soundEngine.error();
        outLines.push(makeLine('error', `Прокси "${targetId || ''}" не найден или не куплен.`));
        return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
      }
      if (state.activeProxyIds.includes(node.id)) {
        outLines.push(makeLine('warning', `Узел ${node.id} уже в цепочке.`));
        return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
      }
      if (state.activeProxyIds.length >= maxP) {
        soundEngine.error();
        outLines.push(
          makeLine(
            'warning',
            `Достигнут лимит цепочки (${maxP}). Прокачайте ветку «Скрытность» или отключите один узел.`
          )
        );
        return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
      }
      soundEngine.success();
      outLines.push(makeLine('success', `Маршрут перенаправлен через ${node.name} (${node.ip}).`));
      return {
        ...state,
        activeProxyIds: [...state.activeProxyIds, node.id],
        terminalHistory: [...state.terminalHistory, ...outLines],
      };
    }
    if (sub === 'off') {
      const targetId = args[1];
      soundEngine.commandSubmit();
      outLines.push(makeLine('output', `Узел ${targetId} удалён из цепочки.`));
      return {
        ...state,
        activeProxyIds: state.activeProxyIds.filter((id) => id !== targetId),
        terminalHistory: [...state.terminalHistory, ...outLines],
      };
    }
  }

  if (cmd === 'spoof') {
    if (state.currentServerId) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'MAC/TTL спуфинг можно запускать только с локальной машины (выполните `disconnect`).'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const drop = state.purchasedHardware.includes('hw_scrub_1') ? 30 : 15;
    const nextTrace = Math.max(0, state.tracePercent - drop);
    soundEngine.success();
    outLines.push(makeLine('success', `Сетевой отпечаток (MAC/TTL) изменён. Уровень следа снижен до ${Math.round(nextTrace)}%.`));
    return {
      ...state,
      tracePercent: nextTrace,
      terminalHistory: [...state.terminalHistory, ...outLines],
    };
  }

  if (cmd === 'nmap') {
    const targetQuery = arg0 || (state.currentServerId ? CORPORATE_SERVERS.find((s) => s.id === state.currentServerId)?.ip || '' : '');
    if (!targetQuery) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: nmap <ip или домен>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const srv = findServerByQuery(targetQuery, state);
    if (!srv) {
      soundEngine.error();
      outLines.push(makeLine('error', `Не удалось разрешить адрес "${targetQuery}". Проверьте \`netscan\`.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    soundEngine.scanBlip();
    const hasDeepScan = state.unlockedSkills.includes('recon_1');
    const hasAntiHoneypot = state.unlockedSkills.includes('recon_2');
    const hasZeroFootprint = state.unlockedSkills.includes('recon_4');

    const traceAdd = hasZeroFootprint ? 0 : Math.round(srv.securityLevel * 2.5 * getTraceMultiplier(state));
    const nextTrace = Math.min(99, state.tracePercent + traceAdd);

    outLines.push(makeLine('system', `Запуск Nmap 7.95 на ${srv.hostname} (${srv.ip})...`));
    outLines.push(
      makeLine(
        'output',
        `Firewall: Уровень ${srv.firewallLevel} ${
          state.serverStates[srv.id].firewallBypassed ? '[ОБОЙДЕН]' : '[АКТИВЕН]'
        } | Требуемый Exploit: до Lv.${Math.max(...srv.ports.filter((p) => !p.isHoneypot).map((p) => p.requiredExploitLevel || 1))}`
      )
    );
    outLines.push(makeLine('system', 'PORT       STATE   SERVICE      VERSION / CVE'));

    for (const p of srv.ports) {
      const portLabel = `${p.port}/${p.protocol}`.padEnd(10);
      const svcLabel = p.service.padEnd(12);
      let detail = p.version;
      if (p.isHoneypot) {
        detail += hasAntiHoneypot ? ' [ВНИМАНИЕ: ЛОВУШКА HONEYPOT!]' : ' [Нестандартный отклик]';
      } else if (p.cve) {
        detail += hasDeepScan || srv.securityLevel === 1
          ? ` [${p.cve} · Req Lv.${p.requiredExploitLevel}]`
          : ` [Уязвимость обнаружена — нужен навык «Глубокое сканирование»]`;
      }
      outLines.push(
        makeLine(
          p.isHoneypot && hasAntiHoneypot ? 'warning' : 'output',
          `${portLabel} open    ${svcLabel} ${detail}`
        )
      );
    }
    if (traceAdd > 0) {
      outLines.push(makeLine('warning', `Активное сканирование зафиксировано IDS: +${traceAdd}% следа.`));
    }

    state = {
      ...state,
      focusedTargetId: srv.id,
      tracePercent: nextTrace,
      serverStates: {
        ...state.serverStates,
        [srv.id]: { ...state.serverStates[srv.id], scanned: true },
      },
    };
    state = recordActionAndCheckMissions(state, `scan:${srv.id}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'connect' || cmd === 'ssh') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: connect <ip|домен> [пароль]'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const srv = findServerByQuery(arg0, state);
    if (!srv) {
      soundEngine.error();
      outLines.push(makeLine('error', `Узел "${arg0}" недоступен или не обнаружен.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const passwordArg = args[1];
    const srvState = state.serverStates[srv.id];

    // If password provided and matches srv.sshPassword
    if (passwordArg && srv.sshPassword && passwordArg === srv.sshPassword) {
      soundEngine.success();
      outLines.push(
        makeLine(
          'success',
          `SSH-аутентификация принята! Подключено к ${srv.hostname} (${srv.ip}) с правами администратора.`
        )
      );
      state = {
        ...state,
        currentServerId: srv.id,
        currentDir: '/',
        focusedTargetId: srv.id,
        traceActive: true,
        serverStates: {
          ...state.serverStates,
          [srv.id]: {
            ...srvState,
            discovered: true,
            firewallBypassed: true,
            compromised: true,
          },
        },
        stats: {
          ...state.stats,
          serversHacked: srvState.compromised
            ? state.stats.serversHacked
            : state.stats.serversHacked + 1,
        },
      };
      state = recordActionAndCheckMissions(state, `breach:${srv.id}`, outLines);
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    soundEngine.commandSubmit();
    state = {
      ...state,
      currentServerId: srv.id,
      currentDir: '/',
      focusedTargetId: srv.id,
      traceActive: srvState.compromised && !srvState.logsCleared,
    };

    if (srvState.compromised) {
      outLines.push(
        makeLine('success', `Бэкдор активен. Подключено к ${srv.hostname} (${srv.ip}). Введите \`ls\` для просмотра каталогов.`)
      );
    } else {
      outLines.push(
        makeLine(
          'system',
          `Установлен первичный сокет с ${srv.hostname} (${srv.ip}). Доступ ограничен (нет root-сессии).`
        )
      );
      if (!srvState.firewallBypassed && srv.firewallLevel > 0) {
        outLines.push(
          makeLine(
            'warning',
            `Активен Firewall Lv.${srv.firewallLevel}. Сначала выполните \`bypass\` для пробития периметра.`
          )
        );
      } else {
        outLines.push(
          makeLine(
            'output',
            `Используйте \`exploit <порт>\` (проверьте порты через \`nmap\`) или \`bruteforce\`.`
          )
        );
      }
    }
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'disconnect' || cmd === 'exit') {
    if (!state.currentServerId) {
      outLines.push(makeLine('output', 'Вы уже находитесь на локальной станции ShadowShell.'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const srv = CORPORATE_SERVERS.find((s) => s.id === state.currentServerId);
    const srvState = state.serverStates[state.currentServerId];
    soundEngine.commandSubmit();
    outLines.push(makeLine('system', `Соединение с ${srv?.hostname} разорвано.`));
    if (srvState.compromised && !srvState.logsCleared) {
      outLines.push(
        makeLine(
          'warning',
          'Внимание: логи на сервере не были очищены (`clear_logs`) — остаточный след сохранён.'
        )
      );
    }
    return {
      ...state,
      currentServerId: null,
      currentDir: '/home/ghost',
      traceActive: false,
      activeMiniGame: null,
      terminalHistory: [...state.terminalHistory, ...outLines],
    };
  }

  // Commands below require an active server connection
  if (!state.currentServerId) {
    soundEngine.error();
    outLines.push(
      makeLine(
        'warning',
        `Команда "${cmd}" требует подключения к серверу. Сначала выполните \`connect <ip>\` или \`help\`.`
      )
    );
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  const srv = CORPORATE_SERVERS.find((s) => s.id === state.currentServerId)!;
  const srvState = state.serverStates[srv.id];

  if (cmd === 'bypass') {
    if (srvState.firewallBypassed) {
      outLines.push(makeLine('success', 'Брандмауэр этого узла уже нейтрализован.'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const bonusAttempts = state.unlockedSkills.includes('exploit_4') ? 2 : 0;
    const mg = generateMiniGame('firewall', srv.id, srv.firewallLevel, bonusAttempts);
    soundEngine.scanBlip();
    outLines.push(
      makeLine(
        'system',
        `Запущен перехватчик матриц Firewall Lv.${srv.firewallLevel}. Решите последовательность Hex-буфера в панели «Тактический инспектор» справа.`
      )
    );
    return {
      ...state,
      activeMiniGame: mg,
      terminalHistory: [...state.terminalHistory, ...outLines],
    };
  }

  if (cmd === 'exploit') {
    if (!srvState.firewallBypassed) {
      soundEngine.error();
      outLines.push(
        makeLine(
          'error',
          `Отказ: пакеты блокируются Firewall Lv.${srv.firewallLevel}. Сначала выполните \`bypass\`.`
        )
      );
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const portNum = parseInt(arg0, 10);
    if (!portNum) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Укажите номер порта: `exploit <порт>` (например `exploit 22`).'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const portObj = srv.ports.find((p) => p.port === portNum);
    if (!portObj) {
      soundEngine.error();
      outLines.push(makeLine('error', `Порт ${portNum} закрыт на ${srv.hostname}.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    if (portObj.isHoneypot) {
      soundEngine.error();
      const nextTrace = Math.min(99, state.tracePercent + 35);
      outLines.push(
        makeLine(
          'error',
          `ТРЕВОГА! Порт ${portNum} (${portObj.service}) оказался приманкой HONEYPOT! Вызван скачок трассировки +35%!`
        )
      );
      return {
        ...state,
        tracePercent: nextTrace,
        traceActive: true,
        terminalHistory: [...state.terminalHistory, ...outLines],
      };
    }

    if (!portObj.cve) {
      soundEngine.error();
      outLines.push(makeLine('warning', `Сервис ${portObj.service} (${portObj.version}) не имеет известных CVE-уязвимостей.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const reqLvl = portObj.requiredExploitLevel || 1;
    const playerPower = getExploitPower(state);
    if (playerPower < reqLvl) {
      soundEngine.error();
      outLines.push(
        makeLine(
          'error',
          `Эксплойт ${portObj.cve} отклонён (требуется сила Эксплойтов Lv.${reqLvl}, у вас Lv.${playerPower}). Прокачайте ветку «Эксплойты» или попробуйте \`bruteforce\`.`
        )
      );
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    soundEngine.success();
    const newlyCompromised = !srvState.compromised;
    let revealedMsg = '';
    let updatedServerStates = {
      ...state.serverStates,
      [srv.id]: {
        ...srvState,
        compromised: true,
        exploitedPorts: Array.from(new Set([...srvState.exploitedPorts, portNum])),
      },
    };

    // Topology analyzer auto-discovers internal nodes of same corp
    if (state.unlockedSkills.includes('recon_3')) {
      const siblingIds: string[] = [];
      for (const s of CORPORATE_SERVERS) {
        if (s.corpId === srv.corpId && !updatedServerStates[s.id].discovered) {
          updatedServerStates[s.id] = { ...updatedServerStates[s.id], discovered: true };
          siblingIds.push(`${s.hostname} (${s.ip})`);
        }
      }
      if (siblingIds.length > 0) {
        revealedMsg = `\n[Анализатор топологии] Обнаружены смежные узлы: ${siblingIds.join(', ')}`;
      }
    }

    outLines.push(
      makeLine(
        'success',
        `УСПЕХ! Эксплойт ${portObj.cve} на порту ${portNum} выполнен. Получен root-шелл на ${srv.hostname}!${revealedMsg}`
      )
    );

    state = {
      ...state,
      traceActive: true,
      serverStates: updatedServerStates,
      stats: {
        ...state.stats,
        serversHacked: newlyCompromised ? state.stats.serversHacked + 1 : state.stats.serversHacked,
        xp: newlyCompromised ? state.stats.xp + srv.securityLevel * 35 : state.stats.xp,
        availableSkillXp: newlyCompromised
          ? state.stats.availableSkillXp + srv.securityLevel * 35
          : state.stats.availableSkillXp,
      },
    };
    state.stats.level = 1 + Math.floor(state.stats.xp / 250);
    state = recordActionAndCheckMissions(state, `breach:${srv.id}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'bruteforce') {
    if (!srvState.firewallBypassed) {
      soundEngine.error();
      outLines.push(makeLine('error', `Сначала обойдите Firewall Lv.${srv.firewallLevel} командой \`bypass\`.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const noiseMult =
      (state.unlockedSkills.includes('exploit_4') ? 0.6 : 1.0) *
      (state.purchasedHardware.includes('hw_cpu_1') ? 0.7 : 1.0);
    const traceCost = Math.round(srv.securityLevel * 12 * noiseMult);
    const nextTrace = Math.min(99, state.tracePercent + traceCost);

    soundEngine.success();
    const newlyCompromised = !srvState.compromised;
    outLines.push(
      makeLine(
        'warning',
        `Запущен словарь Hydra-GPU... Шум IDS: +${traceCost}% следа.`
      )
    );
    outLines.push(
      makeLine(
        'success',
        `Пароль root подобран! Получен полный доступ к ${srv.hostname}.`
      )
    );

    state = {
      ...state,
      tracePercent: nextTrace,
      traceActive: true,
      serverStates: {
        ...state.serverStates,
        [srv.id]: { ...srvState, compromised: true },
      },
      stats: {
        ...state.stats,
        serversHacked: newlyCompromised ? state.stats.serversHacked + 1 : state.stats.serversHacked,
        xp: newlyCompromised ? state.stats.xp + srv.securityLevel * 25 : state.stats.xp,
        availableSkillXp: newlyCompromised
          ? state.stats.availableSkillXp + srv.securityLevel * 25
          : state.stats.availableSkillXp,
      },
    };
    state.stats.level = 1 + Math.floor(state.stats.xp / 250);
    state = recordActionAndCheckMissions(state, `breach:${srv.id}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  // Filesystem & post-exploitation commands require compromised access
  if (!srvState.compromised) {
    soundEngine.error();
    outLines.push(
      makeLine(
        'error',
        `Permission denied: у вас нет доступа к файловой системе ${srv.hostname}. Сначала взломайте сервер (\`exploit <порт>\` или \`bypass\`).`
      )
    );
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'pwd') {
    soundEngine.commandSubmit();
    outLines.push(makeLine('output', state.currentDir));
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'cd') {
    const target = arg0 ? normalizePath(state.currentDir, arg0) : '/';
    if (target === '/') {
      soundEngine.commandSubmit();
      return { ...state, currentDir: '/', terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const prefix = target + '/';
    const exists = srv.files.some(
      (f) => !srvState.purgedPaths.includes(f.path) && f.path.startsWith(prefix)
    );
    if (!exists) {
      soundEngine.error();
      outLines.push(makeLine('error', `bash: cd: ${arg0}: Нет такого каталога`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    soundEngine.commandSubmit();
    return { ...state, currentDir: target, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'ls') {
    const dirToList = arg0 ? normalizePath(state.currentDir, arg0) : state.currentDir;
    const { dirs, files } = listDirectory(srv, dirToList, srvState.purgedPaths);
    soundEngine.commandSubmit();
    if (dirs.length === 0 && files.length === 0) {
      outLines.push(makeLine('output', '(пусто)'));
    } else {
      for (const d of dirs) {
        outLines.push(makeLine('system', `drwxr-xr-x  root    <DIR>    ${d}/`));
      }
      for (const f of files) {
        const isDec = srvState.decryptedPaths.includes(f.path);
        const encTag = f.encryptedLevel && !isDec ? ` [ENC Lv.${f.encryptedLevel}]` : '';
        const patchTag = srvState.patchedPaths.includes(f.path) ? ' [PATCHED]' : '';
        outLines.push(
          makeLine(
            'output',
            `${f.permissions}  ${f.owner.padEnd(7)} ${f.size.padEnd(8)} ${f.name}${encTag}${patchTag}`
          )
        );
      }
    }
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'cat') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: cat <имя_файла>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const file = resolveFileInDir(srv, state.currentDir, arg0, srvState.purgedPaths);
    if (!file) {
      soundEngine.error();
      outLines.push(makeLine('error', `cat: ${arg0}: Файл не найден`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const isDecrypted = srvState.decryptedPaths.includes(file.path);
    const body =
      file.encryptedLevel && isDecrypted && file.decryptedContent
        ? file.decryptedContent
        : srvState.patchedPaths.includes(file.path)
        ? 'COMBAT_AUTONOMY=DISABLED [ПАТЧ ПРИМЕНЁН]\nTARGET_NETWORK=NULL'
        : file.content;

    soundEngine.commandSubmit();
    outLines.push(makeLine('code', body));

    // Reveal any hidden servers mentioned in this file
    let updatedServerStates = { ...state.serverStates };
    if (file.revealsServerIds && (!file.encryptedLevel || isDecrypted)) {
      const newlyDiscovered: string[] = [];
      for (const sid of file.revealsServerIds) {
        if (!updatedServerStates[sid].discovered) {
          updatedServerStates[sid] = { ...updatedServerStates[sid], discovered: true };
          const discoveredSrv = CORPORATE_SERVERS.find((x) => x.id === sid);
          if (discoveredSrv) newlyDiscovered.push(`${discoveredSrv.hostname} (${discoveredSrv.ip})`);
        }
      }
      if (newlyDiscovered.length > 0) {
        outLines.push(
          makeLine('success', `[ОБНАРУЖЕНЫ НОВЫЕ УЗЛЫ] ${newlyDiscovered.join(', ')}`)
        );
      }
    }

    state = { ...state, serverStates: updatedServerStates };
    state = recordActionAndCheckMissions(state, `read:${srv.id}:${file.path}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'decrypt') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: decrypt <файл>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const file = resolveFileInDir(srv, state.currentDir, arg0, srvState.purgedPaths);
    if (!file) {
      soundEngine.error();
      outLines.push(makeLine('error', `decrypt: ${arg0}: Файл не найден`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    if (!file.encryptedLevel) {
      outLines.push(makeLine('output', `Файл ${file.name} не зашифрован.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    if (srvState.decryptedPaths.includes(file.path)) {
      outLines.push(makeLine('success', `Файл ${file.name} уже расшифрован. Прочитайте через \`cat ${file.name}\`.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const cryptoPower = getCryptoPower(state);
    if (cryptoPower < file.encryptedLevel) {
      // Offer manual matrix decryption mini-game!
      const bonusAttempts = state.unlockedSkills.includes('exploit_4') ? 2 : 0;
      const mg = generateMiniGame('decrypt', srv.id, file.encryptedLevel, bonusAttempts, file.path);
      soundEngine.scanBlip();
      outLines.push(
        makeLine(
          'warning',
          `Шифр Lv.${file.encryptedLevel} превышает авто-дешифратор (у вас Lv.${cryptoPower}). Запущен ручной крипто-взломщик в панели справа!`
        )
      );
      return {
        ...state,
        activeMiniGame: mg,
        terminalHistory: [...state.terminalHistory, ...outLines],
      };
    }

    soundEngine.success();
    let updatedServerStates = {
      ...state.serverStates,
      [srv.id]: {
        ...srvState,
        decryptedPaths: [...srvState.decryptedPaths, file.path],
      },
    };
    if (file.revealsServerIds) {
      for (const sid of file.revealsServerIds) {
        if (!updatedServerStates[sid].discovered) {
          updatedServerStates[sid] = { ...updatedServerStates[sid], discovered: true };
        }
      }
    }
    outLines.push(
      makeLine('success', `Файл ${file.name} успешно расшифрован! Выполните \`cat ${file.name}\` или \`download ${file.name}\`.`)
    );
    state = { ...state, serverStates: updatedServerStates };
    state = recordActionAndCheckMissions(state, `decrypt:${srv.id}:${file.path}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'download' || cmd === 'scp') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: download <файл>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const file = resolveFileInDir(srv, state.currentDir, arg0, srvState.purgedPaths);
    if (!file) {
      soundEngine.error();
      outLines.push(makeLine('error', `download: ${arg0}: Файл не найден`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const isDecrypted = srvState.decryptedPaths.includes(file.path);
    if (file.encryptedLevel && !isDecrypted) {
      soundEngine.error();
      outLines.push(
        makeLine(
          'warning',
          `Файл ${file.name} зашифрован (Lv.${file.encryptedLevel}). Сначала расшифруйте его командой \`decrypt ${file.name}\`.`
        )
      );
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }

    const traceBump = state.unlockedSkills.includes('crypto_3') ? 3 : 7;
    const nextTrace = Math.min(99, state.tracePercent + traceBump);
    const alreadyLooted = state.lootInventory.some(
      (l) => l.filePath === file.path && l.serverId === srv.id
    );

    const newLoot = alreadyLooted
      ? state.lootInventory
      : [
          ...state.lootInventory,
          {
            filePath: file.path,
            fileName: file.name,
            serverId: srv.id,
            serverHostname: srv.hostname,
            valueCredits: file.lootValue || 0,
            sold: false,
            preview: (isDecrypted && file.decryptedContent ? file.decryptedContent : file.content).slice(0, 140),
          },
        ];

    // Reveal nodes if any
    let updatedServerStates = { ...state.serverStates };
    if (file.revealsServerIds) {
      for (const sid of file.revealsServerIds) {
        if (!updatedServerStates[sid].discovered) {
          updatedServerStates[sid] = { ...updatedServerStates[sid], discovered: true };
        }
      }
    }

    soundEngine.success();
    outLines.push(
      makeLine(
        'success',
        `[SCP] ${file.name} (${file.size}) загружен в ~/loot.${
          file.lootValue ? ` Ценность на даркнете: ${file.lootValue} CR.` : ''
        }`
      )
    );

    state = {
      ...state,
      tracePercent: nextTrace,
      serverStates: updatedServerStates,
      lootInventory: newLoot,
      stats: {
        ...state.stats,
        filesExfiltrated: alreadyLooted
          ? state.stats.filesExfiltrated
          : state.stats.filesExfiltrated + 1,
      },
    };
    state = recordActionAndCheckMissions(state, `download:${srv.id}:${file.path}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'upload' || cmd === 'inject') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: upload <имя_пакета>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const payload = arg0;
    const traceBump = state.unlockedSkills.includes('crypto_3') ? 4 : 9;
    soundEngine.success();
    outLines.push(
      makeLine(
        'success',
        `Пакет "${payload}" успешно внедрён на ${srv.hostname} (${srv.ip}). (+${traceBump}% следа)`
      )
    );
    state = {
      ...state,
      tracePercent: Math.min(99, state.tracePercent + traceBump),
      serverStates: {
        ...state.serverStates,
        [srv.id]: {
          ...srvState,
          uploadedPayloads: Array.from(new Set([...srvState.uploadedPayloads, payload])),
        },
      },
    };
    state = recordActionAndCheckMissions(state, `upload:${srv.id}:${payload}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'patch') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: patch <файл_конфигурации>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const file = resolveFileInDir(srv, state.currentDir, arg0, srvState.purgedPaths);
    if (!file) {
      soundEngine.error();
      outLines.push(makeLine('error', `patch: ${arg0}: Файл не найден`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    soundEngine.success();
    outLines.push(makeLine('success', `Конфигурация ${file.path} пропатчена. Боевой режим отключён.`));
    state = {
      ...state,
      serverStates: {
        ...state.serverStates,
        [srv.id]: {
          ...srvState,
          patchedPaths: Array.from(new Set([...srvState.patchedPaths, file.path])),
        },
      },
    };
    state = recordActionAndCheckMissions(state, `patch:${srv.id}:${file.path}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'purge' || cmd === 'shred') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: purge <файл>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const file = resolveFileInDir(srv, state.currentDir, arg0, srvState.purgedPaths);
    if (!file) {
      soundEngine.error();
      outLines.push(makeLine('error', `purge: ${arg0}: Файл не найден`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    soundEngine.success();
    outLines.push(makeLine('success', `Файл ${file.path} затёрт нулями (35 проходов Gutmann) и удалён.`));
    state = {
      ...state,
      serverStates: {
        ...state.serverStates,
        [srv.id]: {
          ...srvState,
          purgedPaths: [...srvState.purgedPaths, file.path],
        },
      },
    };
    state = recordActionAndCheckMissions(state, `purge:${srv.id}:${file.path}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'publish') {
    if (!arg0) {
      soundEngine.error();
      outLines.push(makeLine('warning', 'Использование: publish <файл>'));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    const file = resolveFileInDir(srv, state.currentDir, arg0, srvState.purgedPaths);
    if (!file) {
      soundEngine.error();
      outLines.push(makeLine('error', `publish: ${arg0}: Файл не найден`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    if (file.encryptedLevel && !srvState.decryptedPaths.includes(file.path)) {
      soundEngine.error();
      outLines.push(makeLine('error', `Нельзя публиковать зашифрованный архив! Сначала выполните \`decrypt ${file.name}\`.`));
      return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
    }
    soundEngine.success();
    outLines.push(
      makeLine(
        'success',
        `[ТРАНСЛЯЦИЯ] Файл ${file.name} отправлен в 48 независимых зеркал прессы и даркнета!`
      )
    );
    state = recordActionAndCheckMissions(state, `publish:${srv.id}:${file.path}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  if (cmd === 'clear_logs' || cmd === 'clean') {
    const reduction = state.unlockedSkills.includes('stealth_3') ? 45 : 28;
    const nextTrace = Math.max(0, state.tracePercent - reduction);
    soundEngine.success();
    outLines.push(
      makeLine(
        'success',
        `Журналы /var/log/* на ${srv.hostname} перезаписаны. Активный след снижен до ${Math.round(nextTrace)}%, трассировка узла остановлена.`
      )
    );
    state = {
      ...state,
      tracePercent: nextTrace,
      traceActive: false,
      serverStates: {
        ...state.serverStates,
        [srv.id]: { ...srvState, logsCleared: true },
      },
      stats: {
        ...state.stats,
        tracesEvaded: state.stats.tracesEvaded + 1,
      },
    };
    state = recordActionAndCheckMissions(state, `clear_logs:${srv.id}`, outLines);
    return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
  }

  soundEngine.error();
  outLines.push(
    makeLine('error', `bash: ${cmd}: команда не найдена. Введите \`help\` для списка доступных команд.`)
  );
  return { ...state, terminalHistory: [...state.terminalHistory, ...outLines] };
}

export function resolveMiniGameSuccess(state: GameState): {
  nextState: GameState;
  lines: TerminalLine[];
} {
  const mg = state.activeMiniGame;
  if (!mg) return { nextState: state, lines: [] };
  const srv = CORPORATE_SERVERS.find((s) => s.id === mg.serverId);
  if (!srv) return { nextState: { ...state, activeMiniGame: null }, lines: [] };

  const lines: TerminalLine[] = [];
  let nextState: GameState = { ...state, activeMiniGame: null };
  const srvState = nextState.serverStates[srv.id];

  if (mg.type === 'firewall') {
    soundEngine.success();
    lines.push(
      makeLine(
        'success',
        `[BYPASS OK] Брандмауэр Lv.${srv.firewallLevel} на ${srv.hostname} обойдён! Теперь выполните \`exploit <порт>\`.`
      )
    );
    nextState = {
      ...nextState,
      serverStates: {
        ...nextState.serverStates,
        [srv.id]: { ...srvState, firewallBypassed: true },
      },
    };
  } else if (mg.type === 'decrypt' && mg.targetPath) {
    soundEngine.success();
    const file = srv.files.find((f) => f.path === mg.targetPath);
    let updatedStates = {
      ...nextState.serverStates,
      [srv.id]: {
        ...srvState,
        decryptedPaths: Array.from(new Set([...srvState.decryptedPaths, mg.targetPath])),
      },
    };
    if (file?.revealsServerIds) {
      for (const sid of file.revealsServerIds) {
        if (!updatedStates[sid].discovered) {
          updatedStates[sid] = { ...updatedStates[sid], discovered: true };
        }
      }
    }
    lines.push(
      makeLine(
        'success',
        `[DECRYPT OK] Ручной взлом шифра завершён! Файл ${file?.name || mg.targetPath} расшифрован.`
      )
    );
    nextState = { ...nextState, serverStates: updatedStates };
    nextState = recordActionAndCheckMissions(
      nextState,
      `decrypt:${srv.id}:${mg.targetPath}`,
      lines
    );
  }

  return {
    nextState: {
      ...nextState,
      terminalHistory: [...nextState.terminalHistory, ...lines],
    },
    lines,
  };
}
