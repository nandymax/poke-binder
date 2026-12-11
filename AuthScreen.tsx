import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  provider: 'local' | 'google';
}

interface StoredLocalAccount {
  id: string;
  name: string;
  email: string;
  password: string;
}

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

const ACCOUNTS_STORAGE_KEY = 'poke_binder_accounts_v1';

// Opcional: cole aqui seu Client ID OAuth 2.0 do Google Cloud quando publicar
const GOOGLE_CLIENT_ID = '';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const readAccounts = async (): Promise<StoredLocalAccount[]> => {
    try {
      const raw = await AsyncStorage.getItem(ACCOUNTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
    } catch {
      return [];
    }
  };

  const writeAccounts = async (list: StoredLocalAccount[]): Promise<void> => {
    try {
      await AsyncStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignora erro de escrita no storage
    }
  };

  const handleLocalSubmit = async () => {
    if (submitting) return;
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      setError('Preencha usuário/e-mail e senha para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const accounts = await readAccounts();

      if (mode === 'register') {
        const displayName = name.trim() || cleanEmail.split('@')[0];
        if (cleanPassword.length < 4) {
          setError('A senha precisa ter pelo menos 4 caracteres.');
          return;
        }

        const exists = accounts.some((acc) => acc.email === cleanEmail);
        if (exists) {
          setError('Este usuário/e-mail já está cadastrado. Faça login.');
          return;
        }

        const newAcc: StoredLocalAccount = {
          id: `local_${Date.now()}`,
          name: displayName,
          email: cleanEmail,
          password: cleanPassword,
        };
        await writeAccounts([...accounts, newAcc]);

        onAuthenticated({
          id: newAcc.id,
          name: newAcc.name,
          email: newAcc.email,
          provider: 'local',
        });
        return;
      }

      // Modo Login
      const matched = accounts.find(
        (acc) => acc.email === cleanEmail && acc.password === cleanPassword
      );

      if (matched) {
        onAuthenticated({
          id: matched.id,
          name: matched.name,
          email: matched.email,
          provider: 'local',
        });
        return;
      }

      // Se ainda não existe nenhuma conta salva, cria automaticamente no primeiro acesso
      if (accounts.length === 0) {
        const firstAcc: StoredLocalAccount = {
          id: `local_${Date.now()}`,
          name: cleanEmail.split('@')[0],
          email: cleanEmail,
          password: cleanPassword,
        };
        await writeAccounts([firstAcc]);
        onAuthenticated({
          id: firstAcc.id,
          name: firstAcc.name,
          email: firstAcc.email,
          provider: 'local',
        });
        return;
      }

      setError('Usuário ou senha inválidos.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    setError(null);

    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof document !== 'undefined' &&
      GOOGLE_CLIENT_ID
    ) {
      setGoogleLoading(true);
      const scriptId = 'google-gsi-client';
      const initGoogle = () => {
        const g = (window as any).google;
        if (!g?.accounts?.id) {
          setGoogleLoading(false);
          setError('Não foi possível carregar o login do Google.');
          return;
        }
        g.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response: { credential?: string }) => {
            setGoogleLoading(false);
            if (!response.credential) {
              setError('Falha ao autenticar com o Google.');
              return;
            }
            try {
              const payload = JSON.parse(
                atob(
                  response.credential
                    .split('.')[1]
                    .replace(/-/g, '+')
                    .replace(/_/g, '/')
                )
              );
              onAuthenticated({
                id: `google_${payload.sub}`,
                name: payload.name || 'Colecionador Google',
                email: payload.email || 'google@poke-binder.app',
                provider: 'google',
              });
            } catch {
              setError('Não foi possível ler os dados da conta Google.');
            }
          },
        });
        g.accounts.id.prompt();
      };

      if (document.getElementById(scriptId)) {
        initGoogle();
      } else {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = initGoogle;
        script.onerror = () => {
          setGoogleLoading(false);
          setError('Erro de rede ao conectar com o Google.');
        };
        document.head.appendChild(script);
      }
      return;
    }

    onAuthenticated({
      id: 'google_trainer_default',
      name: 'Treinador Google',
      email: 'treinador@gmail.com',
      provider: 'google',
    });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>POKÉMON TCG</Text>
        </View>
        <Text style={styles.title}>Poke Binder</Text>
        <Text style={styles.subtitle}>
          {mode === 'login'
            ? 'Entre para acessar sua coleção e gravações'
            : 'Crie sua conta de colecionador'}
        </Text>

        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
            onPress={() => {
              setMode('login');
              setError(null);
            }}
          >
            <Text
              style={[
                styles.tabText,
                mode === 'login' && styles.tabTextActive,
              ]}
            >
              Entrar
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
            onPress={() => {
              setMode('register');
              setError(null);
            }}
          >
            <Text
              style={[
                styles.tabText,
                mode === 'register' && styles.tabTextActive,
              ]}
            >
              Criar Conta
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'register' && (
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Seu nome ou apelido"
            placeholderTextColor="#9CA3AF"
          />
        )}

        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="Usuário ou e-mail"
          placeholderTextColor="#9CA3AF"
        />

        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Senha"
          placeholderTextColor="#9CA3AF"
        />

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}
          disabled={submitting}
          onPress={handleLocalSubmit}
        >
          <Text style={styles.primaryBtnText}>
            {submitting
              ? 'Aguarde...'
              : mode === 'login'
              ? 'Entrar no Álbum'
              : 'Cadastrar e Entrar'}
          </Text>
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>ou</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity
          style={styles.googleBtn}
          disabled={googleLoading || submitting}
          onPress={handleGoogleLogin}
        >
          <Text style={styles.googleIcon}>G</Text>
          <Text style={styles.googleBtnText}>
            {googleLoading ? 'Conectando ao Google...' : 'Entrar com Google'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#334155',
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FACC15',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  badgeText: {
    color: '#0F172A',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    marginBottom: 16,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#334155',
  },
  tabText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
    marginBottom: 10,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    marginBottom: 10,
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 2,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#334155',
  },
  dividerText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 10,
  },
  googleIcon: {
    color: '#EA4335',
    fontSize: 16,
    fontWeight: '900',
  },
  googleBtnText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '700',
  },
});