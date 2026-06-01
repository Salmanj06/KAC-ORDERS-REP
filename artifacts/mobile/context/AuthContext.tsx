import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

const DOMAIN = process.env["EXPO_PUBLIC_DOMAIN"];
if (DOMAIN) {
  setBaseUrl(`https://${DOMAIN}`);
}

interface AuthState {
  token: string | null;
  username: string | null;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (token: string, username: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    token: null,
    username: null,
    isLoading: true,
  });

  useEffect(() => {
    (async () => {
      try {
        const [token, username] = await Promise.all([
          AsyncStorage.getItem("auth_token"),
          AsyncStorage.getItem("auth_username"),
        ]);
        setState({ token, username, isLoading: false });
        if (token) {
          setAuthTokenGetter(() => Promise.resolve(token));
        }
      } catch {
        setState({ token: null, username: null, isLoading: false });
      }
    })();
  }, []);

  const login = async (token: string, username: string) => {
    await AsyncStorage.setItem("auth_token", token);
    await AsyncStorage.setItem("auth_username", username);
    setAuthTokenGetter(() => Promise.resolve(token));
    setState({ token, username, isLoading: false });
  };

  const logout = async () => {
    await AsyncStorage.removeItem("auth_token");
    await AsyncStorage.removeItem("auth_username");
    setAuthTokenGetter(() => Promise.resolve(null));
    setState({ token: null, username: null, isLoading: false });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
