import {
  useState,
  useRef,
  ChangeEvent,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { useTraining } from "../../hooks/useTraining";
import { DataVisualizer } from "../ui/DataVisualizer";
import { endpoints } from "../../services/api";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useUser } from "@clerk/clerk-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  LabelList,
} from "recharts";

// Animation variants
const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3 },
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

// API URL for FormData uploads
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

interface FeatureImportance {
  feature: string;
  importance: number;
}

interface ModelMetrics {
  success: boolean;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  feature_importance: FeatureImportance[];
}

interface TrainingMetrics {
  success: boolean;
  model_path: string;
  message: string;
  metrics: ModelMetrics;
}

interface TrainingResult {
  name: string;
  algorithm: string;
  metrics: TrainingMetrics;
  created_at: string;
}

type TrainingAlgorithm = "randomForest" | "xgboost";

interface TrainingProgress {
  current: number;
  total: number;
  message: string;
}

interface TrainingHookResult {
  trainModel: (algorithm: TrainingAlgorithm, datasetId: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  progress: TrainingProgress | null;
  result: TrainingResult | null;
  clearResult: () => void;
}

// Format numeric preview cells by rounding only long decimal values
const formatPreviewCell = (value: unknown): string => {
  const str = String(value ?? "");
  const trimmed = str.trim();
  if (!trimmed) return str;
  const num = Number(trimmed);
  if (Number.isNaN(num) || !Number.isFinite(num)) return str;
  return Number(num.toFixed(2)).toString();
};

// Debounce helper
const useDebounce = (value: string, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

interface TrainingMetricsCardProps {
  title: string;
  value: string | number | null;
  description: string;
}

const TrainingMetricsCard = ({ title, value, description }: TrainingMetricsCardProps) => {
  // Handle null, undefined, or NaN values
  const displayValue = () => {
    if (value === null || value === undefined || value === '') {
      return '0.00';
    }

    const numericValue = typeof value === 'string' ? parseFloat(value) : value;

    if (Number.isNaN(numericValue)) {
      return '0.00';
    }

    if (title.toLowerCase() === 'accuracy') {
      // Convert decimal to percentage (e.g., 0.9788 to 97.88%)
      return `${(numericValue * 100).toFixed(2)}%`;
    }

    // Display other metrics as decimals with 2 places (e.g., 0.97)
    return numericValue.toFixed(2);
  };

  return (
    <div className="bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 rounded-2xl p-6 hover:border-amber-500/35 transition-all duration-200">
      <h3 className="font-display text-base font-bold text-zinc-800 dark:text-zinc-200 mb-2">
        {title}
      </h3>
      <div className="font-mono-metric text-3xl font-extrabold mb-2 text-amber-700 dark:text-amber-400">
        {displayValue()}
      </div>
      <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
        {description}
      </p>
    </div>
  );
};

export const Training = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, string>[] | null>(null);
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<TrainingAlgorithm | null>(null);
  const { trainModel, progress, result, loading, clearResult } = useTraining();
  const [uploading, setUploading] = useState(false);
  const [trainingNotice, setTrainingNotice] = useState<string | null>(null);
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300); // 300ms debounce
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllRows, setShowAllRows] = useState(false);
  const rowsPerPage = 100;
  const navigate = useNavigate();
  const { user } = useUser();

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchQuery, previewData]);

  // Add type assertion for result
  const typedResult = result as TrainingResult | null;

  const datasetProfile = useMemo(() => {
    if (!previewData || previewData.length === 0) return null;
    const firstRow = previewData[0];
    const cols = Object.keys(firstRow);
    const targetCol =
      cols.find((k) => ["crop", "label", "target"].includes(k.toLowerCase())) ||
      cols[cols.length - 1];

    const cropCounts: Record<string, number> = {};
    previewData.forEach((row) => {
      const raw = String(row[targetCol] || "").trim().toLowerCase();
      if (raw) cropCounts[raw] = (cropCounts[raw] || 0) + 1;
    });
    const countsArr = Object.values(cropCounts);
    const minCount = countsArr.length ? Math.min(...countsArr) : 0;
    const maxCount = countsArr.length ? Math.max(...countsArr) : 0;
    const isBalanced = maxCount > 0 && minCount / maxCount >= 0.85;

    const featureStats = cols
      .filter((col) => col !== targetCol)
      .slice(0, 7)
      .map((col) => {
        const nums = previewData
          .map((r) => Number(r[col]))
          .filter((n) => !Number.isNaN(n));
        if (nums.length === 0) return null;
        const min = Math.min(...nums);
        const max = Math.max(...nums);
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
        return {
          col,
          min: Number(min.toFixed(1)),
          avg: Number(avg.toFixed(1)),
          max: Number(max.toFixed(1)),
        };
      })
      .filter(Boolean) as Array<{ col: string; min: number; avg: number; max: number }>;

    const cropDistribution = Object.entries(cropCounts)
      .map(([name, count]) => ({
        crop: name.charAt(0).toUpperCase() + name.slice(1),
        count,
        share: Number(((count / Math.max(1, previewData.length)) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalRows: previewData.length,
      uniqueCrops: Object.keys(cropCounts).length,
      isBalanced,
      minCount,
      maxCount,
      featureStats,
      cropDistribution,
    };
  }, [previewData]);

  // Save completed training runs to signed-in user's history
  useEffect(() => {
    if (typedResult?.metrics?.metrics?.accuracy != null && user?.id) {
      try {
        const histKey = `agroseason_training_history_${user.id}`;
        const existing = JSON.parse(localStorage.getItem(histKey) || "[]");
        const dataset = selectedFile?.name || "Custom Dataset";
        const algorithm =
          typedResult.algorithm === "xgboost" || selectedAlgorithm === "xgboost"
            ? "XGBoost"
            : "Random Forest";
        const m = typedResult.metrics.metrics;
        const accuracy = Number((Number(m.accuracy) * 100).toFixed(2));
        const precision = Number((Number(m.precision) || 0).toFixed(2));
        const recall = Number((Number(m.recall) || 0).toFixed(2));
        const f1Score = Number((Number(m.f1_score) || 0).toFixed(2));
        const featureImportance = getFeatureImportance(typedResult)
          .slice()
          .sort((a, b) => b.importance - a.importance)
          .map((f) => ({
            feature: f.feature,
            importance: Number((f.importance * 100).toFixed(1)),
          }));
        if (
          !existing[0] ||
          existing[0].dataset !== dataset ||
          existing[0].algorithm !== algorithm ||
          existing[0].accuracy !== accuracy
        ) {
          const entry = {
            id: `${Date.now()}`,
            date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            dataset,
            algorithm,
            accuracy,
            precision,
            recall,
            f1Score,
            featureImportance,
          };
          localStorage.setItem(histKey, JSON.stringify([entry, ...existing].slice(0, 10)));
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [typedResult, user?.id, selectedFile?.name, selectedAlgorithm]);

  // Update metric access
  const getMetricValue = (result: TrainingResult | null, key: 'accuracy' | 'precision' | 'recall' | 'f1_score'): string | number | null => {
    try {
      if (!result?.metrics?.metrics) return null;
      return result.metrics.metrics[key];
    } catch (e) {
      console.error('Error accessing metric:', key, e);
      return null;
    }
  };

  const getFeatureImportance = (result: TrainingResult | null): FeatureImportance[] => {
    try {
      return result?.metrics?.metrics?.feature_importance || [];
    } catch (e) {
      console.error('Error accessing feature importance:', e);
      return [];
    }
  };

  // Memoize filtered data
  const filteredData = useMemo(() => {
    if (!previewData) return null;
    if (!debouncedSearchQuery) return previewData;

    const query = debouncedSearchQuery.toLowerCase();
    return previewData.filter((row) => {
      // Convert row values to array and search only once
      const values = Object.values(row);
      return values.some((value) =>
        String(value).toLowerCase().includes(query)
      );
    });
  }, [previewData, debouncedSearchQuery]);

  // Optimize search handler to only update search query
  const handleSearch = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setSelectedFile(file);

      handleFileUpload(file);
    }
  };

  const handleFileUpload = async (file: File) => {
    setTrainingNotice(null);
    // Validate file type
    if (!file.name.endsWith('.csv')) {
      setTrainingNotice('Please upload a CSV file');
      setSelectedFile(null);
      return;
    }

    const formData = new FormData();
    formData.append("dataset", file);

    try {
      setUploading(true);
      console.log("Uploading dataset to backend API...");

      // Upload to backend first
      const response = await axios.post(
        `${API_URL}/datasets/upload/`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          withCredentials: true,
        }
      );

      console.log("Dataset upload response:", response.data);

      if (!response.data || !response.data.file_path || !response.data.dataset_id) {
        throw new Error("Server did not return required dataset information");
      }

      // Store both the file path and dataset ID
      setDatasetId(response.data.dataset_id);
      console.log(
        "Dataset uploaded successfully with ID:",
        response.data.dataset_id,
        "and path:",
        response.data.file_path
      );

      // Now read the file for preview
      const fileContent = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => resolve(event.target?.result as string);
        reader.readAsText(file);
      });

      // Parse CSV content
      const lines = fileContent.split("\n");
      const headers = lines[0].split(",").map((header) => header.trim());
      const previewRows: Record<string, string>[] = [];

      // Parse all rows for preview
      for (let i = 1; i < lines.length; i++) {
        if (lines[i].trim()) {
          const values = lines[i].split(",");
          const row: Record<string, string> = {};
          headers.forEach((header, index) => {
            row[header] = values[index]?.trim() || "";
          });
          previewRows.push(row);
        }
      }

      // Set preview data with actual content
      setPreviewData(previewRows);
      console.log("Preview data created from server response");
      setShowPreviewModal(true);
    } catch (err: any) {
      console.error("Error uploading dataset:", err);
      const errorMessage = err.response?.data?.error || err.message || "Failed to upload dataset to server. Please try again.";
      setTrainingNotice(errorMessage);
      setSelectedFile(null);
      setDatasetId(null);
      setShowPreviewModal(false);
    } finally {
      setUploading(false);
    }
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      setSelectedFile(file);
      handleFileUpload(file);
    }
  };

  const handleTrainModel = () => {
    setTrainingNotice(null);
    if (!selectedAlgorithm) {
      setTrainingNotice("Please select an algorithm before training");
      return;
    }
    if (!datasetId) {
      setTrainingNotice("Please upload a dataset before training");
      return;
    }

    console.log(
      `Starting model training with algorithm: ${selectedAlgorithm} and dataset ID: ${datasetId}`
    );

    try {
      trainModel(selectedAlgorithm, datasetId);
    } catch (err) {
      console.error("Error starting model training:", err);
      setTrainingNotice("Failed to start model training. Please try again.");
    }
  };

  const handleAlgorithmSelect = (algorithm: TrainingAlgorithm) => {
    setSelectedAlgorithm(algorithm);
    setTrainingNotice(null);
    clearResult(); // Clear any previous training results
  };

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={staggerContainer}
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      {/* 1. Studio Header + Live 3-Stage Pipeline Stepper */}
      <motion.div
        variants={fadeInUp}
        className="mb-8 pb-6 border-b border-zinc-200 dark:border-white/10 flex flex-col lg:flex-row lg:items-end justify-between gap-6"
      >
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-[0.16em] bg-amber-100/80 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-500/25">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400" />
            Training Lab
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Train {" "}
            <span className="text-amber-700 dark:text-amber-400 italic font-bold">
              Custom Models
            </span>
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            Upload a regional soil and climate CSV dataset, choose an algorithm,
            and review its accuracy and key predictors.
          </p>
        </div>

        {/* 3-Stage Pipeline Stepper */}
        <div className="flex items-center gap-2 self-start lg:self-end bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 rounded-full p-1.5 shadow-sm">
          {[
            { num: "01", label: "Dataset", done: Boolean(selectedFile && datasetId) },
            { num: "02", label: "Algorithm", done: Boolean(selectedAlgorithm) },
            { num: "03", label: "Results", done: Boolean(typedResult) },
          ].map((step, idx) => (
            <div key={step.num} className="flex items-center gap-2">
              <div
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${step.done
                  ? "bg-amber-700 text-white dark:bg-amber-500 dark:text-zinc-950"
                  : "text-zinc-500 dark:text-zinc-400"
                  }`}
              >
                <span className="font-mono-metric text-[11px]">{step.num}</span>
                <span>{step.label}</span>
              </div>
              {idx < 2 && (
                <span className="text-zinc-300 dark:text-zinc-700 text-xs">/</span>
              )}
            </div>
          ))}
        </div>
      </motion.div>

      <div className="space-y-8">
        {/* 2. Asymmetric Experiment Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail: Dataset Ingestion & Schema Readiness */}
          <motion.div variants={fadeInUp} className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono-metric text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                    Step 01
                  </span>
                  <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                    Dataset Upload
                  </h2>
                </div>
                {previewData && previewData.length > 0 && (
                  <span className="font-mono-metric text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100/80 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300">
                    {previewData.length} rows
                  </span>
                )}
              </div>

              <motion.div
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all duration-300 ${selectedFile
                  ? "border-amber-500/60 bg-amber-50/40 dark:bg-amber-500/5"
                  : "border-zinc-300 dark:border-white/15 hover:border-amber-500/60 dark:hover:border-amber-400/50 bg-zinc-50/50 dark:bg-[#18181D]/60"
                  }`}
                onClick={handleBrowseClick}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                <AnimatePresence mode="wait">
                  {selectedFile ? (
                    <motion.div
                      key="file-selected"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      className="flex flex-col items-center"
                    >
                      <div className="w-14 h-14 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-2xl flex items-center justify-center mb-3">
                        <svg
                          className="h-7 w-7"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </div>
                      <p className="font-semibold text-base text-zinc-900 dark:text-white mb-1 break-all">
                        {selectedFile.name}
                      </p>
                      <p className="font-mono-metric text-xs text-zinc-500 dark:text-zinc-400">
                        {(selectedFile.size / 1024).toFixed(2)} KB •{" "}
                        {selectedFile.type || "CSV"}
                      </p>
                      {uploading ? (
                        <p className="mt-2.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                          Uploading dataset...
                        </p>
                      ) : datasetId ? (
                        <p className="mt-2.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                          Ready for training
                        </p>
                      ) : null}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-4 rounded-full px-5"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowPreviewModal(true);
                        }}
                      >
                        Inspect CSV Table
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="upload-prompt"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      className="flex flex-col items-center"
                    >
                      <motion.div
                        className="w-14 h-14 bg-amber-100/80 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 rounded-2xl flex items-center justify-center mb-3"
                        animate={{ scale: [1, 1.06, 1] }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                      >
                        <svg
                          className="h-7 w-7"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                          />
                        </svg>
                      </motion.div>
                      <p className="font-semibold text-base text-zinc-900 dark:text-white mb-1">
                        Drop your CSV dataset here
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        or click to browse (.csv, .xls, .xlsx)
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".csv,.xls,.xlsx"
                onChange={handleFileChange}
              />

              {/* Schema / Columns Inspector */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200/80 dark:border-white/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  <span>
                    {previewData && previewData[0]
                      ? "Detected Columns"
                      : "Expected Columns"}
                  </span>
                  <span className="font-mono-metric text-[11px] text-zinc-400">
                    {previewData && previewData[0]
                      ? `${Object.keys(previewData[0]).length} cols`
                      : "8 cols"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(previewData && previewData[0]
                    ? Object.keys(previewData[0])
                    : ["N", "P", "K", "temperature", "humidity", "ph", "rainfall", "label"]
                  ).map((col) => (
                    <span
                      key={col}
                      className="font-mono-metric text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>

              {/* Dataset Profile & Feature Ranges (appears on CSV upload) */}
              {datasetProfile && (
                <div className="rounded-2xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200/80 dark:border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    <span>Dataset Profile</span>
                    <span
                      className={`font-mono-metric text-[10.5px] px-2 py-0.5 rounded-full ${datasetProfile.isBalanced
                        ? "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                        }`}
                    >
                      {datasetProfile.isBalanced ? "Balanced" : "Varied Split"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-2.5 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Rows
                      </div>
                      <div className="font-mono-metric text-xs font-bold text-zinc-900 dark:text-white mt-0.5">
                        {datasetProfile.totalRows.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-2.5 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Crops
                      </div>
                      <div className="font-mono-metric text-xs font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                        {datasetProfile.uniqueCrops}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-2.5 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Per Crop
                      </div>
                      <div className="font-mono-metric text-xs font-bold text-zinc-900 dark:text-white mt-0.5">
                        {datasetProfile.minCount === datasetProfile.maxCount
                          ? datasetProfile.minCount
                          : `${datasetProfile.minCount}–${datasetProfile.maxCount}`}
                      </div>
                    </div>
                  </div>

                  {datasetProfile.featureStats.length > 0 && (
                    <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 overflow-hidden">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr className="border-b border-zinc-200 dark:border-white/10 text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                            <th className="py-1.5 px-2.5 text-left font-semibold">Feature</th>
                            <th className="py-1.5 px-2.5 text-right font-semibold">Min</th>
                            <th className="py-1.5 px-2.5 text-right font-semibold">Avg</th>
                            <th className="py-1.5 px-2.5 text-right font-semibold">Max</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-white/5 font-mono-metric">
                          {datasetProfile.featureStats.map((stat) => (
                            <tr key={stat.col}>
                              <td className="py-1.5 px-2.5 font-sans font-medium text-zinc-800 dark:text-zinc-200">
                                {stat.col}
                              </td>
                              <td className="py-1.5 px-2.5 text-right text-zinc-500 dark:text-zinc-400">
                                {stat.min}
                              </td>
                              <td className="py-1.5 px-2.5 text-right font-semibold text-amber-700 dark:text-amber-400">
                                {stat.avg}
                              </td>
                              <td className="py-1.5 px-2.5 text-right text-zinc-500 dark:text-zinc-400">
                                {stat.max}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>

          {/* Right Stage: Classifier Architecture & Launch Console */}
          <motion.div variants={fadeInUp} className="lg:col-span-7 space-y-5">
            <div className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-sm space-y-5">
              <div>
                <span className="font-mono-metric text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                  Step 02
                </span>
                <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                  Choose Algorithm
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Random Forest */}
                <motion.div
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  className={`p-5 border rounded-2xl cursor-pointer transition-all duration-200 ${selectedAlgorithm === "randomForest"
                    ? "border-amber-600 dark:border-amber-400 bg-amber-50/50 dark:bg-amber-500/10 shadow-md"
                    : "border-zinc-200 dark:border-white/10 bg-zinc-50/50 dark:bg-[#18181D]/60 hover:border-amber-500/40"
                    }`}
                  onClick={() => handleAlgorithmSelect("randomForest")}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${selectedAlgorithm === "randomForest"
                          ? "bg-amber-700 dark:bg-amber-500 text-white dark:text-zinc-950"
                          : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                          }`}
                      >
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M4 4v7a4 4 0 0 0 4 4h12"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M4 11v9M20 11v9M8 15v5M12 11v9"
                          />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-display font-bold text-zinc-900 dark:text-white">
                          Random Forest
                        </h3>
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Ensemble Trees
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mb-4 leading-relaxed">
                    Combines multiple decision trees to deliver steady accuracy
                    and reduce overfitting on varied datasets.
                  </p>
                  <div className="space-y-2 text-zinc-700 dark:text-zinc-300">
                    <div className="flex items-start">
                      <svg
                        className="h-4 w-4 text-amber-600 dark:text-amber-400 mr-2 mt-0.5 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-xs">
                        High accuracy across multi-crop datasets
                      </span>
                    </div>
                    <div className="flex items-start">
                      <svg
                        className="h-4 w-4 text-amber-600 dark:text-amber-400 mr-2 mt-0.5 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-xs">
                        Resilient to noisy or missing values
                      </span>
                    </div>
                    <div className="flex items-start">
                      <svg
                        className="h-4 w-4 text-amber-600 dark:text-amber-400 mr-2 mt-0.5 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-xs">
                        Interpretable feature importance weights
                      </span>
                    </div>
                  </div>
                </motion.div>

                {/* XGBoost */}
                <motion.div
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  className={`p-5 border rounded-2xl cursor-pointer transition-all duration-200 ${selectedAlgorithm === "xgboost"
                    ? "border-amber-600 dark:border-amber-400 bg-amber-50/50 dark:bg-amber-500/10 shadow-md"
                    : "border-zinc-200 dark:border-white/10 bg-zinc-50/50 dark:bg-[#18181D]/60 hover:border-amber-500/40"
                    }`}
                  onClick={() => handleAlgorithmSelect("xgboost")}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${selectedAlgorithm === "xgboost"
                          ? "bg-amber-700 dark:bg-amber-500 text-white dark:text-zinc-950"
                          : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                          }`}
                      >
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M13 10V3L4 14h7v7l9-11h-7z"
                          />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-display font-bold text-zinc-900 dark:text-white">
                          XGBoost
                        </h3>
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Gradient Boosting
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mb-4 leading-relaxed">
                    Builds trees step by step, learning from earlier errors for
                    high accuracy on structured crop data.
                  </p>
                  <div className="space-y-2 text-zinc-700 dark:text-zinc-300">
                    <div className="flex items-start">
                      <svg
                        className="h-4 w-4 text-amber-600 dark:text-amber-400 mr-2 mt-0.5 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-xs">
                        Strong performance on tabular datasets
                      </span>
                    </div>
                    <div className="flex items-start">
                      <svg
                        className="h-4 w-4 text-amber-600 dark:text-amber-400 mr-2 mt-0.5 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-xs">
                        Fast training and prediction speed
                      </span>
                    </div>
                    <div className="flex items-start">
                      <svg
                        className="h-4 w-4 text-amber-600 dark:text-amber-400 mr-2 mt-0.5 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-xs">
                        Captures clear climate and soil patterns
                      </span>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {trainingNotice && (
              <div className="rounded-2xl px-4 py-3 text-sm font-medium flex items-center justify-between bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/25">
                <span>{trainingNotice}</span>
                <button
                  type="button"
                  onClick={() => setTrainingNotice(null)}
                  className="ml-4 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Experiment Launch Console */}
            <div className="rounded-3xl bg-zinc-900 dark:bg-[#F5F2EB] text-white dark:text-zinc-900 border border-zinc-800 dark:border-zinc-200 p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-5 overflow-hidden">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-400 dark:text-amber-700">
                  Training Console
                </div>
                <div className="font-display text-base sm:text-lg font-bold flex items-center gap-1.5 min-w-0">
                  <span
                    className="truncate"
                    title={selectedFile ? selectedFile.name : undefined}
                  >
                    {selectedFile ? selectedFile.name : "No dataset selected"}
                  </span>
                  <span className="shrink-0">•</span>
                  <span className="shrink-0 text-amber-400 dark:text-amber-700">
                    {selectedAlgorithm === "randomForest"
                      ? "Random Forest"
                      : selectedAlgorithm === "xgboost"
                        ? "XGBoost"
                        : "Pick Classifier"}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedFile(null);
                    setDatasetId(null);
                    setPreviewData(null);
                    setSelectedAlgorithm(null);
                    setTrainingNotice(null);
                    clearResult();
                  }}
                  disabled={!selectedFile && !selectedAlgorithm}
                  className="rounded-full px-5 whitespace-nowrap border-white/25 bg-white/5 text-white hover:bg-white/15 dark:border-zinc-300 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
                >
                  Reset
                </Button>
                <Button
                  onClick={handleTrainModel}
                  disabled={loading}
                  size="lg"
                  className="rounded-full px-6 whitespace-nowrap"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      Training...
                    </div>
                  ) : (
                    "Train & Evaluate"
                  )}
                </Button>
              </div>
            </div>

            {/* Enhanced Crop Composition Card (Right Rail, below Training Console) */}
            {datasetProfile && datasetProfile.cropDistribution.length > 0 && (
              <div className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Dataset Breakdown
                    </div>
                    <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                      Crop Composition in CSV
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Showing top {Math.min(10, datasetProfile.cropDistribution.length)} of{" "}
                      {datasetProfile.uniqueCrops} crops across {datasetProfile.totalRows.toLocaleString()} rows
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                      {datasetProfile.isBalanced ? "Balanced" : "Imbalanced"}
                    </span>
                  </div>
                </div>

                {/* Quick Summary Pills */}
                {(() => {
                  const dist = datasetProfile.cropDistribution;
                  const top = dist[0];
                  const least = dist[dist.length - 1];
                  return (
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Largest Class
                        </div>
                        <div className="font-display text-sm font-bold text-zinc-900 dark:text-white truncate mt-0.5">
                          {top.crop}
                        </div>
                        <div className="font-mono-metric text-[11px] text-amber-700 dark:text-amber-400">
                          {top.count} rows ({top.share}%)
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Smallest Class
                        </div>
                        <div className="font-display text-sm font-bold text-zinc-900 dark:text-white truncate mt-0.5">
                          {least.crop}
                        </div>
                        <div className="font-mono-metric text-[11px] text-sky-600 dark:text-sky-400">
                          {least.count} rows ({least.share}%)
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Total Classes
                        </div>
                        <div className="font-display text-sm font-bold text-zinc-900 dark:text-white mt-0.5">
                          {datasetProfile.uniqueCrops} Crops
                        </div>
                        <div className="font-mono-metric text-[11px] text-zinc-500 dark:text-zinc-400">
                          Avg {Math.round(datasetProfile.totalRows / Math.max(1, datasetProfile.uniqueCrops))} / crop
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Horizontal BarChart with all labels visible */}
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={datasetProfile.cropDistribution.slice(0, 10)}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 6, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#71717A" strokeOpacity={0.18} horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 10.5, fill: "#71717A" }} />
                      <YAxis
                        dataKey="crop"
                        type="category"
                        width={92}
                        interval={0}
                        tick={{ fontSize: 11, fill: "#A1A1AA", fontWeight: 600 }}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(245, 158, 11, 0.08)" }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const d = payload[0].payload;
                          return (
                            <div className="rounded-xl bg-zinc-900 border border-white/15 px-3 py-2 text-xs text-white shadow-xl">
                              <div className="font-bold text-white">{d.crop}</div>
                              <div className="font-mono-metric text-amber-400 mt-0.5">
                                {d.count} rows ({d.share}%)
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={14}>
                        {datasetProfile.cropDistribution.slice(0, 10).map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={
                              idx === 0
                                ? "#D97706"
                                : idx === 1
                                  ? "#F59E0B"
                                  : idx === 2
                                    ? "#0284C7"
                                    : idx === 3
                                      ? "#38BDF8"
                                      : "#71717A"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {datasetProfile.cropDistribution.length > 10 && (
                  <div className="pt-2 border-t border-zinc-200 dark:border-white/10 text-[11px] text-zinc-500 dark:text-zinc-400">
                    +{datasetProfile.cropDistribution.length - 10} more crops:{" "}
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {datasetProfile.cropDistribution
                        .slice(10)
                        .map((c) => c.crop)
                        .join(", ")}
                    </span>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>

        {/* Training Progress */}
        <AnimatePresence>
          {loading && progress && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Card className="p-8 mb-6 w-full bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 shadow-lg">
                <div className="flex flex-col items-center justify-center space-y-8">
                  <div className="relative">
                    <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary/20"></div>
                    <div className="absolute top-0 left-0 animate-spin rounded-full h-16 w-16 border-4 border-primary border-t-transparent"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <svg
                        className="h-8 w-8 text-primary animate-pulse"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="text-center space-y-3">
                    <span className="text-2xl font-bold text-foreground/90 dark:text-foreground/90 bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/80">
                      Training in Progress
                    </span>
                    <p className="text-sm text-muted-foreground max-w-lg leading-relaxed">
                      Please wait while we process your dataset. This may take a
                      few seconds to minutes depending on the size and complexity of your
                      data. We're optimizing the model for your agricultural
                      predictions.
                    </p>
                  </div>
                  <div className="w-full max-w-lg">
                    <div className="h-3 bg-muted rounded-full overflow-hidden shadow-inner">
                      <div className="h-full bg-gradient-to-r from-primary via-primary/80 to-primary animate-pulse"></div>
                    </div>
                    <div className="mt-3 flex items-center justify-center space-x-2 text-sm text-muted-foreground">
                      <svg
                        className="h-4 w-4 animate-bounce"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                        />
                      </svg>
                      <span>Processing your agricultural dataset...</span>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Training Results */}
        <AnimatePresence>
          {typedResult && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-8"
            >
              <Card>
                <div className="p-6">
                  <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                    <div>
                      <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white mb-1">
                        Training Results
                      </h2>
                      <p className="text-sm text-zinc-500 dark:text-zinc-400">
                        Algorithm:{" "}
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {typedResult.algorithm === "random_forest"
                            ? "Random Forest"
                            : "XGBoost"}
                        </span>
                      </p>
                    </div>
                    <Button
                      onClick={() => navigate("/prediction")}
                      className="rounded-full px-6"
                    >
                      Go to Prediction Studio
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <TrainingMetricsCard
                      title="Accuracy"
                      value={getMetricValue(typedResult, 'accuracy')}
                      description="Share of all test samples predicted with the right crop."
                    />
                    <TrainingMetricsCard
                      title="Precision"
                      value={getMetricValue(typedResult, 'precision')}
                      description="How often the model's predicted crop was actually correct."
                    />
                    <TrainingMetricsCard
                      title="Recall"
                      value={getMetricValue(typedResult, 'recall')}
                      description="How reliably the model identified each crop in the dataset."
                    />
                    <TrainingMetricsCard
                      title="F1 Score"
                      value={getMetricValue(typedResult, 'f1_score')}
                      description="Balanced score combining Precision and Recall."
                    />
                  </div>

                  {getFeatureImportance(typedResult).length > 0 && (() => {
                    const sortedFeatures = [...getFeatureImportance(typedResult)].sort(
                      (a, b) => b.importance - a.importance
                    );
                    const topFeature = sortedFeatures[0];
                    const top3Sum = sortedFeatures
                      .slice(0, 3)
                      .reduce((sum, f) => sum + f.importance * 100, 0)
                      .toFixed(1);
                    const accPct = ((Number(getMetricValue(typedResult, "accuracy")) || 0) * 100).toFixed(1);
                    return (
                      <div className="mt-6 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20 px-4 py-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                        <span className="font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mr-2">
                          Summary:
                        </span>
                        Achieved <strong className="font-mono-metric">{accPct}%</strong> validation accuracy.{" "}
                        <strong className="font-mono-metric">{topFeature.feature}</strong>{" "}
                        (<span className="font-mono-metric">{(topFeature.importance * 100).toFixed(1)}%</span>) is the strongest driver, and the top 3 factors account for{" "}
                        <strong className="font-mono-metric">{top3Sum}%</strong> of model decisions.
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
                    {/* Soil Nutrients vs. Climate Factors Influence Share (Donut) */}
                    {getFeatureImportance(typedResult).length > 0 && (() => {
                      const features = getFeatureImportance(typedResult);
                      const soilKeys = new Set(["n", "p", "k", "ph"]);
                      const soilSum = features
                        .filter((f) => soilKeys.has(f.feature.toLowerCase()))
                        .reduce((s, f) => s + f.importance * 100, 0);
                      const climateSum = features
                        .filter((f) => !soilKeys.has(f.feature.toLowerCase()))
                        .reduce((s, f) => s + f.importance * 100, 0);
                      const total = Math.max(1, soilSum + climateSum);
                      const soilPct = Number(((soilSum / total) * 100).toFixed(1));
                      const climatePct = Number((100 - soilPct).toFixed(1));
                      const groupData = [
                        { name: "Soil Factors (N, P, K, pH)", value: soilPct, fill: "#D97706" },
                        { name: "Climate Factors (Temp, Rain, Humid)", value: climatePct, fill: "#0284C7" },
                      ];
                      return (
                        <div className="lg:col-span-5 bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-5 rounded-2xl flex flex-col justify-between space-y-4">
                          <div>
                            <h3 className="font-display text-base font-bold mb-1 text-zinc-900 dark:text-white">
                              Soil vs. Climate Influence
                            </h3>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              How much the model relies on soil chemistry vs. weather conditions
                            </p>
                          </div>

                          <div className="h-44 w-full relative flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={groupData}
                                  dataKey="value"
                                  nameKey="name"
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={48}
                                  outerRadius={68}
                                  paddingAngle={3}
                                  startAngle={90}
                                  endAngle={-270}
                                >
                                  {groupData.map((entry, idx) => (
                                    <Cell key={idx} fill={entry.fill} />
                                  ))}
                                </Pie>
                                <Tooltip
                                  content={({ active, payload }) => {
                                    if (!active || !payload || !payload.length) return null;
                                    const d = payload[0].payload;
                                    return (
                                      <div className="rounded-xl bg-zinc-900 border border-white/15 px-3 py-2 text-xs text-white shadow-xl">
                                        <div className="font-semibold text-zinc-200">{d.name}</div>
                                        <div className="font-mono-metric font-bold text-amber-400 mt-0.5">
                                          {d.value}% influence
                                        </div>
                                      </div>
                                    );
                                  }}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                            <div className="pointer-events-none absolute text-center">
                              <div className="font-mono-metric text-base font-extrabold text-zinc-900 dark:text-white">
                                {soilPct >= climatePct ? `${soilPct}%` : `${climatePct}%`}
                              </div>
                              <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                {soilPct >= climatePct ? "Soil Led" : "Climate Led"}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-zinc-200 dark:border-white/10 text-center">
                            <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-3 py-2">
                              <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                                <span className="h-2 w-2 rounded-full bg-amber-600" />
                                Soil Share
                              </div>
                              <div className="font-mono-metric text-xs font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                                {soilPct}%
                              </div>
                            </div>
                            <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-3 py-2">
                              <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                                <span className="h-2 w-2 rounded-full bg-sky-600" />
                                Climate Share
                              </div>
                              <div className="font-mono-metric text-xs font-bold text-sky-600 dark:text-sky-400 mt-0.5">
                                {climatePct}%
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Ranked Vertical Column Chart (Feature Importance) */}
                    {getFeatureImportance(typedResult).length > 0 && (() => {
                      const climateKeys = new Set(["temperature", "humidity", "rainfall"]);
                      const colData = [...getFeatureImportance(typedResult)]
                        .sort((a, b) => b.importance - a.importance)
                        .map((f) => {
                          const isClimate = climateKeys.has(f.feature.toLowerCase());
                          return {
                            feature: f.feature,
                            shortLabel:
                              f.feature.toLowerCase() === "temperature"
                                ? "temp"
                                : f.feature,
                            category: isClimate ? "Climate" : "Soil",
                            isClimate,
                            importance: Number((f.importance * 100).toFixed(1)),
                          };
                        });

                      return (
                        <div className="lg:col-span-7 bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-5 rounded-2xl">
                          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                            <div>
                              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                                Key Factors (Feature Importance)
                              </h3>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                Ranked % influence of each soil &amp; climate input
                              </p>
                            </div>
                            <div className="flex items-center gap-3 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                                Soil
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
                                Climate
                              </span>
                            </div>
                          </div>
                          <div className="h-60 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={colData}
                                margin={{ top: 22, right: 12, left: -12, bottom: 4 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="#71717A" strokeOpacity={0.18} vertical={false} />
                                <XAxis
                                  dataKey="shortLabel"
                                  interval={0}
                                  tick={{ fontSize: 11, fill: "#A1A1AA", fontWeight: 600 }}
                                />
                                <YAxis
                                  tick={{ fontSize: 10.5, fill: "#A1A1AA" }}
                                  unit="%"
                                />
                                <Tooltip
                                  cursor={{ fill: "rgba(245, 158, 11, 0.08)" }}
                                  content={({ active, payload }) => {
                                    if (!active || !payload || !payload.length) return null;
                                    const d = payload[0].payload;
                                    return (
                                      <div className="rounded-xl bg-zinc-900 border border-white/15 px-3 py-2 text-xs text-white shadow-xl">
                                        <div className="font-bold text-white flex items-center justify-between gap-3">
                                          <span>{d.feature}</span>
                                          <span className={d.isClimate ? "text-sky-400" : "text-amber-400"}>
                                            {d.category}
                                          </span>
                                        </div>
                                        <div className="font-mono-metric font-semibold text-zinc-200 mt-0.5">
                                          Importance: {d.importance}%
                                        </div>
                                      </div>
                                    );
                                  }}
                                />
                                <Bar dataKey="importance" radius={[8, 8, 0, 0]} maxBarSize={42}>
                                  <LabelList
                                    dataKey="importance"
                                    position="top"
                                    formatter={(v: number) => `${v}%`}
                                    style={{ fontSize: 10.5, fontWeight: 700, fill: "#A1A1AA" }}
                                  />
                                  {colData.map((entry, idx) => (
                                    <Cell
                                      key={idx}
                                      fill={entry.isClimate ? "#0284C7" : "#D97706"}
                                    />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Dataset Preview Modal */}
      <AnimatePresence>
        {showPreviewModal && previewData && previewData.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 rounded-3xl w-[92%] max-w-6xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            >
              <div className="shrink-0 flex justify-between items-center p-5 border-b border-zinc-200 dark:border-white/10">
                <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                  Dataset Preview
                </h3>
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>

              <div className="shrink-0 p-4 border-b dark:border-gray-700">
                <div className="flex items-center gap-4">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={handleSearch}
                      placeholder="Search in dataset..."
                      className="w-full px-4 py-2 rounded-lg border dark:border-gray-700 bg-white dark:bg-[#171310] text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => {
                          setSearchQuery("");
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="18" y1="6" x2="6" y2="18"></line>
                          <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                  {filteredData
                    ? `Showing ${filteredData.length} of ${previewData.length} rows`
                    : `Showing ${previewData.length} rows`}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-auto p-4">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-[#0f0c0a] sticky top-0">
                    <tr>
                      {previewData &&
                        previewData[0] &&
                        Object.keys(previewData[0]).map((header, idx) => (
                          <th
                            key={idx}
                            className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                          >
                            {header}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-[#0f0c0a] divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredData &&
                      (showAllRows
                        ? filteredData
                        : filteredData.slice(
                          (currentPage - 1) * rowsPerPage,
                          currentPage * rowsPerPage
                        )
                      ).map((row, rowIdx) => (
                        <tr
                          key={rowIdx}
                          className={
                            rowIdx % 2 === 0
                              ? "bg-gray-50 dark:bg-[#171310]"
                              : ""
                          }
                        >
                          {Object.values(row).map((value, cellIdx) => (
                            <td
                              key={cellIdx}
                              className="px-4 py-2 text-sm text-gray-900 dark:text-gray-200"
                            >
                              {formatPreviewCell(value)}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
                {filteredData?.length === 0 && (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    No matching results found
                  </div>
                )}
              </div>

              <div className="shrink-0 flex flex-wrap justify-between items-center gap-3 p-4 border-t dark:border-gray-700">
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  {filteredData && previewData
                    ? showAllRows
                      ? `Showing all ${filteredData.length} matches (${previewData.length} total rows)`
                      : `Showing ${filteredData.length === 0
                        ? 0
                        : (currentPage - 1) * rowsPerPage + 1
                      }-${Math.min(
                        currentPage * rowsPerPage,
                        filteredData.length
                      )} of ${filteredData.length} matches (${previewData.length} total rows)`
                    : ""}
                </div>
                <div className="flex items-center gap-2">
                  {filteredData && filteredData.length > rowsPerPage && (
                    <>
                      {!showAllRows && (
                        <>
                          <Button
                            variant="outline"
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                          >
                            Previous
                          </Button>
                          <span className="text-sm text-gray-600 dark:text-gray-300 px-2">
                            Page {currentPage} of {Math.ceil(filteredData.length / rowsPerPage)}
                          </span>
                          <Button
                            variant="outline"
                            onClick={() =>
                              setCurrentPage((p) =>
                                Math.min(Math.ceil(filteredData.length / rowsPerPage), p + 1)
                              )
                            }
                            disabled={currentPage >= Math.ceil(filteredData.length / rowsPerPage)}
                          >
                            Next
                          </Button>
                        </>
                      )}
                      <Button
                        variant="outline"
                        onClick={() => setShowAllRows((prev) => !prev)}
                      >
                        {showAllRows ? "Paginate (100/page)" : `Show All (${filteredData.length})`}
                      </Button>
                    </>
                  )}
                  <Button onClick={() => setShowPreviewModal(false)}>
                    Close
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
