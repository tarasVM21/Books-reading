import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getDatabase,
  connectDatabaseEmulator,
  onValue,
  ref,
  runTransaction,
} from "firebase/database";
import { productionConfig } from "./firebaseConfig";
import { prepareWrite, unpack } from "./sync";

const mock =
  import.meta.env.MODE === "emulator" && location.hostname === "127.0.0.1";
const config = mock
  ? {
      projectId: "demo-br",
      apiKey: "demo",
      appId: "demo-br",
      authDomain: "demo-br.firebaseapp.com",
      databaseURL: "https://demo-br-default-rtdb.firebaseio.com",
    }
  : productionConfig;
export const enabled =
  !!config && (mock || location.origin === "https://tarasvm21.github.io");
let auth, db;
if (enabled) {
  const app = initializeApp(config, "books-reading");
  auth = initializeAuth(app, {
    persistence: browserSessionPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  if (mock)
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
  db = getDatabase(app);
  if (mock) connectDatabaseEmulator(db, "127.0.0.1", 9000);
}
export function watchAuth(callback) {
  if (!auth) {
    callback(null);
    return;
  }
  return onAuthStateChanged(auth, (user) =>
    callback(
      user
        ? {
            cloud: true,
            id: user.uid,
            name: user.displayName || user.email || "Читач",
            email: user.email,
          }
        : null,
    ),
  );
}
export async function loginGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
}
export function logoutGoogle() {
  return signOut(auth);
}
function own(uid) {
  if (!uid || uid !== auth.currentUser?.uid) throw Error("session");
  return ref(db, "libraries/" + uid);
}
export function watchLibrary(uid, update, connected, fail) {
  const off = onValue(
    own(uid),
    (snap) => {
      if (auth.currentUser?.uid !== uid) return;
      try {
        update(unpack(snap.val()));
      } catch {
        fail();
      }
    },
    fail,
  );
  const offStatus = onValue(ref(db, ".info/connected"), (s) =>
    connected(s.val() === true),
  );
  return () => {
    off();
    offStatus();
  };
}
export async function writeLibrary(uid, base, mine) {
  let conflict;
  const result = await runTransaction(
    own(uid),
    (current) => {
      try {
        return prepareWrite(current, base, mine);
      } catch (error) {
        conflict = error.message;
        return;
      }
    },
    { applyLocally: false },
  );
  if (!result.committed) throw Error(conflict || "not committed");
  return unpack(result.snapshot.val());
}
