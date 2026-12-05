import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { GROUP_MISSIONS_POOL } from '../data/softwareCatalog';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  AdminActionType,
  AdminLog,
  AttackSoftwareMap,
  DefenseSoftwareMap,
  HackerGroup,
  PvpEvent,
  PvpNode,
} from '../types/game';

export const DEFAULT_DEFENSE: DefenseSoftwareMap = {
  firewall: 1,
  encryptor: 0,
  antivirus: 0,
  locker: 0,
};

export const DEFAULT_ATTACK: AttackSoftwareMap = {
  bypasser: 1,
  cracker: 0,
  miner: 0,
  spyware: 0,
  decompiler: 0,
};

/**
 * Deterministic immutable IP assignment per UID (172.24.X.Y).
 * Stored once on node creation and locked by Firestore Rules.
 */
export function generateImmutableIp(uid: string): string {
  let h1 = 0;
  let h2 = 0;
  for (let i = 0; i < uid.length; i++) {
    const code = uid.charCodeAt(i);
    h1 = (h1 * 31 + code) % 253;
    h2 = (h2 * 17 + code * 3) % 253;
  }
  return `172.24.${h1 + 1}.${h2 + 1}`;
}

function roundBtc(n: number): number {
  return Math.max(0, Math.round(n * 1000) / 1000);
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.email === 'ram3es.qfs@gmail.com' && user.emailVerified) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureAndLoadPvpNode(
  user: User,
  username: string
): Promise<PvpNode> {
  const path = `pvpNodes/${user.uid}`;
  const ref = doc(db, 'pvpNodes', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const trimmed = username.trim();
      const safeName = trimmed.length >= 2 ? trimmed.slice(0, 32) : `op_${user.uid.slice(0, 6)}`;
      const newNode: PvpNode = {
        uid: user.uid,
        username: safeName,
        ipAddress: generateImmutableIp(user.uid),
        btcBalance: 1.5, // Starter BTC for PvP & Software Shop
        defense: { ...DEFAULT_DEFENSE },
        attack: { ...DEFAULT_ATTACK },
        activeMiners: 0,
        infectedByUid: '',
        groupId: '',
        groupName: '',
        groupDefenseBonus: 0,
        warnings: 0,
        isBanned: false,
        banReason: '',
        rewardNote: '',
      };
      await setDoc(ref, {
        ...newNode,
        updatedAt: serverTimestamp(),
      });
      return newNode;
    }
    return snap.data() as PvpNode;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function syncOwnPvpNode(
  uid: string,
  patch: Partial<
    Pick<
      PvpNode,
      | 'username'
      | 'btcBalance'
      | 'defense'
      | 'attack'
      | 'activeMiners'
      | 'infectedByUid'
      | 'groupId'
      | 'groupName'
      | 'groupDefenseBonus'
    >
  >
): Promise<void> {
  const path = `pvpNodes/${uid}`;
  try {
    const cleanPatch: Record<string, unknown> = { ...patch };
    if (typeof cleanPatch.username === 'string') {
      const trimmed = cleanPatch.username.trim();
      if (trimmed.length >= 2) {
        cleanPatch.username = trimmed.slice(0, 32);
      } else {
        delete cleanPatch.username;
      }
    }
    if (typeof cleanPatch.btcBalance === 'number') {
      cleanPatch.btcBalance = roundBtc(cleanPatch.btcBalance);
    }
    cleanPatch.updatedAt = serverTimestamp();
    await updateDoc(doc(db, 'pvpNodes', uid), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAllPvpNodes(forAdmin = false): Promise<PvpNode[]> {
  const path = 'pvpNodes';
  try {
    const q = forAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('isBanned', '==', false), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PvpNode);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPvpEvents(uid: string): Promise<PvpEvent[]> {
  const path = 'pvpEvents';
  try {
    const qInc = query(collection(db, path), where('targetUid', '==', uid), limit(20));
    const qOut = query(collection(db, path), where('attackerUid', '==', uid), limit(20));
    const [incSnap, outSnap] = await Promise.all([getDocs(qInc), getDocs(qOut)]);
    const map = new Map<string, PvpEvent>();
    for (const d of [...incSnap.docs, ...outSnap.docs]) {
      map.set(d.id, d.data() as PvpEvent);
    }
    return Array.from(map.values()).sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface HackOutcome {
  success: boolean;
  stolenBtc: number;
  minerPlanted: boolean;
  message: string;
  attackPower: number;
  defensePower: number;
}

export async function executePvpAttack(
  attacker: PvpNode,
  target: PvpNode,
  mode: 'steal' | 'miner'
): Promise<HackOutcome> {
  if (attacker.isBanned) {
    throw new Error('Ваш аккаунт заблокирован администратором.');
  }
  if (target.isBanned) {
    throw new Error('Узел цели заблокирован администратором и недоступен для атак.');
  }
  if (attacker.uid === target.uid) {
    throw new Error('Нельзя атаковать собственный IP.');
  }

  const attackPower =
    attacker.attack.bypasser * 12 +
    attacker.attack.cracker * 12 +
    attacker.attack.decompiler * 10 +
    attacker.attack.spyware * 4;

  const defensePower =
    target.defense.firewall * 12 +
    target.defense.encryptor * 12 +
    target.defense.locker * 10 +
    target.groupDefenseBonus;

  const success = attackPower >= defensePower;
  const eventId = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (!success) {
    // Log failed attempt
    try {
      await setDoc(doc(db, 'pvpEvents', eventId), {
        id: eventId,
        attackerUid: attacker.uid,
        attackerName: attacker.username,
        attackerIp: attacker.ipAddress,
        targetUid: target.uid,
        targetName: target.username,
        targetIp: target.ipAddress,
        type: 'failed',
        btcAmount: 0,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `pvpEvents/${eventId}`);
    }
    return {
      success: false,
      stolenBtc: 0,
      minerPlanted: false,
      attackPower,
      defensePower,
      message: `Атака отбита! Ваша мощь (${attackPower}) ниже защиты узла ${target.ipAddress} (${defensePower}). Улучшите Bypasser, Cracker или Decompiler.`,
    };
  }

  const batch = writeBatch(db);
  let stolenBtc = 0;
  let minerPlanted = false;

  if (mode === 'steal') {
    const baseRate = 0.22 + attacker.attack.decompiler * 0.04;
    const lockReduction = target.defense.locker * 0.04;
    const stealFraction = Math.min(0.6, Math.max(0.08, baseRate - lockReduction));
    stolenBtc = roundBtc(target.btcBalance * stealFraction);
    if (stolenBtc > target.btcBalance) stolenBtc = target.btcBalance;

    const newTargetBtc = roundBtc(target.btcBalance - stolenBtc);
    const newAttackerBtc = roundBtc(attacker.btcBalance + stolenBtc);

    batch.update(doc(db, 'pvpNodes', target.uid), {
      btcBalance: newTargetBtc,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'pvpNodes', attacker.uid), {
      btcBalance: newAttackerBtc,
      updatedAt: serverTimestamp(),
    });
  } else {
    if (attacker.attack.miner < 1) {
      throw new Error('Купите программу Miner в магазине, чтобы внедрять майнеры.');
    }
    minerPlanted = true;
    const nextMiners = Math.min(20, (target.activeMiners || 0) + 1);
    const bonusSteal = roundBtc(Math.min(target.btcBalance, 0.05 * attacker.attack.miner));
    stolenBtc = bonusSteal;

    batch.update(doc(db, 'pvpNodes', target.uid), {
      btcBalance: roundBtc(target.btcBalance - bonusSteal),
      activeMiners: nextMiners,
      infectedByUid: attacker.uid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'pvpNodes', attacker.uid), {
      btcBalance: roundBtc(attacker.btcBalance + bonusSteal),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'pvpEvents', eventId), {
    id: eventId,
    attackerUid: attacker.uid,
    attackerName: attacker.username,
    attackerIp: attacker.ipAddress,
    targetUid: target.uid,
    targetName: target.username,
    targetIp: target.ipAddress,
    type: mode === 'miner' ? 'miner' : 'steal',
    btcAmount: stolenBtc,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'pvpNodes/batch');
  }

  return {
    success: true,
    stolenBtc,
    minerPlanted,
    attackPower,
    defensePower,
    message:
      mode === 'miner'
        ? `Взломан ${target.username} (${target.ipAddress})! Внедрён скрытый Miner и получено ${stolenBtc} BTC.`
        : `Взломан ${target.username} (${target.ipAddress})! Похищено ${stolenBtc} BTC.`,
  };
}

export async function runAntivirusCleanup(node: PvpNode): Promise<number> {
  if (node.defense.antivirus < 1) {
    throw new Error('Купите программу Antivirus в магазине для очистки узла.');
  }
  const removed = node.activeMiners;
  await syncOwnPvpNode(node.uid, {
    activeMiners: 0,
    infectedByUid: '',
  });
  return removed;
}

// ================= HACKER GROUPS =================

export async function fetchAllGroups(): Promise<HackerGroup[]> {
  const path = 'groups';
  try {
    const q = query(collection(db, path), where('activeMissionGoal', '>=', 1), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as HackerGroup);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createHackerGroup(
  leaderNode: PvpNode,
  name: string,
  tag: string,
  description: string
): Promise<HackerGroup> {
  const groupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const mission = GROUP_MISSIONS_POOL[0];
  const memberPower =
    (leaderNode.attack.bypasser +
      leaderNode.attack.cracker +
      leaderNode.defense.firewall +
      leaderNode.defense.encryptor) *
    15;

  const group: HackerGroup = {
    id: groupId,
    name: name.trim().slice(0, 40),
    tag: tag.trim().toUpperCase().slice(0, 8),
    description: description.trim().slice(0, 240),
    leaderUid: leaderNode.uid,
    memberUids: [leaderNode.uid],
    power: Math.max(25, memberPower),
    defenseBonus: 10,
    activeMissionTitle: mission.title,
    activeMissionGoal: mission.goal,
    activeMissionProgress: 0,
    activeMissionRewardBtc: mission.rewardBtc,
    completedMissionsCount: 0,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId), {
    ...group,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'pvpNodes', leaderNode.uid), {
    groupId,
    groupName: group.name,
    groupDefenseBonus: group.defenseBonus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}`);
  }
  return group;
}

export async function joinHackerGroup(node: PvpNode, group: HackerGroup): Promise<void> {
  if (group.memberUids.includes(node.uid)) return;
  if (group.memberUids.length >= 20) {
    throw new Error('Группа переполнена (максимум 20 участников).');
  }

  const nextMembers = [...group.memberUids, node.uid];
  const nextDefenseBonus = Math.min(50, 8 + nextMembers.length * 4);
  const nextPower = group.power + 30;

  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', group.id), {
    memberUids: nextMembers,
    power: nextPower,
    defenseBonus: nextDefenseBonus,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'pvpNodes', node.uid), {
    groupId: group.id,
    groupName: group.name,
    groupDefenseBonus: nextDefenseBonus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
  }
}

export async function leaveHackerGroup(node: PvpNode, group: HackerGroup): Promise<void> {
  const nextMembers = group.memberUids.filter((id) => id !== node.uid);
  const nextDefenseBonus = Math.min(50, Math.max(0, 8 + nextMembers.length * 4));

  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', group.id), {
    memberUids: nextMembers,
    power: Math.max(0, group.power - 30),
    defenseBonus: nextDefenseBonus,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'pvpNodes', node.uid), {
    groupId: '',
    groupName: '',
    groupDefenseBonus: 0,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
  }
}

export async function contributeToGroupMission(
  node: PvpNode,
  group: HackerGroup
): Promise<{ completed: boolean; rewardBtc: number }> {
  const nextProgress = group.activeMissionProgress + 1;
  const completed = nextProgress >= group.activeMissionGoal;
  const batch = writeBatch(db);

  if (completed) {
    const nextPoolIdx = (group.completedMissionsCount + 1) % GROUP_MISSIONS_POOL.length;
    const nextMission = GROUP_MISSIONS_POOL[nextPoolIdx];
    const rewardPerMember = roundBtc(
      group.activeMissionRewardBtc / Math.max(1, group.memberUids.length)
    );

    batch.update(doc(db, 'groups', group.id), {
      activeMissionTitle: nextMission.title,
      activeMissionGoal: nextMission.goal,
      activeMissionProgress: 0,
      activeMissionRewardBtc: nextMission.rewardBtc,
      completedMissionsCount: group.completedMissionsCount + 1,
      power: group.power + 60,
      defenseBonus: Math.min(50, group.defenseBonus + 2),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'pvpNodes', node.uid), {
      btcBalance: roundBtc(node.btcBalance + rewardPerMember),
      groupDefenseBonus: Math.min(50, group.defenseBonus + 2),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
    return { completed: true, rewardBtc: rewardPerMember };
  } else {
    batch.update(doc(db, 'groups', group.id), {
      activeMissionProgress: nextProgress,
      power: group.power + 15,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
    return { completed: false, rewardBtc: 0 };
  }
}

// ================= ADMIN MODERATION =================

export async function adminApplyModeration(
  adminUser: User,
  target: PvpNode,
  actionType: AdminActionType,
  amount: number,
  reason: string
): Promise<void> {
  const logId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (actionType === 'warn') {
    patch.warnings = (target.warnings || 0) + 1;
    patch.banReason = reason.slice(0, 200);
  } else if (actionType === 'fine') {
    patch.btcBalance = roundBtc(Math.max(0, target.btcBalance - amount));
    patch.banReason = `Штраф: ${reason}`.slice(0, 200);
  } else if (actionType === 'ban') {
    patch.isBanned = true;
    patch.banReason = reason.slice(0, 200) || 'Нарушение правил сети';
  } else if (actionType === 'unban') {
    patch.isBanned = false;
    patch.banReason = '';
  } else if (actionType === 'reward_btc') {
    patch.btcBalance = roundBtc(target.btcBalance + amount);
    patch.rewardNote = reason.slice(0, 200) || `Начислено +${amount} BTC`;
  } else if (actionType === 'boost_software') {
    patch.defense = {
      ...target.defense,
      firewall: Math.min(10, target.defense.firewall + 1),
      encryptor: Math.min(10, target.defense.encryptor + 1),
    };
    patch.attack = {
      ...target.attack,
      bypasser: Math.min(10, target.attack.bypasser + 1),
      cracker: Math.min(10, target.attack.cracker + 1),
    };
    patch.rewardNote = reason.slice(0, 200) || 'Повышение софта от администратора';
  }

  batch.update(doc(db, 'pvpNodes', target.uid), patch);
  batch.set(doc(db, 'adminLogs', logId), {
    id: logId,
    adminUid: adminUser.uid,
    adminEmail: adminUser.email || 'admin',
    targetUid: target.uid,
    targetName: target.username,
    actionType,
    amount: Math.max(0, amount),
    reason: reason.slice(0, 200) || actionType,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `adminLogs/${logId}`);
  }
}

export async function fetchAdminLogs(uid: string, isAdmin: boolean): Promise<AdminLog[]> {
  const path = 'adminLogs';
  try {
    const q = isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(40))
      : query(collection(db, path), where('targetUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AdminLog)
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
