import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';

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

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readAccounts = (): StoredLocalAccount[] => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StoredLocalAccount[]) : [];
    } catch {
      return [];
    }
  };

  const writeAccounts = (list: StoredLocalAccount[]) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignora erro de quota
    }
  };

  const handleLocalSubmit = () => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      setError('Preencha usuário/e-mail e senha para continuar.');
      return;
    }

    const accounts = readAccounts();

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
      writeAccounts([...accounts, newAcc]);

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

    // Se ainda não existe nenhuma conta salva no navegador, cria automaticamente no primeiro acesso
    if (accounts.length === 0) {
      const firstAcc: StoredLocalAccount = {
        id: `local_${Date.now()}`,
        name: cleanEmail.split('@')[0],
        email: cleanEmail,
        password: cleanPassword,
      };
      writeAccounts([firstAcc]);
      onAuthenticated({
        id: firstAcc.id,
        name: firstAcc.name,
        email: firstAcc.email,
        provider: 'local',
      });
      return;
    }

    setError('Usuário ou senha inválidos.');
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
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="Usuário ou e-mail"
          placeholderTextColor="#9CA3AF"
        />

        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Senha"
            placeholderTextColor="#9CA3AF"
          />
          <TouchableOpacity
            style={styles.toggleVisibilityBtn}
            onPress={() => setShowPassword((prev) => !prev)}
            accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
          >
            <Text style={styles.toggleVisibilityText}>
              {showPassword ? 'Ocultar' : 'Ver'}
            </Text>
          </TouchableOpacity>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity style={styles.primaryBtn} onPress={handleLocalSubmit}>
          <Text style={styles.primaryBtnText}>
            {mode === 'login' ? 'Entrar no Álbum' : 'Cadastrar e Entrar'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: '100vh' as any,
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
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    marginBottom: 10,
    paddingRight: 6,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
  },
  toggleVisibilityBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  toggleVisibilityText: {
    color: '#FACC15',
    fontSize: 12,
    fontWeight: '700',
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
});