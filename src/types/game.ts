export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER' | 'VICTORY';

export type WorkspaceTab =
  | 'terminal'
  | 'network'
  | 'missions'
  | 'pvp'
  | 'shop'
  | 'groups'
  | 'skills'
  | 'profile'
  | 'admin';

export type DefenseSoftwareKey = 'firewall' | 'encryptor' | 'antivirus' | 'locker';
export type AttackSoftwareKey = 'bypasser' | 'cracker' | 'miner' | 'spyware' | 'decompiler';

export type DefenseSoftwareMap = Record<DefenseSoftwareKey, number>;
export type AttackSoftwareMap = Record<AttackSoftwareKey, number>;

export interface SoftwareCatalogItem {
  key: DefenseSoftwareKey | AttackSoftwareKey;
  category: 'defense' | 'attack';
  name: string;
  codeName: string;
  description: string;
  baseCostBtc: number;
  baseCostCredits: number;
  maxLevel: number;
  effectPerLevel: string;
}

export interface PvpNode {
  uid: string;
  username: string;
  ipAddress: string; // Immutable assigned IP e.g. 172.24.x.x
  btcBalance: number;
  defense: DefenseSoftwareMap;
  attack: AttackSoftwareMap;
  activeMiners: number;
  infectedByUid: string;
  groupId: string;
  groupName: string;
  groupDefenseBonus: number;
  warnings: number;
  isBanned: boolean;
  banReason: string;
  rewardNote: string;
  updatedAt?: unknown;
}

export interface PvpEvent {
  id: string;
  attackerUid: string;
  attackerName: string;
  attackerIp: string;
  targetUid: string;
  targetName: string;
  targetIp: string;
  type: 'steal' | 'miner' | 'spy' | 'failed';
  btcAmount: number;
  createdAt?: unknown;
}

export interface HackerGroup {
  id: string;
  name: string;
  tag: string;
  description: string;
  leaderUid: string;
  memberUids: string[];
  power: number;
  defenseBonus: number;
  activeMissionTitle: string;
  activeMissionGoal: number;
  activeMissionProgress: number;
  activeMissionRewardBtc: number;
  completedMissionsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdminActionType = 'warn' | 'fine' | 'ban' | 'unban' | 'reward_btc' | 'boost_software';

export interface AdminLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  targetUid: string;
  targetName: string;
  actionType: AdminActionType;
  amount: number;
  reason: string;
  createdAt?: unknown;
}

export type AppearanceTheme = 'obsidian' | 'matrix' | 'slate' | 'light';
export type UiFontChoice = 'Plus Jakarta Sans' | 'Manrope' | 'Outfit';
export type MonoFontChoice = 'JetBrains Mono' | 'IBM Plex Mono' | 'Fira Code';
export type FontSizeChoice = 'sm' | 'md' | 'lg';
export type AccentColorChoice = 'emerald' | 'amber' | 'sky' | 'rose' | 'violet';

export interface AppearancePreferences {
  theme: AppearanceTheme;
  uiFont: UiFontChoice;
  monoFont: MonoFontChoice;
  fontSize: FontSizeChoice;
  accentColor: AccentColorChoice;
}

export interface UserProfileData {
  username: string;
  displayName: string;
  bio: string;
  email: string;
  phone: string;
  fullName: string;
  city: string;
}

export type SkillBranch = 'recon' | 'exploit' | 'crypto' | 'stealth';

export interface SkillNode {
  id: string;
  branch: SkillBranch;
  tier: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  costXp: number;
  requires?: string;
  effectLabel: string;
}

export interface HardwareUpgrade {
  id: string;
  name: string;
  category: 'cpu' | 'network' | 'scrubber';
  description: string;
  costCredits: number;
  effectLabel: string;
  requiresId?: string;
}

export interface ServerPort {
  port: number;
  protocol: 'tcp' | 'udp';
  service: string;
  version: string;
  cve?: string;
  requiredExploitLevel?: number;
  isHoneypot?: boolean;
  exploited?: boolean;
}

