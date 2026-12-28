import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, LogIn, UserPlus, X } from "lucide-react";
import { Button } from "./Button";
import { ROUTES } from "../../utils/constants";

interface AuthRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

export const AuthRequiredModal = ({
  isOpen,
  onClose,
  title = "Sign In Required",
  description = "Please log in or create an account to access Crop Prediction, Model Training, and your personalized reports.",
}: AuthRequiredModalProps) => {
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 sm:p-7 shadow-2xl space-y-5"
          >
            <button
              onClick={onClose}
              aria-label="Close popup"
              className="absolute top-4 right-4 h-8 w-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Member Access
                </div>
                <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                  {title}
                </h3>
              </div>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {description}
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Button
                variant="primary"
                className="flex-1 rounded-full gap-2"
                onClick={() => {
                  onClose();
                  navigate(ROUTES.LOGIN);
                }}
              >
                <LogIn className="h-4 w-4" />
                Login
              </Button>
              <Button
                variant="outline"
                className="flex-1 rounded-full gap-2"
                onClick={() => {
                  onClose();
                  navigate(ROUTES.REGISTER);
                }}
              >
                <UserPlus className="h-4 w-4" />
                Create Account
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
