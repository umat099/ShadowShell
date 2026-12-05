import {
  ConfirmationResult,
  EmailAuthProvider,
  GoogleAuthProvider,
  RecaptchaVerifier,
  User,
  createUserWithEmailAndPassword,
  linkWithCredential,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import {
  AppearancePreferences,
  GameState,
  UserProfileData,
} from '../types/game';

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  theme: 'obsidian',
  uiFont: 'Plus Jakarta Sans',
  monoFont: 'JetBrains Mono',
  fontSize: 'md',
  accentColor: 'emerald',
};

export const DEFAULT_PROFILE: UserProfileData = {
  username: 'ghost_op',
  displayName: 'Оператор Ghost',
  bio: '',
  email: '',
  phone: '',
  fullName: '',
  city: '',
};

function sanitizeUsername(raw: string, fallbackUid: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-.]/g, '_')
    .slice(0, 32);
  if (cleaned.length >= 2) return cleaned;
  return `op_${fallbackUid.slice(0, 8)}`;
}

export function normalizeUkrainePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('380') && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return `+38${digits}`;
  }
  if (digits.length === 9) {
    return `+380${digits}`;
  }
  return null;
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function sendUkrainePhoneCode(
  rawPhone: string,
  containerId: string
): Promise<{ confirmation: ConfirmationResult; normalizedPhone: string; verifier: RecaptchaVerifier }> {
  const normalizedPhone = normalizeUkrainePhone(rawPhone);
  if (!normalizedPhone) {
    throw new Error('Введите корректный украинский номер в формате +380 XX XXX XX XX');
  }

  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error('Контейнер reCAPTCHA не найден');
  }
  container.innerHTML = '';

  const verifier = new RecaptchaVerifier(auth, containerId, {
    size: 'invisible',
  });

  try {
    const confirmation = await signInWithPhoneNumber(auth, normalizedPhone, verifier);
    return { confirmation, normalizedPhone, verifier };
  } catch (err) {
    verifier.clear();
    throw err;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const res = await signInWithEmailAndPassword(auth, email.trim(), password);
  return res.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  username: string
): Promise<User> {
  const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (username.trim()) {
    await updateProfile(res.user, { displayName: username.trim().slice(0, 64) });
  }
  return res.user;
}

export async function changeCurrentPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Для смены пароля аккаунт должен иметь привязанный email и пароль.');
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

