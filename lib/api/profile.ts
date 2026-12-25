import { deleteField, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { TabibitoProfile } from "@/types";

function profileRef(uid: string) {
  if (!db) return null;
  return doc(db, "users", uid, "meta", "profile");
}

export async function fetchProfile(
  uid: string,
): Promise<TabibitoProfile | null> {
  const ref = profileRef(uid);
  if (!ref) return null;
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? (snapshot.data() as TabibitoProfile) : null;
}

export async function saveProfile(uid: string, profile: TabibitoProfile) {
  const ref = profileRef(uid);
  if (!ref) return;
  await setDoc(
    ref,
    {
      ...profile,
      // Emptied fields have to be removed: a merge skips undefined ones, and
      // the old text would stay.
      displayName: profile.displayName ?? deleteField(),
      bio: profile.bio ?? deleteField(),
      avatarEmoji: profile.avatarEmoji ?? deleteField(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
