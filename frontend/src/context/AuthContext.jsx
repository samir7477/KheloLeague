"use client";

import { createContext, useEffect, useState } from "react";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  removeProfileImage as removeProfileImageRequest,
  updateCurrentUser,
  uploadProfileImage as uploadProfileImageRequest,
} from "@/services/auth.service";
import { saveVerificationSession } from "@/utils/verification-storage";

export const AuthContext = createContext(null);

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      try {
        const data = await getCurrentUser();
        if (isMounted) setUser(data.user ?? null);
      } catch {
        if (isMounted) setUser(null);
      } finally {
        if (isMounted) setIsAuthLoading(false);
      }
    }

    loadSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (credentials) => {
    const data = await loginUser(credentials);
    setIsLoggingOut(false);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await registerUser(payload);
    saveVerificationSession(data);
    return data;
  };

  const logout = async () => {
    setIsLoggingOut(true);

    try {
      await logoutUser();
    } catch (error) {
      setIsLoggingOut(false);
      throw error;
    }

    setUser(null);
  };

  const updateProfile = async (payload) => {
    const data = await updateCurrentUser(payload);
    setUser(data.user);
    return data.user;
  };

  const updateProfileImage = async (file) => {
    const data = await uploadProfileImageRequest(file);
    setUser(data.user);
    return data.user;
  };

  const removeProfileImage = async () => {
    const data = await removeProfileImageRequest();
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAuthLoading,
        isLoggingOut,
        login,
        register,
        logout,
        updateProfile,
        updateProfileImage,
        removeProfileImage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
