import { useState, useEffect, useRef } from "react";
import { useUser, useAuth, useReverification } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Mail,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  MapPin,
  Cpu,
  History,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Calendar,
  Camera,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "../ui/Button";
import { ROUTES } from "../../utils/constants";

interface FarmProfilePrefs {
  location: string;
  farmSize: string;
}

interface PredictionHistoryItem {
  id: string;
  date: string;
  crop: string;
  match: number;
  summary: string;
  inputs?: {
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    ph: number;
    temperature: number;
    rainfall: number;
    humidity: number;
  };
  top3?: Array<{ name: string; match: number }>;
}

interface TrainingHistoryItem {
  id: string;
  date: string;
  dataset: string;
  algorithm: string;
  accuracy: number;
  precision?: number;
  recall?: number;
  f1Score?: number;
  featureImportance?: Array<{ feature: string; importance: number }>;
}

export const Profile = () => {
  const { user, isLoaded } = useUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [prefs, setPrefs] = useState<FarmProfilePrefs>({
    location: "",
    farmSize: "",
  });

  const [photoBusy, setPhotoBusy] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Collapsible Password Reset (Clerk with automatic reverification)
  const [showPwForm, setShowPwForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [predHistory, setPredHistory] = useState<PredictionHistoryItem[]>([]);
  const [trainHistory, setTrainHistory] = useState<TrainingHistoryItem[]>([]);
  const [selectedPred, setSelectedPred] = useState<PredictionHistoryItem | null>(null);
  const [selectedTrain, setSelectedTrain] = useState<TrainingHistoryItem | null>(null);

  const updatePasswordWithReverification = useReverification(
    (params: { currentPassword: string; newPassword: string; signOutOfOtherSessions: boolean }) =>
      user!.updatePassword(params)
  );

  useEffect(() => {
    if (!user) return;
    const meta = (user.unsafeMetadata || {}) as Record<string, any>;
    setFirstName((meta.firstName as string) || user.firstName || "");
    setLastName((meta.lastName as string) || user.lastName || "");

    const savedPrefs = localStorage.getItem(`agroseason_profile_${user.id}`);
    const parsed = savedPrefs ? JSON.parse(savedPrefs) : {};
    setPrefs({
      location: (meta.location as string) || parsed.location || "",
      farmSize: (meta.farmSize as string) || parsed.farmSize || "",
    });

    const savedPreds = localStorage.getItem(`agroseason_history_${user.id}`);
    if (savedPreds) {
      try {
        setPredHistory(JSON.parse(savedPreds));
      } catch {
        setPredHistory([]);
      }
    }

    const savedTrains = localStorage.getItem(`agroseason_training_history_${user.id}`);
    if (savedTrains) {
      try {
        setTrainHistory(JSON.parse(savedTrains));
      } catch {
        setTrainHistory([]);
      }
    }
  }, [user]);

  if (!isLoaded || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-4 border-amber-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  const email = user.primaryEmailAddress?.emailAddress || "—";
  const isVerified = user.primaryEmailAddress?.verification?.status === "verified";
  const joinedDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    : "—";
  const lastSignIn = user.lastSignInAt
    ? new Date(user.lastSignInAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    : "Today";
  const displayName =
    [firstName, lastName].filter(Boolean).join(" ").trim() ||
    user.fullName ||
    user.username ||
    "AgroSeason Member";
  const initials = `${(firstName || user.username || email)[0] || "A"}`.toUpperCase();

  const handleDeletePred = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!user) return;
    const next = predHistory.filter((item) => item.id !== id);
    setPredHistory(next);
    localStorage.setItem(`agroseason_history_${user.id}`, JSON.stringify(next));
    if (selectedPred?.id === id) setSelectedPred(null);
  };

  const handleClearPreds = () => {
    if (!user) return;
    setPredHistory([]);
    localStorage.removeItem(`agroseason_history_${user.id}`);
    setSelectedPred(null);
  };

  const handleDeleteTrain = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!user) return;
    const next = trainHistory.filter((item) => item.id !== id);
    setTrainHistory(next);
    localStorage.setItem(`agroseason_training_history_${user.id}`, JSON.stringify(next));
    if (selectedTrain?.id === id) setSelectedTrain(null);
  };

  const handleClearTrains = () => {
    if (!user) return;
    setTrainHistory([]);
    localStorage.removeItem(`agroseason_training_history_${user.id}`);
    setSelectedTrain(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setProfileMsg(null);
    try {
      await user.setProfileImage({ file });
      setProfileMsg({ type: "ok", text: "Profile photo updated." });
    } catch (err: any) {
      setProfileMsg({
        type: "err",
        text: err?.errors?.[0]?.longMessage || err?.message || "Failed to upload photo.",
      });
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handlePhotoDelete = async () => {
    setPhotoBusy(true);
    setProfileMsg(null);
    try {
      await user.setProfileImage({ file: null });
      setProfileMsg({ type: "ok", text: "Profile photo removed." });
    } catch (err: any) {
      setProfileMsg({
        type: "err",
        text: err?.errors?.[0]?.longMessage || err?.message || "Failed to remove photo.",
      });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      // Save via Clerk unsafeMetadata (works even when Clerk first_name/last_name attributes are disabled)
      await user.update({
        unsafeMetadata: {
          ...(user.unsafeMetadata || {}),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          location: prefs.location.trim(),
          farmSize: prefs.farmSize.trim(),
        },
      });
      localStorage.setItem(`agroseason_profile_${user.id}`, JSON.stringify(prefs));
      setProfileMsg({ type: "ok", text: "Profile details saved." });
    } catch (err: any) {
      setProfileMsg({
        type: "err",
        text: err?.errors?.[0]?.longMessage || err?.message || "Failed to update profile.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);

    if (!currentPassword || !newPassword) {
      setPwMsg({ type: "err", text: "Please fill in your current and new password." });
      return;
    }
    if (newPassword.length < 8) {
      setPwMsg({ type: "err", text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: "err", text: "New passwords do not match." });
      return;
    }

    setPwSaving(true);
    try {
      await updatePasswordWithReverification({
        currentPassword,
        newPassword,
        signOutOfOtherSessions: signOutOthers,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPwForm(false);
      setPwMsg({ type: "ok", text: "Password updated successfully via Clerk." });
    } catch (err: any) {
      setPwMsg({
        type: "err",
        text:
          err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          err?.message ||
          "Could not update password. Check your current password.",
      });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0B0B0D] py-10 px-4 sm:px-6 transition-colors">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top Profile Identity Banner */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="flex items-center gap-4">
              {user.hasImage && user.imageUrl ? (
                <img
                  src={user.imageUrl}
                  alt={displayName}
                  className="h-20 w-20 rounded-2xl object-cover border-2 border-amber-500/40 shadow-md"
                />
              ) : (
                <div className="h-20 w-20 rounded-2xl bg-amber-600 text-white font-display text-2xl font-bold flex items-center justify-center shadow-md">
                  {initials}
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {photoBusy ? "Working..." : "Upload Photo"}
                </button>
                {user.hasImage && (
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={handlePhotoDelete}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-zinc-600 hover:text-rose-700 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-300 dark:hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Photo
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
                  {displayName}
                </h1>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  {email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Joined {joinedDate} • Last sign-in {lastSignIn}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full px-5"
              onClick={() => navigate(ROUTES.PREDICTION)}
            >
              Open Prediction
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full px-4 gap-1.5 text-zinc-600 dark:text-zinc-300"
              onClick={async () => {
                if (signOut) await signOut();
                navigate(ROUTES.HOME);
              }}
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </motion.div>

        {/* Main 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Account & Farm Details */}
          <motion.form
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            onSubmit={handleSaveProfile}
            autoComplete="off"
            className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 sm:p-7 shadow-sm space-y-6"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                  Account &amp; Farm Details
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Update your profile name and regional farm info
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  First Name
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Last Name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-amber-600" />
                  Farm / Region Location
                </label>
                <input
                  type="text"
                  name="farm_region_input"
                  autoComplete="off"
                  value={prefs.location}
                  onChange={(e) => setPrefs({ ...prefs, location: e.target.value })}
                  placeholder="e.g., Madanapalle, AP"
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Farm Size (Acres)
                </label>
                <input
                  type="text"
                  value={prefs.farmSize}
                  onChange={(e) => setPrefs({ ...prefs, farmSize: e.target.value })}
                  placeholder="e.g., 4.5 Acres"
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
            </div>

            {profileMsg && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                  profileMsg.type === "ok"
                    ? "bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                    : "bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                }`}
              >
                {profileMsg.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {profileMsg.text}
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={profileSaving} className="rounded-full px-6">
                {profileSaving ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </motion.form>

          {/* Right: Password & Security (Collapsed by default) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 sm:p-7 shadow-sm space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                  Password &amp; Security
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Managed securely with Clerk
                </p>
              </div>
            </div>

            {!showPwForm ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                      Account Password
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      ••••••••••••
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full px-4"
                    onClick={() => {
                      setPwMsg(null);
                      setShowPwForm(true);
                    }}
                  >
                    Change Password
                  </Button>
                </div>

                {pwMsg && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                      pwMsg.type === "ok"
                        ? "bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                        : "bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                    }`}
                  >
                    {pwMsg.type === "ok" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    {pwMsg.text}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handlePasswordUpdate} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 pr-10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      aria-label="Toggle current password"
                    >
                      {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 pr-10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      aria-label="Toggle new password"
                    >
                      {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] px-3.5 py-2.5 pr-10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      aria-label="Toggle confirm password"
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={signOutOthers}
                    onChange={(e) => setSignOutOthers(e.target.checked)}
                    className="rounded border-zinc-300 text-amber-600 focus:ring-amber-500"
                  />
                  Sign out of all other active devices
                </label>

                {pwMsg && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                      pwMsg.type === "ok"
                        ? "bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                        : "bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                    }`}
                  >
                    {pwMsg.type === "ok" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    {pwMsg.text}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="rounded-full flex-1"
                    onClick={() => {
                      setShowPwForm(false);
                      setPwMsg(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={pwSaving} className="rounded-full flex-1">
                    {pwSaving ? "Updating..." : "Update Password"}
                  </Button>
                </div>
              </form>
            )}
          </motion.div>
        </div>

        {/* Bottom Activity History Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2">
                <History className="h-4 w-4 text-amber-600" />
                Recent Predictions
              </h3>
              <div className="flex items-center gap-3">
                {predHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearPreds}
                    className="text-xs font-medium text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.PREDICTION)}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  New Check →
                </button>
              </div>
            </div>
            {predHistory.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No saved predictions yet. Run a prediction in Prediction Studio to see your history here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {predHistory.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedPred(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setSelectedPred(item)}
                    className="group w-full text-left rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 hover:border-amber-500/50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-zinc-900 dark:text-white capitalize">
                        {item.crop}
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400 truncate">{item.summary}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="font-mono-metric font-bold text-amber-700 dark:text-amber-400">
                          {item.match}%
                        </div>
                        <div className="text-[10px] text-zinc-400">{item.date}</div>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete prediction"
                        onClick={(e) => handleDeletePred(e, item.id)}
                        className="opacity-0 group-hover:opacity-100 h-7 w-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-all cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2">
                <Cpu className="h-4 w-4 text-amber-600" />
                Custom Trained Models
              </h3>
              <div className="flex items-center gap-3">
                {trainHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTrains}
                    className="text-xs font-medium text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.TRAINING)}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Train Model →
                </button>
              </div>
            </div>
            {trainHistory.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No custom training runs recorded yet. Upload a CSV in Training Lab to benchmark a model.
              </p>
            ) : (
              <div className="space-y-2.5">
                {trainHistory.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedTrain(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setSelectedTrain(item)}
                    className="group w-full text-left rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 hover:border-amber-500/50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="font-bold text-zinc-900 dark:text-white truncate">
                        {item.dataset}
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">{item.algorithm}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="font-mono-metric font-bold text-amber-700 dark:text-amber-400">
                          {item.accuracy}%
                        </div>
                        <div className="text-[10px] text-zinc-400">{item.date}</div>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete training run"
                        onClick={(e) => handleDeleteTrain(e, item.id)}
                        className="opacity-0 group-hover:opacity-100 h-7 w-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-all cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Prediction Detail Modal */}
      <AnimatePresence>
        {selectedPred && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setSelectedPred(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-2xl space-y-5"
            >
              <button
                type="button"
                onClick={() => setSelectedPred(null)}
                className="absolute top-4 right-4 h-8 w-8 rounded-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Prediction Details • {selectedPred.date}
                </div>
                <h3 className="font-display text-2xl font-bold text-zinc-900 dark:text-white capitalize mt-0.5">
                  {selectedPred.crop}{" "}
                  <span className="font-mono-metric text-base text-amber-700 dark:text-amber-400">
                    ({selectedPred.match}% Match)
                  </span>
                </h3>
              </div>

              {selectedPred.inputs && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Nitrogen</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.nitrogen} kg/ha</div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Phosphorus</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.phosphorus} kg/ha</div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Potassium</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.potassium} kg/ha</div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Soil pH</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.ph}</div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Temp</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.temperature}°C</div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Rainfall</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.rainfall} cm</div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-2.5">
                    <div className="text-zinc-500">Humidity</div>
                    <div className="font-mono-metric font-bold mt-0.5">{selectedPred.inputs.humidity}%</div>
                  </div>
                </div>
              )}

              {selectedPred.top3 && selectedPred.top3.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Top 3 Crop Matches
                  </div>
                  <div className="space-y-1.5">
                    {selectedPred.top3.map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold capitalize text-zinc-900 dark:text-white">
                          #{i + 1} {c.name}
                        </span>
                        <span className="font-mono-metric font-bold text-amber-700 dark:text-amber-400">
                          {c.match}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedPred.inputs && (
                <div className="pt-1 flex justify-end">
                  <Button
                    type="button"
                    className="rounded-full px-5"
                    onClick={() => {
                      const prefill = selectedPred.inputs;
                      setSelectedPred(null);
                      navigate(ROUTES.PREDICTION, { state: { prefill } });
                    }}
                  >
                    Load in Prediction Studio →
                  </Button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Trained Model Detail Modal */}
      <AnimatePresence>
        {selectedTrain && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setSelectedTrain(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-2xl space-y-5"
            >
              <button
                type="button"
                onClick={() => setSelectedTrain(null)}
                className="absolute top-4 right-4 h-8 w-8 rounded-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Training Run • {selectedTrain.date}
                </div>
                <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white break-all mt-0.5">
                  {selectedTrain.dataset}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Algorithm: {selectedTrain.algorithm}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                  <div className="text-zinc-500">Accuracy</div>
                  <div className="font-mono-metric text-base font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                    {selectedTrain.accuracy}%
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                  <div className="text-zinc-500">Precision</div>
                  <div className="font-mono-metric text-base font-bold mt-0.5">
                    {selectedTrain.precision ?? "—"}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                  <div className="text-zinc-500">Recall</div>
                  <div className="font-mono-metric text-base font-bold mt-0.5">
                    {selectedTrain.recall ?? "—"}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                  <div className="text-zinc-500">F1 Score</div>
                  <div className="font-mono-metric text-base font-bold mt-0.5">
                    {selectedTrain.f1Score ?? "—"}
                  </div>
                </div>
              </div>

              {selectedTrain.featureImportance && selectedTrain.featureImportance.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Key Factors (Feature Importance)
                  </div>
                  <div className="space-y-1.5">
                    {selectedTrain.featureImportance.map((f) => (
                      <div key={f.feature} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-medium text-zinc-800 dark:text-zinc-200">
                            {f.feature}
                          </span>
                          <span className="font-mono-metric font-semibold text-amber-700 dark:text-amber-400">
                            {f.importance}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-600"
                            style={{ width: `${Math.min(100, f.importance * 3)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
