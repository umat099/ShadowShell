import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  UserCheck,
  KeyRound,
  Palette,
  Save,
  LogOut,
  LogIn,
  CloudUpload,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_APPEARANCE,
  changeCurrentPassword,
  linkEmailPasswordToAccount,
  logoutUser,
  saveProfileAndPrivateInfo,
} from '../services/userService';
import {
  AccentColorChoice,
  AppearancePreferences,
  AppearanceTheme,
  FontSizeChoice,
  MonoFontChoice,
  UiFontChoice,
  UserProfileData,
} from '../types/game';

interface ProfileAndSettingsViewProps {
  user: User | null;
  profile: UserProfileData;
  appearance: AppearancePreferences;
  onUpdateProfile: (next: UserProfileData) => void;
  onUpdateAppearance: (next: AppearancePreferences) => void;
  onOpenAuthModal: () => void;
  onSyncCloudNow: () => Promise<void>;
}

const THEMES: Array<{ id: AppearanceTheme; label: string; swatch: string }> = [
  { id: 'obsidian', label: 'Обсидиан', swatch: '#0A0D12' },
  { id: 'matrix', label: 'Ночной фосфор', swatch: '#030805' },
  { id: 'slate', label: 'Графит', swatch: '#0F172A' },
  { id: 'light', label: 'Светлая консоль', swatch: '#F4F6F9' },
];

const ACCENTS: Array<{ id: AccentColorChoice; label: string; hex: string }> = [
  { id: 'emerald', label: 'Изумрудный', hex: '#10B981' },
  { id: 'amber', label: 'Янтарный', hex: '#F59E0B' },
  { id: 'sky', label: 'Лазурный', hex: '#0EA5E9' },
  { id: 'rose', label: 'Рубиновый', hex: '#F43F5E' },
  { id: 'violet', label: 'Индиго', hex: '#8B5CF6' },
];

const UI_FONTS: UiFontChoice[] = ['Plus Jakarta Sans', 'Manrope', 'Outfit'];
const MONO_FONTS: MonoFontChoice[] = ['JetBrains Mono', 'IBM Plex Mono', 'Fira Code'];
const FONT_SIZES: Array<{ id: FontSizeChoice; label: string }> = [
  { id: 'sm', label: 'Компактный' },
  { id: 'md', label: 'Стандартный' },
  { id: 'lg', label: 'Крупный' },
];

