import React, { useEffect, useRef, useState } from 'react';
import { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import { X, Smartphone, Mail, Chrome, Loader2, ArrowLeft } from 'lucide-react';
import {
  registerWithEmail,
  sendUkrainePhoneCode,
  signInWithEmail,
  signInWithGoogle,
} from '../services/userService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type AuthTab = 'google' | 'phone' | 'email';

function mapAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Этот способ входа отключён в настройках Firebase Console (Authentication -> Sign-in method). Включите провайдер в консоли Firebase.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Окно входа Google было закрыто до завершения авторизации.';
  }
  if (msg.includes('auth/invalid-phone-number')) {
    return 'Неверный формат номера телефона. Используйте 9 цифр после +380.';
  }
  if (msg.includes('auth/invalid-verification-code')) {
    return 'Неверный код подтверждения из SMS.';
  }
  if (msg.includes('auth/user-not-found') || msg.includes('auth/wrong-password') || msg.includes('auth/invalid-credential')) {
    return 'Неверный email или пароль.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Этот email уже зарегистрирован. Переключитесь на вкладку «Вход».';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Пароль слишком простой (минимум 6 символов).';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Слишком много попыток. Подождите немного перед повтором.';
  }
  return msg;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>('google');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Phone (+380) state
  const [phoneDigits, setPhoneDigits] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [sentToPhone, setSentToPhone] = useState<string | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const verifierRef = useRef<RecaptchaVerifier | null>(null);

  // Email / Password state
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginHandle, setLoginHandle] = useState('');

  useEffect(() => {
    return () => {
      if (verifierRef.current) {
        verifierRef.current.clear();
        verifierRef.current = null;
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onSuccess();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = phoneDigits.replace(/\D/g, '');
    if (cleaned.length !== 9) {
      setError('Введите ровно 9 цифр номера после кода +380 (например, 67 123 45 67).');
      return;
    }
    setLoading(true);
    try {
      if (verifierRef.current) {
        verifierRef.current.clear();
        verifierRef.current = null;
      }
      const { confirmation, normalizedPhone, verifier } = await sendUkrainePhoneCode(
        `+380${cleaned}`,
        'recaptcha-ukraine-container'
      );
      confirmationRef.current = confirmation;
      verifierRef.current = verifier;
      setSentToPhone(normalizedPhone);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationRef.current) return;
    setError(null);
    setLoading(true);
    try {
      await confirmationRef.current.confirm(smsCode.trim());
      onSuccess();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isRegisterMode) {
        await registerWithEmail(email, password, loginHandle);
      } else {
        await signInWithEmail(email, password);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const formatPhoneDisplay = (digits: string) => {
    const d = digits.replace(/\D/g, '').slice(0, 9);
    const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
    return parts.join(' ');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--app-text)]">
              Авторизация оператора
            </h2>
            <p className="text-xs text-[var(--app-muted)] mt-1">
              Синхронизация прогресса, профиля и настроек оформления
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно входа"
            className="p-1.5 text-[var(--app-muted)] hover:text-[var(--app-text)] rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Auth Method Selector */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--app-bg)] border border-[var(--app-border)] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setError(null);
            }}
            className={`py-2 px-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
              tab === 'google'
                ? 'bg-[var(--app-accent)] text-white'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <Chrome className="w-3.5 h-3.5 shrink-0" />
            <span>Google</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('phone');
              setError(null);
            }}
            className={`py-2 px-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
              tab === 'phone'
                ? 'bg-[var(--app-accent)] text-white'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>+380</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('email');
              setError(null);
            }}
            className={`py-2 px-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
              tab === 'email'
                ? 'bg-[var(--app-accent)] text-white'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>Пароль</span>
          </button>
        </div>

        {error && (
          <div className="p-3 text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg leading-relaxed">
            {error}
          </div>
        )}

        {/* Tab 1: Google */}
        {tab === 'google' && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              Быстрый и безопасный вход через учётную запись Google с мгновенным созданием облачного профиля.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Chrome className="w-4 h-4" />}
              <span>Войти через аккаунт Google</span>
            </button>
          </div>
        )}

        {/* Tab 2: Phone +380 (Ukraine) */}
        {tab === 'phone' && (
          <div className="space-y-4">
            {!sentToPhone ? (
              <form onSubmit={handleSendSms} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--app-text)] mb-1.5">
                    Мобильный номер (Украина +380)
                  </label>
                  <div className="flex items-center bg-[var(--app-bg)] border border-[var(--app-border)] rounded-lg overflow-hidden focus-within:border-[var(--app-accent)]">
                    <span className="px-3 py-2.5 text-sm font-mono font-semibold text-[var(--app-accent)] border-r border-[var(--app-border)] select-none bg-white/[0.02]">
                      UA +380
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={formatPhoneDisplay(phoneDigits)}
                      onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 9))}
                      placeholder="67 123 45 67"
                      className="flex-1 px-3 py-2.5 text-sm font-mono bg-transparent text-[var(--app-text)] placeholder:text-[var(--app-muted)] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Отправить SMS-код</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmSms} className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[var(--app-muted)]">
                  <span>Код отправлен на {sentToPhone}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSentToPhone(null);
                      setSmsCode('');
                    }}
                    className="text-[var(--app-accent)] hover:underline inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Изменить номер
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={smsCode}
                  onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-значный код из SMS"
                  className="w-full px-3 py-2.5 text-sm font-mono tracking-widest bg-[var(--app-bg)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
                <button
                  type="submit"
                  disabled={loading || smsCode.length < 6}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Подтвердить и войти</span>
                </button>
              </form>
            )}
            <div id="recaptcha-ukraine-container" />
          </div>
        )}

        {/* Tab 3: Email & Password */}
        {tab === 'email' && (
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--app-muted)]">
                {isRegisterMode ? 'Создание нового аккаунта' : 'Вход по email и паролю'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(!isRegisterMode);
                  setError(null);
                }}
                className="text-[var(--app-accent)] hover:underline font-medium"
              >
                {isRegisterMode ? 'Уже есть аккаунт? Войти' : 'Регистрация'}
              </button>
            </div>

            {isRegisterMode && (
              <div>
                <label className="block text-xs font-medium text-[var(--app-text)] mb-1">
                  Логин оператора
                </label>
                <input
                  type="text"
                  required
                  value={loginHandle}
                  onChange={(e) => setLoginHandle(e.target.value)}
                  placeholder="ghost_ua"
                  className="w-full px-3 py-2 text-sm bg-[var(--app-bg)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[var(--app-text)] mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@example.com"
                className="w-full px-3 py-2 text-sm bg-[var(--app-bg)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--app-text)] mb-1">
                Пароль
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                className="w-full px-3 py-2 text-sm bg-[var(--app-bg)] border border-[var(--app-border)] rounded-lg text-[var(--app-text)] focus:outline-none focus:border-[var(--app-accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isRegisterMode ? 'Зарегистрироваться' : 'Войти'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