export async function linkEmailPasswordToAccount(
  email: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Пользователь не авторизован.');
  const cred = EmailAuthProvider.credential(email.trim(), newPassword);
  await linkWithCredential(user, cred);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureAndLoadUserBundle(user: User): Promise<{
  profile: UserProfileData;
  preferences: AppearancePreferences;
  cloudSave: Partial<GameState> | null;
}> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  const privateInfoPath = `users/${uid}/private/info`;
  const prefsPath = `users/${uid}/private/preferences`;
  const savePath = `users/${uid}/saves/campaign`;

  let profile: UserProfileData = { ...DEFAULT_PROFILE };
  let preferences: AppearancePreferences = { ...DEFAULT_APPEARANCE };
  let cloudSave: Partial<GameState> | null = null;

  // 1. Public profile doc
  try {
    const profileRef = doc(db, 'users', uid);
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      const initialUsername = sanitizeUsername(
        user.displayName || user.email?.split('@')[0] || `op_${uid.slice(0, 6)}`,
        uid
      );
      const initialDisplay = (user.displayName || initialUsername).slice(0, 64);
      await setDoc(profileRef, {
        uid,
        username: initialUsername,
        displayName: initialDisplay,
        bio: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile.username = initialUsername;
      profile.displayName = initialDisplay;
    } else {
      const data = snap.data();
      profile.username = String(data.username || 'ghost_op');
      profile.displayName = String(data.displayName || 'Оператор Ghost');
      profile.bio = String(data.bio || '');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  // 2. Private PII doc
  try {
    const infoRef = doc(db, 'users', uid, 'private', 'info');
    const snap = await getDoc(infoRef);
    if (!snap.exists()) {
      const email = (user.email || '').slice(0, 120);
      const phone = (user.phoneNumber || '').slice(0, 24);
      const fullName = (user.displayName || '').slice(0, 80);
      await setDoc(infoRef, {
        uid,
        email,
        phone,
        fullName,
        city: '',
        updatedAt: serverTimestamp(),
      });
      profile.email = email;
      profile.phone = phone;
      profile.fullName = fullName;
    } else {
      const data = snap.data();
      profile.email = String(data.email || user.email || '');
      profile.phone = String(data.phone || user.phoneNumber || '');
      profile.fullName = String(data.fullName || '');
      profile.city = String(data.city || '');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privateInfoPath);
  }

  // 3. Appearance preferences doc
  try {
    const prefRef = doc(db, 'users', uid, 'private', 'preferences');
    const snap = await getDoc(prefRef);
    if (!snap.exists()) {
      await setDoc(prefRef, {
        uid,
        ...DEFAULT_APPEARANCE,
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      preferences = {
        theme: data.theme || DEFAULT_APPEARANCE.theme,
        uiFont: data.uiFont || DEFAULT_APPEARANCE.uiFont,
        monoFont: data.monoFont || DEFAULT_APPEARANCE.monoFont,
        fontSize: data.fontSize || DEFAULT_APPEARANCE.fontSize,
        accentColor: data.accentColor || DEFAULT_APPEARANCE.accentColor,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, prefsPath);
  }

  // 4. Cloud Save doc
  try {
    const saveRef = doc(db, 'users', uid, 'saves', 'campaign');
    const snap = await getDoc(saveRef);
    if (snap.exists()) {
      const data = snap.data();
      cloudSave = {
        stats: {
          level: Number(data.level || 1),
          xp: Number(data.xp || 0),
          availableSkillXp: Number(data.availableSkillXp || 0),
          credits: Number(data.credits || 300),
          reputation: Number(data.reputation || 0),
          serversHacked: Number(data.serversHacked || 0),
          filesExfiltrated: Number(data.filesExfiltrated || 0),
          tracesEvaded: Number(data.tracesEvaded || 0),
        },
        currentMissionIndex: Number(data.currentMissionIndex || 0),
        unlockedSkills: Array.isArray(data.unlockedSkills) ? data.unlockedSkills : [],
        purchasedHardware: Array.isArray(data.purchasedHardware) ? data.purchasedHardware : [],
        unlockedProxies: Array.isArray(data.unlockedProxies) ? data.unlockedProxies : ['proxy-tor-nl'],
        activeProxyIds: Array.isArray(data.activeProxyIds) ? data.activeProxyIds : [],
        completedActions: Array.isArray(data.completedActions) ? data.completedActions : [],
        completedSideContracts: Array.isArray(data.completedSideContracts)
          ? data.completedSideContracts
          : [],
        serverStates: data.serverStates || undefined,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, savePath);
  }

  return { profile, preferences, cloudSave };
}

export async function saveProfileAndPrivateInfo(
  uid: string,
  profile: UserProfileData
): Promise<UserProfileData> {
  const safeUsername = sanitizeUsername(profile.username, uid);
  const safeDisplay = (profile.displayName.trim() || safeUsername).slice(0, 64);
  const safeBio = profile.bio.trim().slice(0, 240);
  const safeEmail = profile.email.trim().slice(0, 120);
  const safePhone = profile.phone.trim().slice(0, 24);
  const safeFullName = profile.fullName.trim().slice(0, 80);
  const safeCity = profile.city.trim().slice(0, 64);

  const profileRef = doc(db, 'users', uid);
  try {
    await updateDoc(profileRef, {
      username: safeUsername,
      displayName: safeDisplay,
      bio: safeBio,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  const infoRef = doc(db, 'users', uid, 'private', 'info');
  try {
    await updateDoc(infoRef, {
      email: safeEmail,
      phone: safePhone,
      fullName: safeFullName,
      city: safeCity,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/info`);
  }

  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: safeDisplay }).catch(() => {});
  }

  return {
    username: safeUsername,
    displayName: safeDisplay,
    bio: safeBio,
    email: safeEmail,
    phone: safePhone,
    fullName: safeFullName,
    city: safeCity,
  };
}

export async function saveAppearancePreferences(
  uid: string,
  prefs: AppearancePreferences
): Promise<void> {
  const prefRef = doc(db, 'users', uid, 'private', 'preferences');
  try {
    const existing = await getDoc(prefRef);
    if (existing.exists()) {
      await updateDoc(prefRef, {
        ...prefs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(prefRef, {
        uid,
        ...prefs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/preferences`);
  }
}

export async function saveCloudGameState(uid: string, state: GameState): Promise<void> {
  const saveRef = doc(db, 'users', uid, 'saves', 'campaign');
  const payload = {
    uid,
    level: state.stats.level,
    xp: state.stats.xp,
    availableSkillXp: state.stats.availableSkillXp,
    credits: state.stats.credits,
    reputation: state.stats.reputation,
    serversHacked: state.stats.serversHacked,
    filesExfiltrated: state.stats.filesExfiltrated,
    tracesEvaded: state.stats.tracesEvaded,
    currentMissionIndex: state.currentMissionIndex,
    unlockedSkills: state.unlockedSkills.slice(0, 32),
    purchasedHardware: state.purchasedHardware.slice(0, 16),
    unlockedProxies: state.unlockedProxies.slice(0, 16),
    activeProxyIds: state.activeProxyIds.slice(0, 8),
    completedActions: state.completedActions.slice(0, 128),
    completedSideContracts: state.completedSideContracts.slice(0, 16),
    serverStates: state.serverStates,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(saveRef);
    if (snap.exists()) {
      const { uid: _omit, ...updateFields } = payload;
      await updateDoc(saveRef, updateFields);
    } else {
      await setDoc(saveRef, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/saves/campaign`);
  }
}