export function ProfileAndSettingsView({
  user,
  profile,
  appearance,
  onUpdateProfile,
  onUpdateAppearance,
  onOpenAuthModal,
  onSyncCloudNow,
}: ProfileAndSettingsViewProps) {
  const [form, setForm] = useState<UserProfileData>(profile);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Change / Link state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [linkEmail, setLinkEmail] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [syncingCloud, setSyncingCloud] = useState(false);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const hasPasswordProvider =
    user?.providerData?.some((p) => p.providerId === 'password') ?? false;

  const providerLabels =
    user?.providerData?.map((p) => {
      if (p.providerId === 'google.com') return 'Google Аккаунт';
      if (p.providerId === 'phone') return `Телефон (${user.phoneNumber || '+380'})`;
      if (p.providerId === 'password') return 'Email и пароль';
      return p.providerId;
    }) || [];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (form.username.trim().length < 2) {
      setProfileMsg({ type: 'err', text: 'Логин должен содержать минимум 2 символа.' });
      return;
    }
    setSavingProfile(true);
    try {
      if (user) {
        const saved = await saveProfileAndPrivateInfo(user.uid, form);
        onUpdateProfile(saved);
        setProfileMsg({ type: 'ok', text: 'Личные данные и логин сохранены в облаке.' });
      } else {
        onUpdateProfile(form);
        setProfileMsg({ type: 'ok', text: 'Профиль сохранён локально. Войдите в аккаунт для облачной синхронизации.' });
      }
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Ошибка сохранения профиля.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (newPwd.length < 6) {
      setPwdMsg({ type: 'err', text: 'Новый пароль должен быть не короче 6 символов.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdMsg({ type: 'err', text: 'Новые пароли не совпадают.' });
      return;
    }
    setSavingPwd(true);
    try {
      if (hasPasswordProvider) {
        await changeCurrentPassword(currentPwd, newPwd);
        setPwdMsg({ type: 'ok', text: 'Пароль успешно изменён.' });
      } else {
        const targetEmail = linkEmail.trim() || user?.email || form.email;
        if (!targetEmail) {
          setPwdMsg({ type: 'err', text: 'Укажите Email для привязки пароля к аккаунту.' });
          setSavingPwd(false);
          return;
        }
        await linkEmailPasswordToAccount(targetEmail, newPwd);
        setPwdMsg({ type: 'ok', text: 'Email и пароль успешно привязаны к вашему аккаунту.' });
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/wrong-password') || msg.includes('auth/invalid-credential')) {
        setPwdMsg({ type: 'err', text: 'Неверный текущий пароль.' });
      } else if (msg.includes('auth/requires-recent-login')) {
        setPwdMsg({ type: 'err', text: 'В целях безопасности перезайдите в аккаунт перед сменой пароля.' });
      } else {
        setPwdMsg({ type: 'err', text: msg });
      }
    } finally {
      setSavingPwd(false);
    }
  };

  const handleCloudSync = async () => {
    setSyncingCloud(true);
    try {
      await onSyncCloudNow();
      setProfileMsg({ type: 'ok', text: 'Игровой прогресс синхронизирован с облаком.' });
    } catch {
      setProfileMsg({ type: 'err', text: 'Не удалось синхронизировать прогресс.' });
    } finally {
      setSyncingCloud(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Header & Account Banner */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
            Профиль, безопасность и внешний вид
          </h1>
          <div className="text-xs text-[var(--app-muted)] flex flex-wrap items-center gap-2">
            {user ? (
              <>
                <span className="text-[var(--app-accent)] font-medium">
                  Авторизован: {form.username}
                </span>
                {providerLabels.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Способы входа: {providerLabels.join(', ')}</span>
                  </>
                )}
              </>
            ) : (
              <span>Гостевая сессия (данные хранятся только в этом браузере)</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                disabled={syncingCloud}
                onClick={handleCloudSync}
                className="px-4 py-2 text-xs font-medium bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[var(--app-text)] rounded-lg hover:border-[var(--app-accent)] transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <CloudUpload className="w-4 h-4 text-[var(--app-accent)]" />
                <span>{syncingCloud ? 'Синхронизация...' : 'Сохранить в облако'}</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="px-4 py-2 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg hover:bg-red-500/20 transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span>Выйти</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-4 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center gap-2 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Войти (Google / +380 / Пароль)</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Personal Data & Password Security (6 cols) */}
        <div className="lg:col-span-6 space-y-6">
          {/* Personal Data & Login Form */}
          <form
            onSubmit={handleSaveProfile}
            className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)] pb-3 border-b border-[var(--app-border)]">
              <UserCheck className="w-4 h-4 text-[var(--app-accent)]" />
              <span>Личные данные и логин</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                  Логин / Позывной в терминале
                </label>
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="ghost_ua"
                  className="w-full px-3 py-2 text-sm font-mono bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                  Отображаемое имя
                </label>
                <input
                  type="text"
                  required
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  placeholder="Оператор Ghost"
                  className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                  ФИО / Полное имя
                </label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Имя и фамилия"
                  className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                  Город / Локация
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Киев / Львов / Одесса"
                  className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="operator@domain.com"
                  className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                  Телефон (+380)
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+380671234567"
                  className="w-full px-3 py-2 text-sm font-mono bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                О себе / Заметка оператора
              </label>
              <textarea
                rows={2}
                maxLength={240}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Специализация: пентест, реверс-инжиниринг..."
                className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)] resize-none"
              />
            </div>

            {profileMsg && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  profileMsg.type === 'ok'
                    ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                    : 'text-red-400 bg-red-500/10 border-red-500/30'
                }`}
              >
                {profileMsg.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingProfile ? 'Сохранение...' : 'Сохранить данные'}</span>
              </button>
            </div>
          </form>

          {/* Security & Password Change */}
          <form
            onSubmit={handlePasswordChange}
            className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)] pb-3 border-b border-[var(--app-border)]">
              <KeyRound className="w-4 h-4 text-[var(--app-accent)]" />
              <span>
                {hasPasswordProvider ? 'Смена пароля' : 'Установка пароля для аккаунта'}
              </span>
            </div>

            {!user ? (
              <p className="text-xs text-[var(--app-muted)]">
                Войдите в аккаунт через Google, номер +380 или Email, чтобы управлять паролем и безопасностью.
              </p>
            ) : (
              <>
                {hasPasswordProvider ? (
                  <div>
                    <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                      Текущий пароль
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      placeholder="Введите текущий пароль"
                      className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                      Email для входа по паролю
                    </label>
                    <input
                      type="email"
                      required
                      value={linkEmail || user.email || form.email}
                      onChange={(e) => setLinkEmail(e.target.value)}
                      placeholder="operator@domain.com"
                      className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                      Новый пароль
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      placeholder="Минимум 6 символов"
                      className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--app-muted)] mb-1">
                      Подтвердите пароль
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      placeholder="Повторите новый пароль"
                      className="w-full px-3 py-2 text-sm bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                    />
                  </div>
                </div>

                {pwdMsg && (
                  <div
                    className={`p-3 rounded-lg text-xs border ${
                      pwdMsg.type === 'ok'
                        ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                        : 'text-red-400 bg-red-500/10 border-red-500/30'
                    }`}
                  >
                    {pwdMsg.text}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingPwd}
                    className="px-4 py-2 text-xs font-semibold bg-[var(--app-surface-2)] border border-[var(--app-border)] hover:border-[var(--app-accent)] text-[var(--app-text)] rounded-lg transition-colors disabled:opacity-50"
                  >
                    {savingPwd
                      ? 'Обновление...'
                      : hasPasswordProvider
                      ? 'Обновить пароль'
                      : 'Привязать пароль'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>

        {/* Right Column: Appearance, Fonts, Size, Color (6 cols) */}
        <div className="lg:col-span-6 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--app-border)]">
            <div className="flex items-center gap-2 text-base font-semibold text-[var(--app-text)]">
              <Palette className="w-4 h-4 text-[var(--app-accent)]" />
              <span>Настройки внешнего вида</span>
            </div>
            <button
              type="button"
              onClick={() => onUpdateAppearance(DEFAULT_APPEARANCE)}
              className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сбросить</span>
            </button>
          </div>

          {/* Theme Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--app-muted)]">
              Тема интерфейса
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {THEMES.map((t) => {
                const active = appearance.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateAppearance({ ...appearance, theme: t.id })}
                    className={`p-3 rounded-lg border text-left transition-colors space-y-2 ${
                      active
                        ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-2)] hover:border-[var(--app-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="w-5 h-5 rounded border border-white/20"
                        style={{ backgroundColor: t.swatch }}
                      />
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--app-accent)]" />}
                    </div>
                    <div className="text-xs font-medium text-[var(--app-text)] truncate">
                      {t.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--app-muted)]">
              Акцентный цвет
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {ACCENTS.map((acc) => {
                const active = appearance.accentColor === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => onUpdateAppearance({ ...appearance, accentColor: acc.id })}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
                      active
                        ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] hover:text-[var(--app-text)]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: acc.hex }}
                    />
                    <span className="truncate">{acc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fonts: UI & Terminal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[var(--app-muted)]">
                Шрифт интерфейса
              </label>
              <div className="space-y-1.5">
                {UI_FONTS.map((f) => {
                  const active = appearance.uiFont === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => onUpdateAppearance({ ...appearance, uiFont: f })}
                      style={{ fontFamily: `"${f}", sans-serif` }}
                      className={`w-full px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center justify-between transition-colors ${
                        active
                          ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
                    >
                      <span>{f}</span>
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--app-accent)]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[var(--app-muted)]">
                Шрифт консоли
              </label>
              <div className="space-y-1.5">
                {MONO_FONTS.map((f) => {
                  const active = appearance.monoFont === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => onUpdateAppearance({ ...appearance, monoFont: f })}
                      style={{ fontFamily: `"${f}", monospace` }}
                      className={`w-full px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center justify-between transition-colors ${
                        active
                          ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
                    >
                      <span>{f}</span>
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--app-accent)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Font Size */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--app-muted)]">
              Размер шрифта
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FONT_SIZES.map((sz) => {
                const active = appearance.fontSize === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => onUpdateAppearance({ ...appearance, fontSize: sz.id })}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] hover:text-[var(--app-text)]'
                    }`}
                  >
                    {sz.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Console Preview */}
          <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
            <div className="text-xs font-medium text-[var(--app-muted)]">
              Предпросмотр консоли
            </div>
            <div
              className="bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3.5 space-y-1"
              style={{
                fontFamily: `var(--font-mono)`,
                fontSize: `var(--terminal-size)`,
              }}
            >
              <div>
                <span className="text-[var(--app-accent)] font-semibold">
                  {form.username || 'ghost'}@shadow-os:~$
                </span>{' '}
                <span className="text-[var(--app-text)]">nmap 192.168.14.2</span>
              </div>
              <div className="text-[var(--app-muted)]">
                22/tcp open ssh OpenSSH 7.4p1 [CVE-2018-15473]
              </div>
              <div className="text-[var(--app-accent)]">
                [OK] Сессия установлена. Профиль оформлен в реальном времени.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