export interface VirtualFile {
  name: string;
  path: string; // Full path e.g. /var/notes/dispatch_notes.txt
  permissions: string;
  size: string;
  owner: string;
  content: string;
  encryptedLevel?: number; // 0 or undefined = plain, 1..5 = requires decrypt skill or mini-game
  decrypted?: boolean;
  decryptedContent?: string;
  lootValue?: number; // Credits if sold on darknet
  isLog?: boolean;
  isPatched?: boolean;
  revealsServerIds?: string[]; // Server IDs unlocked upon reading
}

export interface CorporateServer {
  id: string;
  corpId: string;
  hostname: string;
  ip: string;
  role: string;
  description: string;
  securityLevel: 1 | 2 | 3 | 4 | 5;
  firewallLevel: 0 | 1 | 2 | 3 | 4 | 5;
  traceRatePerSec: number; // Base trace % added per second when breached/active
  discoveredByDefault: boolean;
  sshPassword?: string;
  ports: ServerPort[];
  files: VirtualFile[];
}

export interface Corporation {
  id: string;
  name: string;
  sector: string;
  tier: 1 | 2 | 3 | 4 | 5;
  domain: string;
  description: string;
  headquarters: string;
}

export interface ProxyNode {
  id: string;
  name: string;
  location: string;
  ip: string;
  traceReduction: number; // e.g. 0.15 = 15%
  unlockCost: number;
}

export type ObjectiveActionType =
  | 'scan'
  | 'breach'
  | 'read'
  | 'decrypt'
  | 'download'
  | 'upload'
  | 'patch'
  | 'purge'
  | 'clear_logs'
  | 'publish';

export interface MissionObjective {
  id: string;
  actionKey: string; // Deterministic key e.g. "breach:aether-gate"
  description: string;
  hint: string;
}

export interface StoryMission {
  id: string;
  stageNumber: number;
  title: string;
  corpId: string;
  client: string;
  briefing: string;
  rewardCredits: number;
  rewardXp: number;
  objectives: MissionObjective[];
}

export interface SideContract {
  id: string;
  title: string;
  corpId: string;
  targetServerId: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  actionKey: string;
  rewardCredits: number;
  rewardXp: number;
}

export interface TerminalLine {
  id: string;
  type: 'input' | 'output' | 'success' | 'warning' | 'error' | 'system' | 'code';
  prompt?: string;
  text: string;
}

export interface LootItem {
  filePath: string;
  fileName: string;
  serverId: string;
  serverHostname: string;
  valueCredits: number;
  sold: boolean;
  preview: string;
}

export interface ActiveMiniGame {
  type: 'firewall' | 'decrypt';
  serverId: string;
  targetPath?: string; // for decrypt
  difficulty: number;
  targetSequence: string[];
  matrix: string[][];
  selectedCoords: Array<{ r: number; c: number }>;
  attemptsLeft: number;
}

export interface ServerRuntimeState {
  discovered: boolean;
  scanned: boolean;
  firewallBypassed: boolean;
  compromised: boolean;
  logsCleared: boolean;
  exploitedPorts: number[];
  decryptedPaths: string[];
  patchedPaths: string[];
  purgedPaths: string[];
  uploadedPayloads: string[];
}

export interface PlayerStats {
  level: number;
  xp: number;
  availableSkillXp: number;
  credits: number;
  reputation: number;
  serversHacked: number;
  filesExfiltrated: number;
  tracesEvaded: number;
}

export interface GameState {
  phase: GamePhase;
  activeTab: WorkspaceTab;
  stats: PlayerStats;
  unlockedSkills: string[];
  purchasedHardware: string[];
  unlockedProxies: string[];
  activeProxyIds: string[];
  currentServerId: string | null; // null = local kali workstation
  currentDir: string;
  focusedTargetId: string | null; // IP/Server currently targeted in inspector
  tracePercent: number;
  traceActive: boolean;
  emergencyKillSwitchUsed: boolean;
  serverStates: Record<string, ServerRuntimeState>;
  completedActions: string[];
  currentMissionIndex: number;
  completedSideContracts: string[];
  lootInventory: LootItem[];
  terminalHistory: TerminalLine[];
  commandHistory: string[];
  activeMiniGame: ActiveMiniGame | null;
  soundEnabled: boolean;
}
