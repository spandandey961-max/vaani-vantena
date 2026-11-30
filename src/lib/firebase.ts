import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LanguageCode, PilotMetricInput } from '../core/types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const BOOTSTRAP_ADMIN_EMAIL = 'spandandey961@gmail.com';

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connectivity check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  await ensureUserProfile(user, 'en');
  return user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function ensureUserProfile(user: User, preferredLanguage: LanguageCode): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        displayName: (user.displayName || 'Traveller').slice(0, 120),
        preferredLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface SavedCloudJourney {
  id: string;
  userId: string;
  language: LanguageCode;
  originId: string;
  destinationName: string;
  destinationLocal: string;
  selectedMode: 'bus' | 'auto' | 'cab' | 'train' | 'store';
  fareAmount: number;
  fareStatus: 'estimated' | 'agreed';
  boardingPoint: string;
}

export async function saveJourneyToCloud(
  user: User,
  journey: Omit<SavedCloudJourney, 'id' | 'userId'>
): Promise<void> {
  const path = `users/${user.uid}/saved_journeys`;
  try {
    await ensureUserProfile(user, journey.language);
    await addDoc(collection(db, 'users', user.uid, 'saved_journeys'), {
      userId: user.uid,
      language: journey.language,
      originId: journey.originId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'secunderabad-hub',
      destinationName: journey.destinationName.slice(0, 160),
      destinationLocal: journey.destinationLocal.slice(0, 160),
      selectedMode: journey.selectedMode,
      fareAmount: Math.max(0, Math.min(100000, Number(journey.fareAmount) || 0)),
      fareStatus: journey.fareStatus,
      boardingPoint: journey.boardingPoint.slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeSavedJourneys(
  user: User,
  onUpdate: (items: SavedCloudJourney[]) => void
): Unsubscribe {
  const path = `users/${user.uid}/saved_journeys`;
  const q = query(
    collection(db, 'users', user.uid, 'saved_journeys'),
    where('userId', '==', user.uid),
    orderBy('createdAt', 'desc'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: SavedCloudJourney[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? user.uid),
          language: (data.language === 'hi' || data.language === 'te' ? data.language : 'en') as LanguageCode,
          originId: String(data.originId ?? 'secunderabad-hub'),
          destinationName: String(data.destinationName ?? ''),
          destinationLocal: String(data.destinationLocal ?? ''),
          selectedMode: (data.selectedMode ?? 'auto') as SavedCloudJourney['selectedMode'],
          fareAmount: Number(data.fareAmount ?? 0),
          fareStatus: data.fareStatus === 'agreed' ? 'agreed' : 'estimated',
          boardingPoint: String(data.boardingPoint ?? ''),
        };
      });
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function publishStaffOverrideToCloud(
  user: User,
  params: {
    overrideId: string;
    category: 'transport' | 'train' | 'product' | 'facility';
    targetId: string;
    summary: string;
  }
): Promise<void> {
  const safeId = params.overrideId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `staff_overrides/${safeId}`;
  try {
    await setDoc(doc(db, 'staff_overrides', safeId), {
      overrideId: safeId,
      category: params.category,
      targetId: params.targetId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80),
      visibility: 'public',
      summary: params.summary.slice(0, 240),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function logPilotMetricToCloud(
  user: User,
  metric: PilotMetricInput
): Promise<void> {
  const path = 'pilot_metrics';
  try {
    await addDoc(collection(db, 'pilot_metrics'), {
      ownerId: user.uid,
      taskType: metric.taskType,
      language: metric.language,
      completed: Boolean(metric.completed),
      durationMs: Math.max(0, Math.min(3600000, Number(metric.durationMs) || 0)),
      corrections: Math.max(0, Math.min(100, Number(metric.corrections) || 0)),
      voiceFailures: Math.max(0, Math.min(100, Number(metric.voiceFailures) || 0)),
      staffHelpRequested: Boolean(metric.staffHelpRequested),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
