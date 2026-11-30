import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  firebaseSignOut, 
  onAuthStateChanged, 
  db, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc 
} from '../lib/firebase';
import { UserProfile } from '../types';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => void;
  signOutUser: () => Promise<void>;
  updateUserGoal: (dailyGoalMinutes: number) => Promise<void>;
  recordStudyTime: (minutes: number) => Promise<void>;
  addXp: (amount: number) => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const DEFAULT_GUEST_USER: UserProfile = {
  uid: 'guest_user_demo',
  email: 'student@studyflow.ai',
  displayName: 'Alex Rivers',
  photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
  isGuest: true,
  dailyGoalMinutes: 60,
  streakDays: 4,
  lastStudiedDate: new Date().toISOString().split('T')[0],
  totalStudiedMinutes: 215,
  level: 3,
  xp: 340,
  createdAt: new Date().toISOString()
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Load guest state from localStorage if available
  useEffect(() => {
    const savedGuest = localStorage.getItem('studyflow_guest_user');
    if (savedGuest) {
      try {
        const parsed = JSON.parse(savedGuest);
        // Ensure today streak check
        setUser(parsed);
      } catch (e) {
        console.error('Error parsing saved guest user:', e);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Authenticated with Firebase
        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            const data = userSnap.data() as UserProfile;
            
            // Check streak logic based on lastStudiedDate
            const today = new Date().toISOString().split('T')[0];
            let streak = data.streakDays || 1;
            
            if (data.lastStudiedDate) {
              const lastDate = new Date(data.lastStudiedDate);
              const currentDate = new Date(today);
              const diffDays = Math.floor((currentDate.getTime() - lastDate.getTime()) / (1000 * 3600 * 24));
              
              if (diffDays > 1) {
                // Streak broken
                streak = 1;
              }
            }

            const updatedProfile: UserProfile = {
              ...data,
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || 'Scholar',
              photoURL: firebaseUser.photoURL,
              streakDays: streak,
              isGuest: false
            };
            setUser(updatedProfile);
          } else {
            // Create new profile
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || 'Scholar',
              photoURL: firebaseUser.photoURL,
              isGuest: false,
              dailyGoalMinutes: 60,
              streakDays: 1,
              lastStudiedDate: new Date().toISOString().split('T')[0],
              totalStudiedMinutes: 0,
              level: 1,
              xp: 50,
              createdAt: new Date().toISOString()
            };
            await setDoc(userRef, newProfile);
            setUser(newProfile);
          }
        } catch (err) {
          console.error('Error loading Firestore user:', err);
          // Fallback user profile from Firebase User
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || 'Scholar',
            photoURL: firebaseUser.photoURL,
            isGuest: false,
            dailyGoalMinutes: 60,
            streakDays: 1,
            lastStudiedDate: new Date().toISOString().split('T')[0],
            totalStudiedMinutes: 0,
            level: 1,
            xp: 50
          });
        }
      } else {
        // Not authenticated in Firebase
        const savedGuest = localStorage.getItem('studyflow_guest_user');
        if (savedGuest) {
          setUser(JSON.parse(savedGuest));
        } else {
          // Auto initialize Guest demo user so app is immediately alive!
          setUser(DEFAULT_GUEST_USER);
          localStorage.setItem('studyflow_guest_user', JSON.stringify(DEFAULT_GUEST_USER));
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      await signInWithPopup(auth, googleProvider);
      localStorage.removeItem('studyflow_guest_user');
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      alert('Sign in failed. Using guest mode.');
    } finally {
      setLoading(false);
    }
  };

  const signInAsGuest = () => {
    setUser(DEFAULT_GUEST_USER);
    localStorage.setItem('studyflow_guest_user', JSON.stringify(DEFAULT_GUEST_USER));
  };

  const signOutUser = async () => {
    try {
      if (!user?.isGuest) {
        await firebaseSignOut(auth);
      }
      localStorage.removeItem('studyflow_guest_user');
      setUser(DEFAULT_GUEST_USER);
      localStorage.setItem('studyflow_guest_user', JSON.stringify(DEFAULT_GUEST_USER));
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const saveUserUpdates = async (updated: UserProfile) => {
    setUser(updated);
    if (updated.isGuest) {
      localStorage.setItem('studyflow_guest_user', JSON.stringify(updated));
    } else {
      try {
        const userRef = doc(db, 'users', updated.uid);
        await updateDoc(userRef, { ...updated });
      } catch (err) {
        console.error('Failed to sync user updates to Firestore:', err);
      }
    }
  };

  const updateUserGoal = async (dailyGoalMinutes: number) => {
    if (!user) return;
    const updated = { ...user, dailyGoalMinutes };
    await saveUserUpdates(updated);
  };

  const recordStudyTime = async (minutes: number) => {
    if (!user) return;
    const today = new Date().toISOString().split('T')[0];
    
    let streak = user.streakDays || 1;
    if (user.lastStudiedDate !== today) {
      streak += 1;
    }

    const xpEarned = minutes * 5; // 5 XP per minute focused
    const newXp = (user.xp || 0) + xpEarned;
    const newLevel = Math.floor(newXp / 200) + 1;

    const updated: UserProfile = {
      ...user,
      totalStudiedMinutes: (user.totalStudiedMinutes || 0) + minutes,
      streakDays: streak,
      lastStudiedDate: today,
      xp: newXp,
      level: newLevel
    };

    await saveUserUpdates(updated);
  };

  const addXp = async (amount: number) => {
    if (!user) return;
    const newXp = (user.xp || 0) + amount;
    const newLevel = Math.floor(newXp / 200) + 1;
    const updated = { ...user, xp: newXp, level: newLevel };
    await saveUserUpdates(updated);
  };

  const refreshUserData = async () => {
    if (user && !user.isGuest) {
      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setUser({ ...(userSnap.data() as UserProfile), uid: user.uid });
        }
      } catch (err) {
        console.error('Refresh user error:', err);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInWithGoogle,
        signInAsGuest,
        signOutUser,
        updateUserGoal,
        recordStudyTime,
        addXp,
        refreshUserData
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
