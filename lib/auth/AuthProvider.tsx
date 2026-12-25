"use client";

import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  linkWithPopup,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, firebaseEnabled, googleProvider } from "@/lib/firebase";
import { touchUser } from "@/lib/analytics";
import { clearLiveLocation } from "@/lib/api/liveLocation";
import { clearAccountDataOnDevice } from "@/lib/deviceData";
import { readLiveShare, stopLiveShare } from "@/lib/live";

type AuthState = {
  user: User | null;
  loading: boolean;
  enabled: boolean;
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string,
  ) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  // Attach a Google account to the signed-in (email/password) user.
  linkGoogleAccount: () => Promise<void>;
  signOutUser: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Only "loading" when there is a configured Firebase project to wait for.
  const [loading, setLoading] = useState(firebaseEnabled);
  // Goes up when an account leaves this tab. Everything below is keyed by it
  // and starts over, so no page can still hold the previous person's data
  // when the next one signs in.
  const [accountEpoch, setAccountEpoch] = useState(0);
  const currentUid = useRef<string | null>(null);
  const signingUp = useRef(false);

  function applyUser(nextUser: User | null) {
    if (currentUid.current && currentUid.current !== nextUser?.uid) {
      setAccountEpoch((epoch) => epoch + 1);
    }
    currentUid.current = nextUser?.uid ?? null;
    setUser(nextUser);
    setLoading(false);
    if (nextUser) void touchUser(nextUser);
  }

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      // Mid sign-up the account has no name yet; signUpWithEmail reports it.
      if (!signingUp.current) applyUser(nextUser);
    });
  }, []);

  // After the signed-out state has rendered: clearing the trip any earlier
  // would sync the "no trip" to the account that is leaving.
  useEffect(() => {
    if (accountEpoch) clearAccountDataOnDevice();
  }, [accountEpoch]);

  async function signInWithGoogle() {
    if (!auth) return;
    await signInWithPopup(auth, googleProvider);
  }

  async function signUpWithEmail(
    email: string,
    password: string,
    displayName?: string,
  ) {
    if (!auth) return;
    const name = displayName?.trim();
    signingUp.current = true;
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      // The account exists either way; the name can still be set later.
      if (name) await updateProfile(credential.user, { displayName: name }).catch(() => {});
      applyUser(credential.user);
    } finally {
      signingUp.current = false;
    }
  }

  async function signInWithEmail(email: string, password: string) {
    if (!auth) return;
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function linkGoogleAccount() {
    if (!auth?.currentUser) return;
    await linkWithPopup(auth.currentUser, googleProvider);
    // Linking doesn't re-emit auth state; surface the merged providers/photo.
    setUser(auth.currentUser ? { ...auth.currentUser } : null);
  }

  async function signOutUser() {
    if (!auth) return;
    // Take the shared position down while we're still allowed to.
    const uid = auth.currentUser?.uid;
    if (uid && readLiveShare()) {
      stopLiveShare();
      await Promise.race([
        clearLiveLocation(uid).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    }
    await signOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        enabled: firebaseEnabled,
        signInWithGoogle,
        signUpWithEmail,
        signInWithEmail,
        linkGoogleAccount,
        signOutUser,
      }}
    >
      <Fragment key={accountEpoch}>{children}</Fragment>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
