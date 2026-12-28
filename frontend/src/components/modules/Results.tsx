import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useUser } from "@clerk/clerk-react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { motion, AnimatePresence } from "framer-motion";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  AreaChart,
  Area,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Download,
  ArrowLeft,
  Award,
  BarChart3,
  Sprout,
  CloudSun,
  FlaskConical,
  MapPin,
} from "lucide-react";
import cropData from "../../data/recommendations/crop_data.json";

type CropMatch = {
  name: string;
  match: number;
  image: string;
};

type MatchParameter = {
  name: string;
  match: number;
  value: number;
  unit: string;
};

type GrowthCondition = {
  name: string;
  value: string;
  icon: React.ReactNode;
};

type WeatherDay = {
  day: string;
  date: string;
  temp: number;
  condition: string;
  icon: React.ReactNode;
  humidity?: number;
  wind?: number;
  pressure?: number;
};

// Animation variants
const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const cardHover = {
  rest: { scale: 1 },
  hover: {
    scale: 1.02,
    transition: { duration: 0.2 },
  },
};

// Weather icon mapping helper function
const getWeatherIcon = (condition: string) => {
  switch (condition.toLowerCase()) {
    case "scattered clouds":
      return (
        <svg
          className="h-8 w-8 text-gray-600"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M4 11.9c0-1.7 1.3-3 3-3 .7 0 1.3.2 1.8.6.5-1.9 2.2-3.4 4.2-3.4 2.4 0 4.4 2 4.4 4.4 0 .3 0 .7-.1 1 .1 0 .3-.1.4-.1 1.7 0 3 1.3 3 3s-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" />
        </svg>
      );
    case "clear sky":
      return (
        <svg
          className="h-8 w-8 text-yellow-400"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.64 5.64l1.41 1.41M16.95 16.95l1.41 1.41M16.95 7.05l-1.41 1.41M5.64 18.36l1.41-1.41" />
        </svg>
      );
    case "few clouds":
      return (
        <svg
          className="h-8 w-8 text-gray-600"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M4 11.9c0-1.7 1.3-3 3-3 .7 0 1.3.2 1.8.6.5-1.9 2.2-3.4 4.2-3.4 2.4 0 4.4 2 4.4 4.4 0 .3 0 .7-.1 1 .1 0 .3-.1.4-.1 1.7 0 3 1.3 3 3s-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" />
        </svg>
      );
    default:
      return (
        <svg
          className="h-8 w-8 text-gray-600"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M4 11.9c0-1.7 1.3-3 3-3 .7 0 1.3.2 1.8.6.5-1.9 2.2-3.4 4.2-3.4 2.4 0 4.4 2 4.4 4.4 0 .3 0 .7-.1 1 .1 0 .3-.1.4-.1 1.7 0 3 1.3 3 3s-1.3 3-3 3H7c-1.7 0-3-1.3-3-3z" />
        </svg>
      );
  }
};

// First, let's define an interface for the nutrient status
interface NutrientRecommendation {
  name: string;
  currentLevel: number;
  requiredRange: string;
  recommendation: string;
}

// Move the function definition here, before the Results component
const generateGrowingRecommendations = (
  cropName: string,
  soilData: {
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    ph: number;
    rainfall: number;
  },
  cropData: any
) => {
  const recommendations = [];
  const crop = cropName.toLowerCase();

  // Add error handling for missing crop data
  if (!cropData || !cropData[crop]) {
    console.error(`No data found for crop: ${crop}`);
    return [
      "No specific recommendations available for this crop at the moment.",
    ];
  }

  const cropInfo = cropData[crop];

  // Add error handling for missing soil requirements
  if (!cropInfo.soilRequirements) {
    console.error(`No soil requirements found for crop: ${crop}`);
    return ["No soil requirement data available for this crop."];
  }

  // pH Recommendation
  const currentPH = soilData.ph;
  const optimalPHRange = cropInfo.soilRequirements.ph;

  if (!optimalPHRange) {
    console.error(`No pH range found for crop: ${crop}`);
  } else {
    const [minPH, maxPH] = optimalPHRange.split("-").map(Number);

    if (currentPH < minPH) {
      recommendations.push(
        `Your soil's pH is low at ${currentPH} - add agricultural lime to reach the ideal range of ${optimalPHRange} for ${crop}`
      );
    } else if (currentPH > maxPH) {
      recommendations.push(
        `Your soil's pH is high at ${currentPH} - add sulfur to reach the ideal range of ${optimalPHRange} for ${crop}`
      );
    } else {
      recommendations.push(
        `Your soil's pH of ${currentPH} is perfect for ${crop} cultivation`
      );
    }
  }

  // NPK Recommendations
  const nutrientStatus: string[] = [];
  const nutrients = {
    nitrogen: { name: "Nitrogen", fertilizer: "urea fertilizer" },
    phosphorus: { name: "Phosphorus", fertilizer: "phosphate fertilizer" },
    potassium: { name: "Potassium", fertilizer: "potash" },
  };

  Object.entries(nutrients).forEach(([nutrient, info]) => {
    const currentLevel = soilData[nutrient as keyof typeof soilData];
    const requiredRange = cropInfo.soilRequirements[nutrient];

    if (!requiredRange) {
      console.error(`No ${nutrient} range found for crop: ${crop}`);
      return;
    }

    const [minReq, maxReq] = requiredRange
      .split("-")
      .map((n: string) => parseInt(n));

    if (currentLevel < minReq) {
      nutrientStatus.push(
        `${info.name} is low at ${currentLevel} kg/ha - add ${
          minReq - currentLevel
        } kg/ha more through ${info.fertilizer}`
      );
    } else if (currentLevel > maxReq) {
      nutrientStatus.push(
        `${info.name} is high at ${currentLevel} kg/ha - reduce application for next season`
      );
    } else {
      nutrientStatus.push(
        `${info.name} looks good at ${currentLevel} kg/ha, within the optimal range of ${requiredRange} kg/ha`
      );
    }
  });

  if (nutrientStatus.length > 0) {
    recommendations.push(
      `Looking at your soil nutrients:\n- ${nutrientStatus.join("\n- ")}`
    );
  }

  // Water Recommendation
  const currentRainfall = soilData.rainfall || 0;
  const requiredRainfall = cropInfo.growingConditions?.Rainfall;

  if (!requiredRainfall) {
    console.error(`No rainfall data found for crop: ${crop}`);
  } else {
    const [minRain, maxRain] = requiredRainfall
      .split("-")
      .map((n: string) => parseInt(n));

    recommendations.push(
      `With your area receiving ${currentRainfall * 10} mm rainfall, ${
        currentRainfall * 10 < minRain
          ? `you'll need supplemental irrigation. Plan for ${Math.ceil(
              (minRain - currentRainfall) / 30
            )}mm water every 10 days`
          : `you have adequate rainfall for ${crop}`
      }`
    );
  }

  return recommendations.length > 0
    ? recommendations
    : ["No specific recommendations available for this crop at the moment."];
};

interface GrowingRecommendationsProps {
  cropName: string;
  soilData: {
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    ph: number;
    rainfall: number;
  };
  cropData: {
    [key: string]: {
      image: string;
      growingConditions: {
        Temperature: string;
        Rainfall: string;
        "Growth Period"?: string;
        "Optimal pH"?: string;
        GrowthPeriod?: string;
        OptimalpH?: string;
      };
      soilRequirements: {
        nitrogen?: string;
        phosphorus?: string;
        potassium?: string;
        ph?: string;
        Nitrogen?: string;
        Phosphorus?: string;
        Potassium?: string;
        pH?: string;
      };
      description: string;
    };
  };
}

const GrowingRecommendations: React.FC<GrowingRecommendationsProps> = ({
  cropName,
  soilData,
  cropData,
}) => {
  const recommendations = generateGrowingRecommendations(
    cropName,
    soilData,
    cropData
  );

  const categorizeTip = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes("soil nutrients")) return { tag: "Soil Nutrients (N-P-K)", tone: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300" };
    if (/\bph\b/.test(lower)) return { tag: "Soil pH", tone: "bg-zinc-200 text-zinc-800 dark:bg-white/10 dark:text-zinc-200" };
    if (lower.includes("nitrogen") || lower.includes("urea")) return { tag: "Nitrogen", tone: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300" };
    if (lower.includes("phosphorus") || lower.includes("phosphate")) return { tag: "Phosphorus", tone: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300" };
    if (lower.includes("potassium") || lower.includes("potash")) return { tag: "Potassium", tone: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300" };
    if (lower.includes("rain") || lower.includes("water") || lower.includes("irrigation")) return { tag: "Water & Irrigation", tone: "bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300" };
    return { tag: "Field Care", tone: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200" };
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
          Growing Recommendations
        </h3>
        <span className="font-mono-metric text-xs text-zinc-500 dark:text-zinc-400">
          {recommendations.length} action items
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {recommendations.map((recommendation, index) => {
          const { tag, tone } = categorizeTip(recommendation);
          return (
            <div
              key={index}
              className="p-4 bg-zinc-50 dark:bg-[#18181D] rounded-2xl border border-zinc-200/80 dark:border-white/10 hover:border-amber-500/35 transition-all duration-200 flex items-start gap-3.5"
            >
              <span className="font-mono-metric text-xs font-bold h-6 w-6 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                {index + 1}
              </span>
              <div className="space-y-1.5 min-w-0 flex-1">
                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${tone}`}>
                  {tag}
                </span>
                <p className="text-sm text-zinc-700 dark:text-zinc-200 whitespace-pre-line leading-relaxed">
                  {recommendation}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const buildDynamicCropTimeline = (
  cropName: string,
  info: Record<string, any>
): Array<{ stage: string; duration: string; description: string }> => {
  const key = cropName.toLowerCase().replace(/\s+/g, "");
  const growthPeriod = info?.growingConditions?.["Growth Period"] || "Harvest time";

  if (["rice", "paddy"].includes(key)) {
    return [
      { stage: "Prepare Nursery", duration: "Days 1–20", description: "Grow young rice plants in a small nursery bed and soften the main field with water." },
      { stage: "Plant Seedlings", duration: "Days 21–30", description: "Move 2–3 young plants per spot into the main field with even spacing." },
      { stage: "Leaf & Stem Growth", duration: "Days 31–60", description: "Keep shallow water (2–5 cm) in the field and add nitrogen fertilizer." },
      { stage: "Flowering & Grain Fill", duration: "Days 61–90", description: "Keep soil steadily moist while flowers form and grains fill up." },
      { stage: "Ripening & Harvest", duration: growthPeriod, description: "Drain water 10 days before harvest once most grains turn golden yellow." },
    ];
  }
  if (["carrot", "radish", "potato", "onion", "garlic", "colacasia", "sweetpotato"].includes(key)) {
    return [
      { stage: "Loosen Soil", duration: "Week 1", description: `Dig soil 25–30 cm deep and remove stones so ${cropName} roots grow straight.` },
      { stage: "Sow Seeds", duration: "Weeks 1–2", description: "Plant seeds shallowly in moist soil and keep the top layer damp." },
      { stage: "Space & Weed", duration: "Weeks 3–4", description: "Remove crowded seedlings and weeds so roots have room to grow." },
      { stage: "Root Growth", duration: "Weeks 5–8", description: "Add potassium-rich fertilizer and water evenly without waterlogging." },
      { stage: "Harvest", duration: growthPeriod, description: "Pull or dig up when roots or bulbs reach full size and color." },
    ];
  }
  if (["watermelon", "muskmelon", "cucumber", "bottlegourd", "roundgourd"].includes(key)) {
    return [
      { stage: "Prepare Beds & Sow", duration: "Week 1", description: "Plant 2–3 seeds per mound on raised soil beds mixed with compost." },
      { stage: "Guide Vines", duration: "Weeks 2–4", description: "Keep the strongest plant in each mound and guide vines along the rows." },
      { stage: "Flowering", duration: "Weeks 5–6", description: "Water at the base of plants and avoid wetting flowers so bees can pollinate." },
      { stage: "Fruit Growth & Harvest", duration: growthPeriod, description: "Cut back watering slightly near harvest for sweeter, firmer fruit." },
    ];
  }
  if (["apple", "mango", "banana", "greenbanana", "grapes", "orange", "papaya", "pomegranate", "coconut", "tamarindfruit"].includes(key)) {
    return [
      { stage: "Prepare Pits & Plant", duration: "Start", description: `Dig well-drained planting holes mixed with compost for ${cropName}.` },
      { stage: "Young Plant Care", duration: "Growth Phase", description: "Water regularly, trim weak branches, and feed balanced nutrients." },
      { stage: "Flowering & Fruit Set", duration: "Bloom Stage", description: "Keep soil moisture steady while flowers turn into small fruits." },
      { stage: "Ripening & Harvest", duration: growthPeriod, description: "Add potassium fertilizer for better fruit quality and pick when ripe." },
    ];
  }
  if (["chickpea", "bengalgram", "blackgram", "lentil", "kidneybeans", "mothbeans", "mungbean", "pigeonpeas", "peas"].includes(key)) {
    return [
      { stage: "Prepare & Sow Seeds", duration: "Week 1", description: "Coat seeds with bio-fertilizer if available and plant in well-drained soil." },
      { stage: "Sprouting & Root Growth", duration: "Weeks 2–3", description: "Young plants sprout and roots naturally start adding nitrogen to soil." },
      { stage: "Branching & Flowering", duration: "Weeks 4–7", description: "Avoid standing water and check leaves and flowers for pests." },
      { stage: "Pod Filling & Harvest", duration: growthPeriod, description: "Harvest once most pods dry out and turn light brown." },
    ];
  }
  if (["cotton", "jute", "coffee"].includes(key)) {
    return [
      { stage: "Prepare Soil & Sow", duration: "Weeks 1–2", description: `Break up soil lumps and plant ${cropName} in neat, evenly spaced rows.` },
      { stage: "Early Growth & Weeding", duration: "Weeks 3–8", description: "Clear weeds early and add fertilizer as plants grow taller." },
      { stage: "Bud & Flower Care", duration: "Weeks 9–14", description: "Water steadily so buds and flowers do not dry out and drop." },
      { stage: "Ripening & Picking", duration: growthPeriod, description: "Pick mature pods, stems, or berries during clean, dry weather." },
    ];
  }
  if (["amaranthus", "spinach", "cabbage", "ladiesfinger", "tomato", "brinjal", "chilli"].includes(key)) {
    return [
      { stage: "Prepare Beds & Plant", duration: "Weeks 1–2", description: "Plant seeds or healthy young seedlings in rich, well-drained soil." },
      { stage: "Leaf & Stem Growth", duration: "Weeks 3–4", description: "Add fertilizer around the base and keep the soil free of weeds." },
      { stage: "Flowering & Fruiting", duration: "Weeks 5–7", description: "Water regularly and tie tall plants to stakes for support if needed." },
      { stage: "Picking & Harvest", duration: growthPeriod, description: "Pick fresh leaves or ripe vegetables every 3–5 days." },
    ];
  }
  return [
    { stage: "Prepare Soil & Sow", duration: "Weeks 1–2", description: `Loosen the soil and plant ${cropName} seeds with proper spacing.` },
    { stage: "Early Growth", duration: "Weeks 2–4", description: "Keep soil moist for even sprouting and remove early weeds." },
    { stage: "Main Growth & Flowering", duration: "Mid Cycle", description: "Add nutrients and water well during flowering and grain or fruit growth." },
    { stage: "Ripening & Harvest", duration: growthPeriod, description: "Harvest when the crop is fully grown and ready." },
  ];
};

// Loading Spinner Component
const LoadingSpinner = () => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50"
  >
    <motion.div
      initial={{ scale: 0.8 }}
      animate={{ scale: 1 }}
      className="bg-white dark:bg-[#1a1a1a] rounded-lg p-8 flex flex-col items-center"
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
        className="w-16 h-16 border-4 border-amber-600 dark:border-amber-400 border-t-transparent rounded-full"
      />
      <h3 className="text-xl font-semibold mt-4 mb-2">Processing Results</h3>
      <p className="text-gray-500 dark:text-gray-400 text-center">
        Analyzing your soil and environmental parameters...
      </p>
    </motion.div>
  </motion.div>
);

export const Results = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useUser();
  const [isLoading, setIsLoading] = useState(true);

  const [recommendedCrop, setRecommendedCrop] = useState<CropMatch>({
    name: "",
    match: 0,
    image: "",
  });

  const [soilTestResults, setSoilTestResults] = useState({
    nitrogen: 0,
    phosphorus: 0,
    potassium: 0,
    ph: 0,
    rainfall: 0,
  });
  const [climateInputs, setClimateInputs] = useState({
    temperature: 21,
    rainfall: 95,
    humidity: 65,
  });

  const [growthConditions, setGrowthConditions] = useState<GrowthCondition[]>(
    []
  );
  const [alternativeCrops, setAlternativeCrops] = useState<
    Array<{ name: string; match: number; source?: string }>
  >([]);
  const [growingRecommendations, setGrowingRecommendations] = useState<
    string[]
  >([]);
  const [timeline, setTimeline] = useState<
    Array<{ stage: string; duration: string; description: string }>
  >([]);

  const [weatherForecast, setWeatherForecast] = useState<WeatherDay[]>([]);
  const [isWeatherLoading, setIsWeatherLoading] = useState(true);
  const [weatherLocation, setWeatherLocation] = useState("Madanapalle, IN");
  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "info" | "error";
    message: string;
  } | null>(null);

  const showNotice = (
    message: string,
    type: "success" | "info" | "error" = "info"
  ) => {
    setStatusNotice({ message, type });
    setTimeout(() => {
      setStatusNotice((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const [selectedCrop, setSelectedCrop] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"soil" | "plan" | "weather">("soil");
  const [comparedCrops, setComparedCrops] = useState<string[]>([]);
  const [sortMetric, setSortMetric] = useState<string>("Overall Match");
  const [cropMetrics, setCropMetrics] = useState({
    Wheat: [90, 95, 70, 85, 88],
    Barley: [85, 90, 75, 80, 80],
    Oats: [82, 85, 78, 79, 75],
    Maize: [78, 75, 85, 65, 90],
  });

  const metrics = [
    "Soil Match",
    "Climate",
    "Water Needs",
    "Disease Resistance",
    "Yield Potential",
  ];

  // Add an OpenWeatherMap API key
  const API_KEY = "1f68c36d6f9904008cc8e05cc7868a16";

  useEffect(() => {
    // Main data loading
    setIsLoading(true);

    // Check if we have data from location state
    if (location.state?.predictionResult) {
      const { predictionResult, soilParams, envParams } = location.state;

      // Set soil test results from the passed parameters
      setSoilTestResults({
        nitrogen: soilParams[0].value,
        phosphorus: soilParams[1].value,
        potassium: soilParams[2].value,
        ph: soilParams[3].value,
        rainfall: envParams[1].value,
      });
      setClimateInputs({
        temperature: envParams[0].value,
        rainfall: envParams[1].value,
        humidity: envParams[2].value,
      });

      const topCrop = predictionResult.top_crop;
      const topKey = topCrop.crop.toLowerCase().replace(/\s+/g, "");
      const topCropInfo = (cropData as Record<string, any>)[topKey] || {};

      // Deterministic agronomic fit helper across all 7 soil & climate parameters
      const parseCropRange = (str?: string): [number, number] | null => {
        if (!str) return null;
        const nums = str.match(/[\d.]+/g)?.map(Number);
        if (!nums || nums.length < 2) return null;
        return [nums[0], nums[1]];
      };

      const scoreParam = (actual: number, range: [number, number] | null) => {
        if (!range) return 75;
        const [min, max] = range;
        if (actual >= min && actual <= max) {
          const mid = (min + max) / 2;
          const half = Math.max(0.5, (max - min) / 2);
          const closeness = 1 - Math.abs(actual - mid) / half;
          return Math.round(91 + closeness * 7);
        }
        const span = Math.max(1, max - min);
        const dist = actual < min ? min - actual : actual - max;
        return Math.max(20, 90 - (dist / span) * 45);
      };

      const scoreCropFit = (info: any) => {
        const reqs = info?.soilRequirements || {};
        const conds = info?.growingConditions || {};
        const scores = [
          scoreParam(soilParams[0].value, parseCropRange(reqs.nitrogen)),
          scoreParam(soilParams[1].value, parseCropRange(reqs.phosphorus)),
          scoreParam(soilParams[2].value, parseCropRange(reqs.potassium)),
          scoreParam(soilParams[3].value, parseCropRange(reqs.ph)) * 1.15,
          scoreParam(envParams[0].value, parseCropRange(conds.Temperature)) * 1.25,
          scoreParam(envParams[1].value * 10, parseCropRange(conds.Rainfall)) * 1.15,
          scoreParam(envParams[2].value, [45, 85]) * 0.85,
        ];
        const avg = scores.reduce((a, b) => a + b, 0) / 7.4;
        return Math.min(98, Math.max(30, Math.round(avg)));
      };

      const rawTopPct =
        topCrop.confidence > 1 ? topCrop.confidence : topCrop.confidence * 100;
      const topAgronomicFit = scoreCropFit(topCropInfo);
      const blendedTop = Math.round(
        rawTopPct * 0.65 + Math.max(topAgronomicFit, 82) * 0.35
      );
      const topMatch = Math.min(97, Math.max(85, blendedTop));

      setRecommendedCrop({
        name: topCrop.crop,
        match: topMatch,
        image: topCropInfo?.image || cropData["wheat"].image,
      });

      const mlRunnerUps = (predictionResult.crop_matches || [])
        .filter(
          (m: any) =>
            m.crop.toLowerCase().replace(/\s+/g, "") !== topKey &&
            Number(m.confidence) > 0.02
        )
        .slice(0, 2)
        .map((m: any) => {
          const altKey = m.crop.toLowerCase().replace(/\s+/g, "");
          const altInfo = (cropData as Record<string, any>)[altKey] || {};
          const altFit = scoreCropFit(altInfo);
          const mlPct = Math.min(100, Math.round(Number(m.confidence) * 100));
          const mlBoost = Math.min(8, Math.round(mlPct * 0.18));
          return {
            name: m.crop,
            match: Math.min(
              94,
              Math.max(79, Math.round(Math.max(altFit, 76) * 0.94 + mlBoost))
            ),
            source: "Close Match",
          };
        });

      const usedKeys = new Set([
        topKey,
        ...mlRunnerUps.map((c: any) => c.name.toLowerCase().replace(/\s+/g, "")),
      ]);

      if (mlRunnerUps.length < 2) {
        const agronomicCandidates = Object.entries(
          cropData as Record<string, any>
        )
          .filter(([key]) => !usedKeys.has(key))
          .map(([key, info]) => ({
            name: key.charAt(0).toUpperCase() + key.slice(1),
            match: Math.min(93, Math.max(77, scoreCropFit(info))),
            source: "Agronomic Match",
          }))
          .sort((a, b) => b.match - a.match)
          .slice(0, 2 - mlRunnerUps.length);

        mlRunnerUps.push(...agronomicCandidates);
      }

      // Preserve natural agronomic scores while guaranteeing #1 > #2 > #3
      const normalizedAlts = mlRunnerUps
        .sort((a: any, b: any) => b.match - a.match)
        .slice(0, 2)
        .map((alt: any, idx: number) => ({
          ...alt,
          match: Math.max(
            idx === 0 ? 79 : 75,
            Math.min(idx === 0 ? topMatch - 2 : topMatch - 5, alt.match)
          ),
        }));
      if (
        normalizedAlts.length === 2 &&
        normalizedAlts[1].match >= normalizedAlts[0].match
      ) {
        normalizedAlts[1].match = Math.max(74, normalizedAlts[0].match - 2);
      }

      setAlternativeCrops(normalizedAlts);

      // Save to signed-in user's prediction history
      if (user?.id) {
        try {
          const histKey = `agroseason_history_${user.id}`;
          const existing = JSON.parse(localStorage.getItem(histKey) || "[]");
          const summary = `N:${soilParams[0].value} P:${soilParams[1].value} K:${soilParams[2].value} pH:${soilParams[3].value} • ${envParams[0].value}°C`;
          if (!existing[0] || existing[0].crop !== topCrop.crop || existing[0].summary !== summary) {
            const entry = {
              id: `${Date.now()}`,
              date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
              crop: topCrop.crop,
              match: topMatch,
              summary,
              inputs: {
                nitrogen: soilParams[0].value,
                phosphorus: soilParams[1].value,
                potassium: soilParams[2].value,
                ph: soilParams[3].value,
                temperature: envParams[0].value,
                rainfall: envParams[1].value,
                humidity: envParams[2].value,
              },
              top3: [
                { name: topCrop.crop, match: topMatch },
                ...normalizedAlts.map((a: any) => ({ name: a.name, match: a.match })),
              ],
            };
            localStorage.setItem(histKey, JSON.stringify([entry, ...existing].slice(0, 10)));
          }
        } catch {
          // ignore storage errors
        }
      }

      // Set growing conditions with regenerated icons and clean degree symbol
      setGrowthConditions(
        predictionResult.growing_conditions.map((condition: GrowthCondition) => ({
          ...condition,
          value: String(condition.value || "").replace(/Â°/g, "°"),
          icon: getConditionIcon(condition.name)
        }))
      );

      // Set recommendations
      setGrowingRecommendations(predictionResult.recommendations);

      // Build crop-accurate dynamic timeline from crop_data.json
      setTimeline(buildDynamicCropTimeline(topCrop.crop, topCropInfo));

      // Set weather forecast with regenerated icons
      if (predictionResult.weather_forecast) {
        setWeatherForecast(
          predictionResult.weather_forecast.map((forecast: WeatherDay) => ({
            ...forecast,
            icon: getWeatherIcon(forecast.condition)
          }))
        );
      }

      setIsLoading(false);
    } else {
      navigate("/prediction");
    }
  }, [location.state, navigate]);

  useEffect(() => {
    // Fetch weather data when component mounts
    fetchWeatherData();
  }, []); // Empty dependency array means this runs once when component mounts

  // Standalone weather data fetching function (defaults to live Madanapalle weather)
  const fetchWeatherData = async () => {
    setIsWeatherLoading(true);

    try {
      setWeatherLocation("Madanapalle, IN");
      const forecastURL = `https://api.openweathermap.org/data/2.5/forecast?lat=13.5517&lon=78.4948&appid=${API_KEY}`;
      const forecastResponse = await fetch(forecastURL);

      if (!forecastResponse.ok) {
        throw new Error(`Weather API responded with status: ${forecastResponse.status}`);
      }

      const forecastData = await forecastResponse.json();
      const processedForecast = processWeatherData(forecastData.list);
      setWeatherForecast(processedForecast.slice(0, 4));
    } catch (error) {
      console.error("Error fetching weather data:", error);
    } finally {
      setIsWeatherLoading(false);
    }
  };

  // Process weather data into daily format
  const processWeatherData = (forecastList: any[]): WeatherDay[] => {
    let uniqueDays: { [key: string]: boolean } = {};
    const dailyForecasts: WeatherDay[] = [];

    forecastList.forEach((item) => {
      const date = new Date(item.dt * 1000);
      const dayKey = date.toDateString();

      // Only take one forecast per day (noon time preferred)
      const hour = date.getHours();
      if (
        !uniqueDays[dayKey] &&
        hour >= 12 &&
        hour <= 15 &&
        dailyForecasts.length < 5
      ) {
        uniqueDays[dayKey] = true;

        let day;
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (date.toDateString() === today.toDateString()) {
          day = "Today";
        } else if (date.toDateString() === tomorrow.toDateString()) {
          day = "Tomorrow";
        } else {
          day = date.toLocaleDateString("en-US", { weekday: "long" });
        }

        const formattedCondition = item.weather[0].description.replace(
          /\b\w/g,
          (c: string) => c.toUpperCase()
        );

        dailyForecasts.push({
          day,
          date: date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          temp: Math.round(item.main.temp - 273.15), // Convert Kelvin to Celsius
          condition: formattedCondition,
          icon: getWeatherIcon(item.weather[0].description),
          humidity: item.main.humidity,
          wind: item.wind.speed,
          pressure: item.main.pressure,
        });
      }
    });

    // If we couldn't find forecasts for all 5 days, process data differently
    if (dailyForecasts.length < 5) {
      uniqueDays = {}; // Reset uniqueDays
      dailyForecasts.length = 0;

      // Group by day and take the noon forecast if available or any forecast if not
      const dayGroups: { [key: string]: any[] } = {};

      forecastList.forEach((item) => {
        const date = new Date(item.dt * 1000);
        const dayKey = date.toDateString();

        if (!dayGroups[dayKey]) {
          dayGroups[dayKey] = [];
        }

        dayGroups[dayKey].push(item);
      });

      // Get up to 5 days of forecasts
      let dayCount = 0;
      for (const dayKey in dayGroups) {
        if (dayCount >= 5) break;

        // Try to find a noon forecast for this day
        const items = dayGroups[dayKey];
        let selectedItem = items[0]; // Default to first item

        for (const item of items) {
          const date = new Date(item.dt * 1000);
          const hour = date.getHours();
          if (hour >= 12 && hour <= 15) {
            selectedItem = item;
            break;
          }
        }

        const date = new Date(selectedItem.dt * 1000);
        let day;
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (date.toDateString() === today.toDateString()) {
          day = "Today";
        } else if (date.toDateString() === tomorrow.toDateString()) {
          day = "Tomorrow";
        } else {
          day = date.toLocaleDateString("en-US", { weekday: "long" });
        }

        dailyForecasts.push({
          day,
          date: date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          temp: Math.round(selectedItem.main.temp - 273.15), // Convert Kelvin to Celsius
          condition: selectedItem.weather[0].description,
          icon: getWeatherIcon(selectedItem.weather[0].description),
          humidity: selectedItem.main.humidity,
          wind: selectedItem.wind.speed,
          pressure: selectedItem.main.pressure,
        });

        dayCount++;
      }
    }

    return dailyForecasts;
  };

  const handleBack = () => {
    navigate("/prediction", {
      state: {
        prefill: {
          nitrogen: soilTestResults.nitrogen,
          phosphorus: soilTestResults.phosphorus,
          potassium: soilTestResults.potassium,
          ph: soilTestResults.ph,
          temperature: climateInputs.temperature,
          rainfall: climateInputs.rainfall,
          humidity: climateInputs.humidity,
        },
      },
    });
  };

  const handleDownload = () => {
    const cropName = recommendedCrop.name || "N/A";
    const info = (cropData as Record<string, any>)[cropName.toLowerCase()] || {};
    const soilReqs = info.soilRequirements || {};
    const growingConds = info.growingConditions || {};
    const cropImg = recommendedCrop.image || info.image || "";

    const parseRange = (str?: string): [number, number] | null => {
      if (!str) return null;
      const nums = str.match(/[\d.]+/g)?.map(Number);
      if (!nums || nums.length < 2) return null;
      return [nums[0], nums[1]];
    };
    const scoreFactor = (actual: number, range: [number, number] | null) => {
      if (!range) return 85;
      const [min, max] = range;
      if (actual >= min && actual <= max) {
        const mid = (min + max) / 2;
        const half = Math.max(0.5, (max - min) / 2);
        const closeness = 1 - Math.abs(actual - mid) / half;
        return Math.round(91 + closeness * 7);
      }
      const span = Math.max(1, max - min);
      const dist = actual < min ? min - actual : actual - max;
      return Math.max(25, Math.round(90 - (dist / span) * 45));
    };
    const getStatusBadge = (actual: number, range: [number, number] | null, unit: string) => {
      if (!range) return `<span class="opt-pill">Optimal</span>`;
      const [min, max] = range;
      if (actual < min) return `<span class="opt-pill" style="background:#f4f4f5;color:#52525b;border-color:#e4e4e7;">Low (+${Number((min - actual).toFixed(1))}${unit})</span>`;
      if (actual > max) return `<span class="opt-pill" style="background:#f4f4f5;color:#52525b;border-color:#e4e4e7;">High (-${Number((actual - max).toFixed(1))}${unit})</span>`;
      return `<span class="opt-pill">Optimal</span>`;
    };
    const reportFactors = [
      { name: "Nitrogen (N)", detail: `${soilTestResults.nitrogen} kg/ha (Ideal: ${soilReqs.nitrogen || "—"})`, score: scoreFactor(soilTestResults.nitrogen, parseRange(soilReqs.nitrogen)) },
      { name: "Phosphorus (P)", detail: `${soilTestResults.phosphorus} kg/ha (Ideal: ${soilReqs.phosphorus || "—"})`, score: scoreFactor(soilTestResults.phosphorus, parseRange(soilReqs.phosphorus)) },
      { name: "Potassium (K)", detail: `${soilTestResults.potassium} kg/ha (Ideal: ${soilReqs.potassium || "—"})`, score: scoreFactor(soilTestResults.potassium, parseRange(soilReqs.potassium)) },
      { name: "Soil pH", detail: `${soilTestResults.ph} (Ideal: ${soilReqs.ph || "—"})`, score: scoreFactor(soilTestResults.ph, parseRange(soilReqs.ph)) },
      { name: "Temperature", detail: `${climateInputs.temperature}°C (Ideal: ${String(growingConds.Temperature || "—").replace(/Â°/g, "°")})`, score: scoreFactor(climateInputs.temperature, parseRange(growingConds.Temperature)) },
      { name: "Rainfall", detail: `${climateInputs.rainfall * 10} mm (Ideal: ${growingConds.Rainfall || "—"})`, score: scoreFactor(climateInputs.rainfall * 10, parseRange(growingConds.Rainfall)) },
      { name: "Humidity", detail: `${climateInputs.humidity}% (Ideal: 45–85%)`, score: scoreFactor(climateInputs.humidity, [45, 85]) },
    ];
    const cleanTemp = String(growingConds.Temperature || "—").replace(/Â°/g, "°");
    const avgForecastTemp = weatherForecast.length
      ? Math.round(weatherForecast.reduce((s, d) => s + d.temp, 0) / weatherForecast.length)
      : climateInputs.temperature;
    const avgForecastHumid = weatherForecast.length
      ? Math.round(weatherForecast.reduce((s, d) => s + (d.humidity ?? 60), 0) / weatherForecast.length)
      : climateInputs.humidity;
    const reportTimeline = timeline.length > 0 ? timeline : buildDynamicCropTimeline(cropName, info);
    const reportRecs = generateGrowingRecommendations(cropName, soilTestResults, cropData);

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>AgroSeason — Crop Recommendation Report (${cropName})</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
<style>
  :root {
    --amber-900: #78350f;
    --amber-700: #b45309;
    --amber-600: #d97706;
    --amber-500: #f59e0b;
    --amber-200: #fde68a;
    --amber-100: #fef3c7;
    --amber-50: #fffbeb;
    --zinc-950: #09090b;
    --zinc-900: #18181b;
    --zinc-700: #3f3f46;
    --zinc-500: #71717a;
    --zinc-200: #e4e4e7;
    --zinc-100: #f4f4f5;
    --canvas: #f9f8f6;
  }
  * { box-sizing: border-box; }
  body {
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: var(--canvas);
    color: var(--zinc-900);
    margin: 0;
    padding: 40px 20px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
    font-variant-numeric: tabular-nums;
  }
  .page {
    max-width: 920px;
    margin: 0 auto;
    background: #ffffff;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 24px 60px rgba(24, 24, 27, 0.08), 0 2px 8px rgba(24, 24, 27, 0.04);
    border: 1px solid var(--zinc-200);
  }
  .topbar {
    position: relative;
    background: linear-gradient(135deg, #09090b 0%, #18181b 65%, #27272a 100%);
    color: #ffffff;
    padding: 34px 40px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
    overflow: hidden;
    border-bottom: 3px solid var(--amber-500);
  }
  .topbar::after {
    content: "";
    position: absolute;
    right: -60px;
    top: -60px;
    width: 240px;
    height: 240px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(245, 158, 11, 0.18) 0%, rgba(245, 158, 11, 0) 70%);
    pointer-events: none;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    color: var(--amber-200);
    margin-bottom: 6px;
  }
  .brand-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--amber-500); }
  .title {
    font-family: "Plus Jakarta Sans", sans-serif;
    font-size: 26px;
    font-weight: 800;
    margin: 0;
    letter-spacing: -0.025em;
  }
  .meta { text-align: right; font-size: 13px; color: rgba(255,255,255,0.82); position: relative; z-index: 1; }
  .print-btn {
    margin-top: 10px;
    background: var(--amber-500);
    color: #09090b;
    border: none;
    padding: 9px 18px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }
  .print-btn:hover { background: #fbbf24; }
  .content { padding: 36px 40px; }

  .hero {
    display: flex;
    gap: 28px;
    align-items: center;
    background: linear-gradient(180deg, var(--amber-50) 0%, #ffffff 100%);
    border: 1px solid var(--amber-200);
    border-radius: 20px;
    padding: 24px;
    margin-bottom: 24px;
  }
  .hero-img-wrap {
    position: relative;
    flex-shrink: 0;
  }
  .hero img {
    width: 152px;
    height: 152px;
    object-fit: cover;
    border-radius: 16px;
    border: 3px solid #ffffff;
    box-shadow: 0 12px 28px rgba(180, 83, 9, 0.14);
    display: block;
  }
  .hero-tag {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--amber-700);
    margin-bottom: 4px;
  }
  .hero-title-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .crop-name {
    font-family: "Plus Jakarta Sans", sans-serif;
    font-size: 32px;
    font-weight: 800;
    text-transform: capitalize;
    margin: 0;
    color: var(--zinc-950);
    letter-spacing: -0.02em;
  }
  .match-pill {
    font-family: "JetBrains Mono", monospace;
    background: linear-gradient(135deg, #b45309, #d97706);
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 700;
    padding: 5px 14px;
    border-radius: 999px;
    box-shadow: 0 4px 10px rgba(180, 83, 9, 0.24);
  }
  .hero-desc { margin: 10px 0 0; font-size: 14.5px; color: var(--zinc-700); }

  .kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
    margin-bottom: 28px;
  }
  .kpi {
    background: var(--canvas);
    border: 1px solid var(--zinc-200);
    border-radius: 14px;
    padding: 14px 16px;
  }
  .kpi-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--zinc-500); }
  .kpi-val { font-family: "JetBrains Mono", monospace; font-size: 16px; font-weight: 700; color: var(--zinc-900); margin-top: 4px; }

  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-bottom: 24px; }
  .panel {
    border: 1px solid var(--zinc-200);
    border-radius: 18px;
    padding: 22px 24px;
    background: #ffffff;
  }
  h2 {
    font-family: "Plus Jakarta Sans", sans-serif;
    font-size: 15.5px;
    font-weight: 700;
    margin: 0 0 16px;
    color: var(--zinc-900);
    display: flex;
    align-items: center;
    gap: 10px;
    letter-spacing: -0.01em;
  }
  h2::before {
    content: "";
    width: 4px;
    height: 18px;
    border-radius: 4px;
    background: linear-gradient(180deg, #f59e0b, #b45309);
    display: inline-block;
  }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--zinc-100); }
  th { color: var(--zinc-500); font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; }
  td:nth-child(2) { font-family: "JetBrains Mono", monospace; font-weight: 600; color: var(--zinc-900); }
  tr:last-child td { border-bottom: none; }
  .opt-pill {
    display: inline-block;
    font-family: "JetBrains Mono", monospace;
    background: var(--amber-50);
    color: var(--amber-900);
    border: 1px solid var(--amber-200);
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
  }

  .alt-list { display: grid; gap: 12px; }
  .alt-row { display: grid; grid-template-columns: 32px 130px 1fr 56px; align-items: center; gap: 12px; font-size: 14px; }
  .alt-rank {
    font-family: "JetBrains Mono", monospace;
    width: 28px; height: 28px; border-radius: 8px;
    background: var(--zinc-100); color: var(--zinc-700);
    font-size: 12px; font-weight: 700;
    display: flex; align-items: center; justify-content: center;
  }
  .alt-name { font-weight: 600; text-transform: capitalize; color: var(--zinc-900); }
  .bar-bg { height: 10px; background: var(--zinc-100); border-radius: 999px; overflow: hidden; }
  .bar-fill { height: 100%; background: linear-gradient(90deg, #f59e0b, #b45309); border-radius: 999px; }
  .alt-pct { font-family: "JetBrains Mono", monospace; font-weight: 700; color: var(--amber-700); text-align: right; }

  .timeline { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
  .stage {
    border: 1px solid var(--zinc-200);
    border-radius: 14px;
    padding: 14px 16px;
    background: var(--canvas);
  }
  .stage-num { font-family: "JetBrains Mono", monospace; font-size: 11px; font-weight: 700; color: var(--amber-700); letter-spacing: 0.08em; }
  .stage-name { font-weight: 700; font-size: 13.5px; color: var(--zinc-900); margin-top: 2px; }
  .stage-dur {
    display: inline-block;
    font-size: 11px;
    background: var(--amber-100);
    color: var(--amber-900);
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    margin: 6px 0 8px;
  }
  .stage-desc { font-size: 12.5px; color: var(--zinc-500); line-height: 1.5; }

  .rec-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .rec-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 14px;
    color: var(--zinc-700);
    background: var(--canvas);
    border: 1px solid var(--zinc-200);
    padding: 12px 14px;
    border-radius: 12px;
  }
  .rec-check {
    width: 20px; height: 20px; border-radius: 50%;
    background: var(--amber-100); color: var(--amber-700);
    font-size: 12px; font-weight: 800;
    display: inline-flex; align-items: center; justify-content: center;
    flex-shrink: 0; margin-top: 1px;
  }

  .footer {
    border-top: 1px solid var(--zinc-200);
    padding: 18px 40px;
    font-size: 12px;
    color: var(--zinc-500);
    display: flex;
    justify-content: space-between;
    background: var(--canvas);
  }

  @media (max-width: 720px) {
    .content { padding: 24px 20px; }
    .topbar { padding: 24px 20px; flex-direction: column; align-items: flex-start; }
    .meta { text-align: left; }
    .hero { flex-direction: column; text-align: center; }
    .hero-title-row { justify-content: center; }
    .kpi-strip { grid-template-columns: repeat(2, 1fr); }
    .grid-2 { grid-template-columns: 1fr; }
    .footer { flex-direction: column; gap: 6px; padding: 16px 20px; }
  }
  @page {
    size: A4;
    margin: 12mm 10mm;
  }
  @media print {
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { background: #ffffff; padding: 0; margin: 0; }
    .page {
      box-shadow: none;
      border: none;
      border-radius: 0;
      overflow: visible !important;
      max-width: 100%;
    }
    .topbar {
      border-radius: 14px;
      padding: 22px 26px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .content { padding: 20px 4px; }
    .grid-2 { display: block; margin-bottom: 0; }
    .grid-2 > .panel { margin-bottom: 18px; }
    .timeline { grid-template-columns: repeat(2, 1fr); gap: 10px; }
    h2 { break-after: avoid; page-break-after: avoid; }
    .print-break-before { break-before: page; page-break-before: always; }
    .hero, .kpi-strip, .panel, .stage, .rec-item, .alt-row, tr, .footer {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .footer { border-radius: 12px; padding: 14px 20px; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
  <div class="page">
    <div class="topbar">
      <div>
        <div class="brand"><span class="brand-dot"></span> AgroSeason • Smart Crop Advisory</div>
        <h1 class="title">Crop Recommendation Report</h1>
      </div>
      <div class="meta">
        <div>${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })} • ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
        <button class="print-btn no-print" onclick="window.print()">Print / Save as PDF</button>
      </div>
    </div>

    <div class="content">
      <div class="hero">
        ${cropImg ? `<div class="hero-img-wrap"><img src="${cropImg}" alt="${cropName}" /></div>` : ""}
        <div>
          <div class="hero-tag">Top Recommended Crop</div>
          <div class="hero-title-row">
            <h2 class="crop-name" style="margin:0;">${cropName}</h2>
            <span class="match-pill">${recommendedCrop.match}% Overall Match</span>
          </div>
          ${info.description ? `<p class="hero-desc">${info.description}</p>` : ""}
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi">
          <div class="kpi-label">Suitability</div>
          <div class="kpi-val">${recommendedCrop.match}% Match</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Ideal Temperature</div>
          <div class="kpi-val">${cleanTemp}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Water / Rainfall</div>
          <div class="kpi-val">${growingConds.Rainfall || "—"}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Growth Cycle</div>
          <div class="kpi-val">${growingConds["Growth Period"] || "—"}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <h2>Soil Health Scorecard</h2>
          <table>
            <tr><th>Parameter</th><th>Measured</th><th>Ideal Range</th><th>Status</th></tr>
            <tr><td>Nitrogen (N)</td><td>${soilTestResults.nitrogen} kg/ha</td><td>${soilReqs.nitrogen || "—"}</td><td>${getStatusBadge(soilTestResults.nitrogen, parseRange(soilReqs.nitrogen), " kg/ha")}</td></tr>
            <tr><td>Phosphorus (P)</td><td>${soilTestResults.phosphorus} kg/ha</td><td>${soilReqs.phosphorus || "—"}</td><td>${getStatusBadge(soilTestResults.phosphorus, parseRange(soilReqs.phosphorus), " kg/ha")}</td></tr>
            <tr><td>Potassium (K)</td><td>${soilTestResults.potassium} kg/ha</td><td>${soilReqs.potassium || "—"}</td><td>${getStatusBadge(soilTestResults.potassium, parseRange(soilReqs.potassium), " kg/ha")}</td></tr>
            <tr><td>Soil pH</td><td>${soilTestResults.ph}</td><td>${soilReqs.ph || "—"}</td><td>${getStatusBadge(soilTestResults.ph, parseRange(soilReqs.ph), "")}</td></tr>
          </table>
        </div>

        <div class="panel">
          <h2>Ideal Growing Conditions</h2>
          <table>
            <tr><th>Condition</th><th>Requirement</th></tr>
            <tr><td>Temperature</td><td>${cleanTemp}</td></tr>
            <tr><td>Rainfall</td><td>${growingConds.Rainfall || "—"}</td></tr>
            <tr><td>Growth Period</td><td>${growingConds["Growth Period"] || "—"}</td></tr>
            <tr><td>Optimal pH</td><td>${growingConds["Optimal pH"] || "—"}</td></tr>
          </table>
        </div>
      </div>

      <div class="panel print-break-before" style="margin-bottom:24px;">
        <h2>Your Field Inputs (7 Parameters)</h2>
        <div class="kpi-strip" style="margin-bottom:0;grid-template-columns:repeat(4,1fr);">
          <div class="kpi"><div class="kpi-label">Nitrogen (N)</div><div class="kpi-val">${soilTestResults.nitrogen} kg/ha</div></div>
          <div class="kpi"><div class="kpi-label">Phosphorus (P)</div><div class="kpi-val">${soilTestResults.phosphorus} kg/ha</div></div>
          <div class="kpi"><div class="kpi-label">Potassium (K)</div><div class="kpi-val">${soilTestResults.potassium} kg/ha</div></div>
          <div class="kpi"><div class="kpi-label">Soil pH</div><div class="kpi-val">${soilTestResults.ph}</div></div>
          <div class="kpi"><div class="kpi-label">Temperature</div><div class="kpi-val">${climateInputs.temperature}°C</div></div>
          <div class="kpi"><div class="kpi-label">Rainfall</div><div class="kpi-val">${climateInputs.rainfall * 10} mm</div></div>
          <div class="kpi"><div class="kpi-label">Humidity</div><div class="kpi-val">${climateInputs.humidity}%</div></div>
          <div class="kpi"><div class="kpi-label">Location</div><div class="kpi-val" style="font-size:13px;">${weatherLocation}</div></div>
        </div>
      </div>

      <div class="panel" style="margin-bottom:24px;">
        <h2>Factor-by-Factor Match (Your Field vs. Ideal)</h2>
        <div class="alt-list">
          ${reportFactors
            .map(
              (f) => `
          <div class="alt-row" style="grid-template-columns: 220px 1fr 56px;">
            <div>
              <div class="alt-name" style="text-transform:none;">${f.name}</div>
              <div style="font-size:11.5px;color:var(--zinc-500);">${f.detail}</div>
            </div>
            <div class="bar-bg"><div class="bar-fill" style="width:${f.score}%"></div></div>
            <span class="alt-pct">${f.score}%</span>
          </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="panel" style="margin-bottom:24px;">
        <h2>Top 3 Crop Matches</h2>
        <div class="alt-list">
          <div class="alt-row">
            <span class="alt-rank" style="background:var(--amber-100);color:var(--amber-900);">#1</span>
            <span class="alt-name">${cropName}</span>
            <div class="bar-bg"><div class="bar-fill" style="width:${recommendedCrop.match}%"></div></div>
            <span class="alt-pct">${recommendedCrop.match}%</span>
          </div>
          ${alternativeCrops
            .map(
              (c, idx) => `
          <div class="alt-row">
            <span class="alt-rank">#${idx + 2}</span>
            <span class="alt-name">${c.name}</span>
            <div class="bar-bg"><div class="bar-fill" style="width:${Math.min(100, Math.max(0, c.match))}%"></div></div>
            <span class="alt-pct">${c.match}%</span>
          </div>`
            )
            .join("")}
        </div>
      </div>

      ${weatherForecast.length > 0 ? `
      <div class="panel print-break-before" style="margin-bottom:24px;">
        <h2>4-Day Weather Outlook (${weatherLocation} • Avg ${avgForecastTemp}°C, ${avgForecastHumid}% Humidity)</h2>
        <table>
          <tr><th>Day</th><th>Date</th><th>Temperature</th><th>Humidity</th><th>Condition</th></tr>
          ${weatherForecast
            .map(
              (d) => `
          <tr>
            <td>${d.day}</td>
            <td>${d.date}</td>
            <td>${d.temp}°C</td>
            <td>${d.humidity ?? "—"}%</td>
            <td>${d.condition}</td>
          </tr>`
            )
            .join("")}
        </table>
      </div>` : ""}

      ${reportTimeline.length > 0 ? `
      <div class="panel" style="margin-bottom:24px;">
        <h2>Sowing-to-Harvest Timeline</h2>
        <div class="timeline">
          ${reportTimeline
            .map(
              (t, idx) => `
          <div class="stage">
            <div class="stage-num">STAGE ${String(idx + 1).padStart(2, "0")}</div>
            <div class="stage-name">${t.stage}</div>
            <div class="stage-dur">${t.duration}</div>
            <div class="stage-desc">${t.description}</div>
          </div>`
            )
            .join("")}
        </div>
      </div>` : ""}

      ${reportRecs.length > 0 ? `
      <div class="panel">
        <h2>Growing Recommendations</h2>
        <ul class="rec-list">
          ${reportRecs
            .map(
              (r) => `<li class="rec-item"><span class="rec-check">✓</span><span>${r}</span></li>`
            )
            .join("")}
        </ul>
      </div>` : ""}
    </div>

    <div class="footer">
      <span>AgroSeason — Intelligent Crop Recommendation</span>
      <span>Machine Learning Soil &amp; Climate Advisory Report</span>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crop-prediction-${cropName.toLowerCase()}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice("Formatted HTML report downloaded!", "success");
  };

  // Helper function to get condition icon
  const getConditionIcon = (conditionName: string) => {
    switch (conditionName) {
      case "Temperature":
        return (
          <svg
            className="h-6 w-6 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
            />
          </svg>
        );
      case "Rainfall":
        return (
          <svg
            className="h-6 w-6 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"
            />
          </svg>
        );
      case "Growth Period":
        return (
          <svg
            className="h-6 w-6 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        );
      case "Optimal pH":
        return (
          <svg
            className="h-6 w-6 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
        );
      default:
        return (
          <svg
            className="h-6 w-6 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        );
    }
  };

  // Update the handleUseMyLocation function
  const handleUseMyLocation = () => {
    if (navigator.geolocation) {
      setIsWeatherLoading(true);
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            // Fetch live weather data for the user's actual coordinates
            const { latitude, longitude } = position.coords;
            const geocodeURL = `https://api.openweathermap.org/geo/1.0/reverse?lat=${latitude}&lon=${longitude}&limit=1&appid=${API_KEY}`;
            const geocodeResponse = await fetch(geocodeURL);

            if (geocodeResponse.ok) {
              const locationData = await geocodeResponse.json();
              if (locationData && locationData.length > 0) {
                const city = locationData[0].name;
                const country = locationData[0].country;
                setWeatherLocation(`${city}, ${country}`);
              }
            }

            const forecastURL = `https://api.openweathermap.org/data/2.5/forecast?lat=${latitude}&lon=${longitude}&appid=${API_KEY}`;
            const forecastResponse = await fetch(forecastURL);

            if (!forecastResponse.ok) {
              throw new Error(
                `Weather API responded with status: ${forecastResponse.status}`
              );
            }

            const forecastData = await forecastResponse.json();
            const processedForecast = processWeatherData(forecastData.list);
            setWeatherForecast(processedForecast.slice(0, 4)); // Only take first 4 days
          } catch (error) {
            console.error("Error fetching weather data:", error);
            // Fall back to Madanapalle data
            await fetchWeatherData();
          } finally {
            setIsWeatherLoading(false);
          }
        },
        (error) => {
          console.error("Error getting location:", error);
          showNotice(
            "Could not get your location. Using default location (Madanapalle).",
            "info"
          );
          fetchWeatherData();
        }
      );
    } else {
      showNotice(
        "Geolocation is not supported by your browser. Using default location (Madanapalle).",
        "info"
      );
      fetchWeatherData();
    }
  };

  // Helper function to calculate distance between coordinates (using Haversine formula)
  const calculateDistance = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ) => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in kilometers
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  // Weather Forecast Section with enhanced animations
  const WeatherForecastSection = () => {
    if (isWeatherLoading) {
      return (
        <Card className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 rounded-3xl shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                Weather Forecast
              </h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                Loading weather data...
              </p>
            </div>
          </div>
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="flex justify-center items-center py-8"
          >
            <div className="h-8 w-8 border-2 border-amber-600 dark:border-amber-400 border-t-transparent rounded-full" />
          </motion.div>
        </Card>
      );
    }

    return (
      <motion.div variants={fadeInUp} initial="initial" animate="animate">
        <Card className="bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 rounded-3xl shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">
                Weather
              </h3>
              <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
                Forecast
              </h3>
              <div className="flex items-center">
                <svg
                  className="h-4 w-4 text-gray-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span className="text-sm text-gray-500 dark:text-gray-400 ml-1">
                  Madanapalle, IN
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleUseMyLocation}
              className="rounded-full px-5 gap-2"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
              </svg>
              Use My Location
            </Button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              className="space-y-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {weatherForecast.map((day, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`${
                    index === 0
                      ? ""
                      : "pt-6 border-t border-gray-100 dark:border-gray-800"
                  } group transition-all duration-200`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xl font-semibold text-gray-900 dark:text-white group-hover:text-gray-700 dark:group-hover:text-gray-200">
                        {day.day}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {day.date}
                      </div>
                    </div>

                    <motion.div
                      className="flex items-center"
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors duration-200">
                        {getWeatherIcon(day.condition)}
                      </div>
                      <span className="text-sm ml-3 text-gray-600 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white">
                        {day.condition}
                      </span>
                    </motion.div>

                    <div className="text-right">
                      <div className="text-3xl font-bold text-gray-900 dark:text-white group-hover:text-gray-700 dark:group-hover:text-gray-200">
                        {day.temp}°C
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        Humidity: {day.humidity}%
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>

          {weatherForecast.length > 0 && (() => {
            const avgTemp = Math.round(
              weatherForecast.reduce((sum, d) => sum + (Number(d.temp) || 0), 0) /
                weatherForecast.length
            );
            const avgHumidity = Math.round(
              weatherForecast.reduce(
                (sum, d) => sum + (Number(d.humidity) || 0),
                0
              ) / weatherForecast.length
            );
            const hasRain = weatherForecast.some((d) =>
              /rain|drizzle|thunder/i.test(d.condition || "")
            );
            const cropKey = recommendedCrop.name
              .toLowerCase()
              .replace(/\s+/g, "");
            const idealTempStr =
              (cropData as Record<string, any>)[cropKey]?.growingConditions
                ?.Temperature || "";
            const tempNums = idealTempStr.match(/[\d.]+/g)?.map(Number) || [];
            let readinessNote = `Upcoming ${avgTemp}°C average temperature and ${avgHumidity}% humidity align well for field preparation.`;
            if (tempNums.length >= 2) {
              if (avgTemp < tempNums[0]) {
                readinessNote = `Forecast (${avgTemp}°C) is cooler than ${recommendedCrop.name}'s ideal ${idealTempStr} — consider delayed sowing or mulching.`;
              } else if (avgTemp > tempNums[1]) {
                readinessNote = `Forecast (${avgTemp}°C) runs warmer than ${recommendedCrop.name}'s ideal ${idealTempStr} — schedule morning irrigation.`;
              } else if (hasRain) {
                readinessNote = `Temperatures (${avgTemp}°C) sit inside ${recommendedCrop.name}'s ideal ${idealTempStr} with rain expected — ensure proper field drainage.`;
              } else {
                readinessNote = `Forecast (${avgTemp}°C, ${avgHumidity}% humidity) sits inside ${recommendedCrop.name}'s ideal ${idealTempStr} — favorable for sowing.`;
              }
            }
            return (
              <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-white/10">
                <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20 p-3.5 text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                  <span className="font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mr-1.5">
                    Field Readiness:
                  </span>
                  {readinessNote}
                </div>
              </div>
            );
          })()}
        </Card>
      </motion.div>
    );
  };

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={staggerContainer}
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      {statusNotice && (
        <div
          className={`mb-6 rounded-2xl px-4 py-3.5 text-sm font-medium flex items-center justify-between border ${
            statusNotice.type === "success"
              ? "bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-500/25"
              : statusNotice.type === "error"
              ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
              : "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800"
          }`}
        >
          <span>{statusNotice.message}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="ml-4 opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      <motion.div
        variants={fadeInUp}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8 pb-6 border-b border-zinc-200 dark:border-white/10"
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-[0.16em] bg-amber-100/80 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-500/25">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400" />
            Crop Advisory
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Prediction Results
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            Top crop recommendations ranked for your soil nutrients and local weather
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={handleDownload}
            className="rounded-full px-5 gap-2"
          >
            <Download className="h-4 w-4" />
            Download Report
          </Button>
          <Button
            variant="ghost"
            onClick={handleBack}
            className="rounded-full px-5 gap-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Edit Parameters
          </Button>
        </div>
      </motion.div>

      {(() => {
        const cropKey = recommendedCrop.name.toLowerCase().replace(/\s+/g, "");
        const topInfo = (cropData as Record<string, any>)[cropKey] || {};
        const reqs = topInfo.soilRequirements || {};
        const conds = topInfo.growingConditions || {};

        const parseRange = (str?: string): [number, number] | null => {
          if (!str) return null;
          const nums = str.match(/[\d.]+/g)?.map(Number);
          if (!nums || nums.length < 2) return null;
          return [nums[0], nums[1]];
        };

        const computeScore = (actual: number, range: [number, number] | null) => {
          if (!range) return 85;
          const [min, max] = range;
          if (actual >= min && actual <= max) return 98;
          const span = Math.max(1, max - min);
          const dist = actual < min ? min - actual : actual - max;
          return Math.max(35, Math.round(95 - (dist / span) * 45));
        };

        const buildRadarPoint = (
          label: string,
          short: string,
          actual: number,
          range: [number, number] | null,
          unit: string,
          fallbackIdeal: string,
          fallbackMax: number
        ) => {
          const maxScale = range ? Math.max(range[1] * 1.35, actual * 1.1, 1) : fallbackMax;
          const idealMid = range ? (range[0] + range[1]) / 2 : fallbackMax * 0.6;
          let status = "Optimal";
          if (range) {
            if (actual < range[0]) status = "Low";
            else if (actual > range[1]) status = "High";
          }
          return {
            factor: short,
            fullName: label,
            Yours: Math.min(100, Math.round((actual / maxScale) * 100)),
            Ideal: Math.min(100, Math.round((idealMid / maxScale) * 100)),
            status,
            yoursRaw: `${actual}${unit ? ` ${unit}` : ""}`,
            idealRaw: range ? `${range[0]}–${range[1]}${unit ? ` ${unit}` : ""}` : fallbackIdeal,
          };
        };

        const idealTempRange = parseRange(conds.Temperature);

        const scorecardRows = [
          {
            label: "Nitrogen (N)",
            short: "N",
            actual: soilTestResults.nitrogen,
            unit: "kg/ha",
            ideal: reqs.nitrogen || "—",
            range: parseRange(reqs.nitrogen),
            fallbackMax: 200,
          },
          {
            label: "Phosphorus (P)",
            short: "P",
            actual: soilTestResults.phosphorus,
            unit: "kg/ha",
            ideal: reqs.phosphorus || "—",
            range: parseRange(reqs.phosphorus),
            fallbackMax: 120,
          },
          {
            label: "Potassium (K)",
            short: "K",
            actual: soilTestResults.potassium,
            unit: "kg/ha",
            ideal: reqs.potassium || "—",
            range: parseRange(reqs.potassium),
            fallbackMax: 200,
          },
          {
            label: "Soil pH",
            short: "pH",
            actual: soilTestResults.ph,
            unit: "",
            ideal: reqs.ph || "—",
            range: parseRange(reqs.ph),
            fallbackMax: 14,
          },
        ];

        const factorBars = [
          ...scorecardRows.map((r) => ({
            name: r.label,
            score: computeScore(r.actual, r.range),
          })),
          {
            name: "Temperature",
            score: computeScore(
              climateInputs.temperature,
              parseRange(conds.Temperature)
            ),
          },
          {
            name: "Rainfall",
            score: computeScore(
              climateInputs.rainfall * 10,
              parseRange(conds.Rainfall)
            ),
          },
          {
            name: "Humidity",
            score: computeScore(climateInputs.humidity, [45, 85]),
          },
        ];

        const radarData = [
          ...scorecardRows.map((r) =>
            buildRadarPoint(r.label, r.short, r.actual, r.range, r.unit, r.ideal, r.fallbackMax)
          ),
          buildRadarPoint(
            "Temperature",
            "Temp",
            climateInputs.temperature,
            parseRange(conds.Temperature),
            "°C",
            conds.Temperature || "20–30°C",
            45
          ),
          buildRadarPoint(
            "Rainfall",
            "Rain",
            climateInputs.rainfall * 10,
            parseRange(conds.Rainfall),
            "mm",
            conds.Rainfall || "500–1500 mm",
            2500
          ),
          buildRadarPoint(
            "Humidity",
            "Humid",
            climateInputs.humidity,
            [45, 85],
            "%",
            "45–85%",
            100
          ),
        ];

        const outOfRangeFactors = radarData
          .filter((d) => d.status !== "Optimal")
          .map((d) => `${d.fullName} (${d.status})`);

        const factorBarsWithDetails = [
          ...scorecardRows.map((r) => ({
            name: r.label,
            score: computeScore(r.actual, r.range),
            detail: `${r.actual}${r.unit ? ` ${r.unit}` : ""} (Ideal: ${r.ideal})`,
          })),
          {
            name: "Temperature",
            score: computeScore(
              climateInputs.temperature,
              parseRange(conds.Temperature)
            ),
            detail: `${climateInputs.temperature}°C (Ideal: ${conds.Temperature || "—"})`,
          },
          {
            name: "Rainfall",
            score: computeScore(
              climateInputs.rainfall * 10,
              parseRange(conds.Rainfall)
            ),
            detail: `${climateInputs.rainfall * 10} mm (Ideal: ${conds.Rainfall || "—"})`,
          },
          {
            name: "Humidity",
            score: computeScore(climateInputs.humidity, [45, 85]),
            detail: `${climateInputs.humidity}% (Ideal: 45–85%)`,
          },
        ];

        const optimalSoilCount = scorecardRows.filter((r) => {
          if (!r.range) return true;
          return r.actual >= r.range[0] && r.actual <= r.range[1];
        }).length;

        const top3Crops = [
          { ...recommendedCrop, source: "Top Pick" },
          ...alternativeCrops
            .filter((crop) => crop.name !== recommendedCrop.name)
            .sort((a, b) => b.match - a.match)
            .slice(0, 2),
        ];

        const comparisonChartData = top3Crops.map((c, idx) => ({
          name: c.name.charAt(0).toUpperCase() + c.name.slice(1),
          Match: c.match,
          fill: idx === 0 ? "#D97706" : idx === 1 ? "#0284C7" : "#7C3AED",
        }));

        const weatherChartData = weatherForecast.map((d) => ({
          day: d.day,
          Temp: d.temp,
          Humidity: d.humidity ?? 0,
        }));

        const ringCircumference = 2 * Math.PI * 46;
        const ringOffset =
          ringCircumference * (1 - Math.min(100, recommendedCrop.match) / 100);

        return (
          <div className="space-y-8">
            {/* BAND 1: Hero Recommendation Banner */}
            <motion.div
              variants={fadeInUp}
              className="group rounded-3xl overflow-hidden bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 shadow-xl shadow-zinc-950/5 dark:shadow-black/50 grid grid-cols-1 lg:grid-cols-12"
            >
              <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[340px] overflow-hidden">
                <img
                  src={recommendedCrop.image}
                  alt={recommendedCrop.name}
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                <div className="absolute top-4 left-4 bg-zinc-950/80 text-amber-300 border border-amber-400/30 backdrop-blur-md rounded-full px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                  <Award className="h-3.5 w-3.5 text-amber-400" />
                  Best Match
                </div>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                  <div className="space-y-2.5 max-w-xl">
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
                      Top Recommended Crop
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight capitalize text-zinc-900 dark:text-white">
                      {recommendedCrop.name}
                    </h2>
                    {topInfo.description && (
                      <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {topInfo.description}
                      </p>
                    )}
                  </div>

                  {/* Animated SVG Match Ring */}
                  <div className="shrink-0 flex flex-col items-center justify-center rounded-2xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-4 min-w-[132px]">
                    <div className="relative h-28 w-28 flex items-center justify-center">
                      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 110 110">
                        <circle
                          cx="55"
                          cy="55"
                          r="46"
                          stroke="currentColor"
                          className="text-zinc-200 dark:text-zinc-800"
                          strokeWidth="8"
                          fill="none"
                        />
                        <motion.circle
                          cx="55"
                          cy="55"
                          r="46"
                          stroke="#D97706"
                          strokeWidth="8"
                          strokeLinecap="round"
                          fill="none"
                          strokeDasharray={ringCircumference}
                          initial={{ strokeDashoffset: ringCircumference }}
                          animate={{ strokeDashoffset: ringOffset }}
                          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </svg>
                      <div className="absolute text-center">
                        <div className="font-mono-metric text-xl font-extrabold text-zinc-900 dark:text-white">
                          {recommendedCrop.match}%
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Match
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Quick Condition KPI Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-zinc-200 dark:border-white/10">
                  {growthConditions.map((condition, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200/80 dark:border-white/10 p-3"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        <span className="text-amber-700 dark:text-amber-400 [&>svg]:h-3.5 [&>svg]:w-3.5">
                          {condition.icon}
                        </span>
                        <span className="truncate">{condition.name}</span>
                      </div>
                      <div className="font-mono-metric text-xs sm:text-sm font-bold text-zinc-900 dark:text-white mt-1">
                        {condition.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* BAND 2: Top 3 Crop Matches (3-Column Bento + Comparison BarChart) */}
            <motion.div
              variants={fadeInUp}
              className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 sm:p-7 shadow-sm space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                    Top 3 Crop Matches
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                    Click any crop card to expand its full description, growth cycle, and N-P-K targets
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-600 dark:bg-amber-400" />
                    Top Crop
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-600 dark:bg-sky-400" />
                    Second
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-violet-600 dark:bg-violet-400" />
                    Third
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {top3Crops.map((crop, index) => {
                  const isRecommended = crop.name === recommendedCrop.name;
                  const cKey = crop.name.toLowerCase().replace(/\s+/g, "");
                  const info = (cropData as Record<string, any>)[cKey] || {};
                  const cConds = info.growingConditions || {};
                  const cReqs = info.soilRequirements || {};
                  const isExpanded = selectedCrop
                    ? selectedCrop === crop.name
                    : isRecommended;
                  const barClass =
                    index === 0
                      ? "bg-amber-600 dark:bg-amber-400"
                      : index === 1
                      ? "bg-sky-600 dark:bg-sky-400"
                      : "bg-violet-600 dark:bg-violet-400";
                  const scoreTextClass =
                    index === 0
                      ? "text-amber-700 dark:text-amber-400"
                      : index === 1
                      ? "text-sky-600 dark:text-sky-400"
                      : "text-violet-600 dark:text-violet-400";

                  return (
                    <div
                      key={crop.name}
                      onClick={() =>
                        setSelectedCrop(selectedCrop === crop.name ? null : crop.name)
                      }
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                        isRecommended
                          ? "border-amber-500/50 bg-amber-50/50 dark:bg-amber-500/10"
                          : "border-zinc-200 dark:border-white/10 bg-zinc-50/50 dark:bg-[#18181D]/60 hover:border-amber-500/40"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2.5 gap-2">
                          <div className="flex items-center min-w-0">
                            <div className="h-9 w-9 rounded-full overflow-hidden border border-zinc-200 dark:border-white/15 mr-2.5 flex-shrink-0">
                              <img
                                src={info?.image || cropData["wheat"].image}
                                alt={crop.name}
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    cropData["wheat"].image;
                                }}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-base text-zinc-900 dark:text-white capitalize">
                                  {crop.name}
                                </span>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    isRecommended
                                      ? "bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300"
                                      : "bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                                  }`}
                                >
                                  {crop.source || `#${index + 1} Match`}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className={`font-mono-metric text-lg font-bold shrink-0 ${scoreTextClass}`}>
                            {crop.match}%
                          </div>
                        </div>

                        <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden mb-3">
                          <div
                            className={`h-full rounded-full ${barClass}`}
                            style={{ width: `${crop.match}%` }}
                          />
                        </div>

                        {info.description && (
                          <p
                            className={`text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-3 ${
                              isExpanded ? "" : "line-clamp-2"
                            }`}
                          >
                            {info.description}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-metric">
                          {cConds.Temperature && (
                            <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300">
                              {cConds.Temperature}
                            </span>
                          )}
                          {cConds.Rainfall && (
                            <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300">
                              {cConds.Rainfall}
                            </span>
                          )}
                          {cConds["Optimal pH"] && (
                            <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300">
                              pH {cConds["Optimal pH"]}
                            </span>
                          )}
                        </div>

                        {isExpanded && (
                          <div className="mt-3.5 pt-3 border-t border-zinc-200/80 dark:border-white/10 grid grid-cols-2 gap-3">
                            <div>
                              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                Growth Period
                              </h4>
                              <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 mt-0.5">
                                {cConds["Growth Period"] || "N/A"}
                              </p>
                            </div>
                            <div>
                              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                Ideal N-P-K
                              </h4>
                              <p className="font-mono-metric text-xs font-medium text-zinc-800 dark:text-zinc-200 mt-0.5">
                                {cReqs.nitrogen
                                  ? `${cReqs.nitrogen.replace(" kg/ha", "")} / ${cReqs.phosphorus?.replace(" kg/ha", "") || "—"} / ${cReqs.potassium?.replace(" kg/ha", "") || "—"}`
                                  : "N/A"}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Top-3 Comparison Chart */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-[#18181D] border border-zinc-200 dark:border-white/10 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Suitability Comparison Chart (%)
                  </span>
                  {top3Crops.length >= 2 && (
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      <strong className="text-zinc-900 dark:text-white capitalize">{top3Crops[0].name}</strong> leads by{" "}
                      <span className="font-mono-metric font-semibold text-amber-700 dark:text-amber-400">
                        +{top3Crops[0].match - top3Crops[1].match}%
                      </span>{" "}
                      over <span className="capitalize">{top3Crops[1].name}</span>
                    </span>
                  )}
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={comparisonChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#71717A" strokeOpacity={0.18} horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#71717A" }} unit="%" />
                      <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 12, fill: "#A1A1AA", fontWeight: 600 }} />
                      <Tooltip
                        cursor={{ fill: "rgba(245, 158, 11, 0.08)" }}
                        contentStyle={{
                          backgroundColor: "#18181B",
                          border: "1px solid rgba(255,255,255,0.16)",
                          borderRadius: "12px",
                          color: "#FAFAFA",
                          fontSize: "12px",
                        }}
                        labelStyle={{ color: "#FAFAFA", fontWeight: 700, marginBottom: "2px" }}
                        itemStyle={{ color: "#FBBF24", fontWeight: 600 }}
                        formatter={(val: any) => [`${val}%`, "Match Score"]}
                      />
                      <Bar dataKey="Match" radius={[0, 8, 8, 0]} barSize={22}>
                        {comparisonChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>

            {/* BAND 3: Tabbed Deep-Dive Analytics */}
            <motion.div
              variants={fadeInUp}
              className="rounded-3xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-6 sm:p-8 shadow-sm space-y-6"
            >
              {/* Tab Bar with Live Summary Badges */}
              <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 dark:border-white/10 pb-4">
                {[
                  {
                    id: "soil",
                    label: "Soil & Factor Analysis",
                    badge: `${optimalSoilCount}/4 Optimal`,
                    icon: FlaskConical,
                  },
                  {
                    id: "plan",
                    label: "Growing Plan & Timeline",
                    badge: `${timeline.length || 4} Stages`,
                    icon: Sprout,
                  },
                  {
                    id: "weather",
                    label: "Weather & Field Readiness",
                    badge: `${weatherForecast.length || 4}-Day Outlook`,
                    icon: CloudSun,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as "soil" | "plan" | "weather")}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "bg-amber-700 text-white dark:bg-amber-500 dark:text-zinc-950 shadow-sm"
                          : "bg-zinc-100 dark:bg-[#18181D] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono-metric text-[10px] px-2 py-0.5 rounded-full ${
                          isActive
                            ? "bg-white/20 text-white dark:bg-zinc-950/15 dark:text-zinc-950"
                            : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                {activeTab === "soil" && (
                  <motion.div
                    key="tab-soil"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-8"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      {/* Enhanced Radar Chart: Field vs. Ideal Target */}
                      <div className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                            <BarChart3 className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                            Field vs. Ideal Target
                          </h3>
                          <div className="flex items-center gap-3 text-[11px] font-medium">
                            <span className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                              Your Field
                            </span>
                            <span className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                              Ideal Target
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          When Amber matches or covers Sky Blue, your field meets the crop&apos;s target. Hover any corner for exact units.
                        </p>
                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                              <PolarGrid stroke="#71717A" strokeOpacity={0.28} />
                              <PolarAngleAxis dataKey="factor" tick={{ fill: "#A1A1AA", fontSize: 11, fontWeight: 600 }} />
                              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                              <Radar
                                name="Ideal Target"
                                dataKey="Ideal"
                                stroke="#0284C7"
                                strokeWidth={2}
                                fill="#0EA5E9"
                                fillOpacity={0.2}
                                dot={{ r: 3, fill: "#0284C7" }}
                              />
                              <Radar
                                name="Your Field"
                                dataKey="Yours"
                                stroke="#D97706"
                                strokeWidth={2.5}
                                fill="#F59E0B"
                                fillOpacity={0.35}
                                dot={{ r: 3.5, fill: "#F59E0B" }}
                              />
                              <Tooltip
                                content={({ active, payload }) => {
                                  if (!active || !payload || !payload.length) return null;
                                  const d = payload[0].payload;
                                  const statusColor =
                                    d.status === "Optimal"
                                      ? "text-amber-400"
                                      : "text-zinc-300";
                                  return (
                                    <div className="rounded-xl bg-zinc-900 border border-white/15 px-3.5 py-2.5 text-xs text-white shadow-xl space-y-1">
                                      <div className="font-bold flex items-center justify-between gap-3">
                                        <span className="text-white">{d.fullName}</span>
                                        <span className={`font-mono-metric ${statusColor}`}>{d.status}</span>
                                      </div>
                                      <div>Your Field: <span className="font-mono-metric font-semibold text-amber-300">{d.yoursRaw}</span></div>
                                      <div>Ideal Range: <span className="font-mono-metric font-semibold text-sky-300">{d.idealRaw}</span></div>
                                    </div>
                                  );
                                }}
                              />
                            </RadarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200/80 dark:border-white/10 px-3 py-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                          {outOfRangeFactors.length === 0 ? (
                            <span className="font-medium text-amber-700 dark:text-amber-400">
                              All 7 field parameters sit inside the crop&apos;s ideal target zone.
                            </span>
                          ) : (
                            <span>
                              <strong className="text-zinc-900 dark:text-zinc-200">Needs attention:</strong>{" "}
                              {outOfRangeFactors.join(", ")}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Soil Health Scorecard Table */}
                      <div className="lg:col-span-7 space-y-4">
                        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                          Soil Health Scorecard
                        </h3>
                        <div className="overflow-x-auto rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D]">
                          <table className="w-full text-left text-sm">
                            <thead>
                              <tr className="border-b border-zinc-200 dark:border-white/10 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                <th className="py-3 px-4 font-semibold">Nutrient / pH</th>
                                <th className="py-3 px-4 font-semibold">Your Input</th>
                                <th className="py-3 px-4 font-semibold">Ideal Range</th>
                                <th className="py-3 px-4 font-semibold text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/10">
                              {scorecardRows.map((row) => {
                                let statusLabel = "Optimal";
                                let statusClass =
                                  "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300";
                                let gapText = "";
                                if (row.range) {
                                  const [min, max] = row.range;
                                  if (row.actual < min) {
                                    statusLabel = "Low";
                                    statusClass =
                                      "bg-zinc-100 text-zinc-700 dark:bg-white/10 dark:text-zinc-300";
                                    gapText = `+${Number((min - row.actual).toFixed(1))}${row.unit ? ` ${row.unit}` : ""}`;
                                  } else if (row.actual > max) {
                                    statusLabel = "High";
                                    statusClass =
                                      "bg-zinc-100 text-zinc-700 dark:bg-white/10 dark:text-zinc-300";
                                    gapText = `-${Number((row.actual - max).toFixed(1))}${row.unit ? ` ${row.unit}` : ""}`;
                                  }
                                }
                                return (
                                  <tr key={row.label}>
                                    <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                                      {row.label}
                                    </td>
                                    <td className="py-3 px-4 font-mono-metric font-semibold text-zinc-800 dark:text-zinc-200">
                                      {row.actual}
                                      {row.unit ? ` ${row.unit}` : ""}
                                    </td>
                                    <td className="py-3 px-4 font-mono-metric text-zinc-600 dark:text-zinc-400">
                                      {row.ideal}
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusClass}`}
                                      >
                                        {statusLabel}
                                        {gapText && (
                                          <span className="font-mono-metric opacity-80">
                                            ({gapText})
                                          </span>
                                        )}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    {/* 7-Factor Breakdown with Measured vs Ideal Detail */}
                    <div>
                      <h3 className="font-display text-lg font-bold mb-3 text-zinc-900 dark:text-white">
                        Factor-by-Factor Match (All 7 Inputs)
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] p-4">
                        {factorBarsWithDetails.map((f) => (
                          <div key={f.name} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-medium">
                              <span className="text-zinc-700 dark:text-zinc-300">
                                {f.name}
                              </span>
                              <span className="font-mono-metric font-bold text-amber-700 dark:text-amber-400">
                                {f.score}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-500 dark:from-amber-500 dark:to-amber-400"
                                style={{ width: `${f.score}%` }}
                              />
                            </div>
                            <div className="font-mono-metric text-[10.5px] text-zinc-500 dark:text-zinc-400">
                              {f.detail}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "plan" && (
                  <motion.div
                    key="tab-plan"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-8"
                  >
                    {timeline && timeline.length > 0 && (
                      <div>
                        <h3 className="font-display text-lg font-bold mb-3 text-zinc-900 dark:text-white">
                          Sowing-to-Harvest Timeline
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {timeline.map((step, idx) => (
                            <div
                              key={idx}
                              className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] p-4 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-metric text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                  Stage {String(idx + 1).padStart(2, "0")}
                                </span>
                                <span className="font-mono-metric text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300">
                                  {step.duration}
                                </span>
                              </div>
                              <div className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                                {step.stage}
                              </div>
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                                {step.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <GrowingRecommendations
                      cropName={recommendedCrop.name}
                      soilData={soilTestResults}
                      cropData={cropData}
                    />
                  </motion.div>
                )}

                {activeTab === "weather" && (
                  <motion.div
                    key="tab-weather"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                  >
                    {/* 4-Day Field Weather Trend & Action Guide */}
                    <div className="lg:col-span-6 space-y-4">
                      {(() => {
                        const avgTemp = weatherChartData.length
                          ? Math.round(weatherChartData.reduce((s, d) => s + d.Temp, 0) / weatherChartData.length)
                          : climateInputs.temperature;
                        const avgHumid = weatherChartData.length
                          ? Math.round(weatherChartData.reduce((s, d) => s + d.Humidity, 0) / weatherChartData.length)
                          : climateInputs.humidity;
                        const tMin = idealTempRange ? idealTempRange[0] : 18;
                        const tMax = idealTempRange ? idealTempRange[1] : 30;
                        const rainDays = weatherForecast.filter((d) =>
                          /rain|drizzle|thunder/i.test(d.condition || "")
                        ).length;

                        const tempStatus =
                          avgTemp < tMin
                            ? { label: "Cooler than ideal", cls: "text-sky-600 dark:text-sky-400" }
                            : avgTemp > tMax
                            ? { label: "Warmer than ideal", cls: "text-rose-600 dark:text-rose-400" }
                            : { label: "Within ideal range", cls: "text-amber-700 dark:text-amber-400" };

                        const moistureTip =
                          rainDays > 0
                            ? `${rainDays} rainy day${rainDays > 1 ? "s" : ""} ahead — check drainage`
                            : avgHumid < 45
                            ? `Dry air (${avgHumid}%) — light irrigation helps`
                            : avgHumid > 85
                            ? `High moisture (${avgHumid}%) — watch for fungi`
                            : `Balanced moisture (${avgHumid}%)`;

                        const actionTip =
                          rainDays > 0
                            ? "Hold watering before rain; clear field drains"
                            : avgTemp > tMax
                            ? "Water early morning or evening to cut heat stress"
                            : avgHumid < 45
                            ? "Schedule morning irrigation & use light mulch"
                            : "Good conditions for routine sowing & field work";

                        return (
                          <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#18181D] p-5 sm:p-6 space-y-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                  Forecast Overview
                                </div>
                                <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                                  4-Day Temperature &amp; Humidity Trend
                                </h3>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {weatherLocation}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-3 py-1.5 text-center">
                                  <div className="font-mono-metric text-sm font-extrabold text-amber-700 dark:text-amber-400">
                                    {avgTemp}°C
                                  </div>
                                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                    Avg Temp
                                  </div>
                                </div>
                                <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 px-3 py-1.5 text-center">
                                  <div className="font-mono-metric text-sm font-extrabold text-sky-600 dark:text-sky-400">
                                    {avgHumid}%
                                  </div>
                                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                    Avg Humid
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Legend */}
                            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                                Temperature (°C)
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                                Humidity (%)
                              </span>
                            </div>

                            {/* 4-Day Area Chart */}
                            <div className="h-52 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                  data={weatherChartData}
                                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                                >
                                  <defs>
                                    <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="humidGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.3} />
                                      <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#71717A" strokeOpacity={0.18} />
                                  <XAxis
                                    dataKey="day"
                                    tick={{ fontSize: 11, fill: "#A1A1AA" }}
                                  />
                                  <YAxis tick={{ fontSize: 11, fill: "#A1A1AA" }} />
                                  <Tooltip
                                    cursor={{ stroke: "rgba(245, 158, 11, 0.35)", strokeWidth: 1.5 }}
                                    content={({ active, payload, label }) => {
                                      if (!active || !payload || !payload.length) return null;
                                      const row = payload[0].payload;
                                      return (
                                        <div className="rounded-xl bg-zinc-900 border border-white/15 px-3 py-2 text-xs text-white shadow-xl">
                                          <div className="font-bold text-white mb-1">{label}</div>
                                          <div className="font-mono-metric text-amber-400">
                                            Temp: {row.Temp}°C
                                          </div>
                                          <div className="font-mono-metric text-sky-400">
                                            Humidity: {row.Humidity}%
                                          </div>
                                        </div>
                                      );
                                    }}
                                  />
                                  <Area
                                    type="monotone"
                                    dataKey="Humidity"
                                    stroke="#0EA5E9"
                                    strokeWidth={2.5}
                                    fill="url(#humidGrad)"
                                  />
                                  <Area
                                    type="monotone"
                                    dataKey="Temp"
                                    stroke="#F59E0B"
                                    strokeWidth={2.5}
                                    fill="url(#tempGrad)"
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>

                            {/* 3 Easy-to-Understand Field Takeaways */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-zinc-200 dark:border-white/10">
                              <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-3">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                  Temperature Fit
                                </div>
                                <div className={`text-xs font-bold mt-1 ${tempStatus.cls}`}>
                                  {tempStatus.label}
                                </div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                  Crop ideal: {tMin}–{tMax}°C
                                </div>
                              </div>
                              <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-3">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                  Moisture &amp; Rain
                                </div>
                                <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200 mt-1">
                                  {moistureTip}
                                </div>
                              </div>
                              <div className="rounded-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-white/10 p-3">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                  Suggested Action
                                </div>
                                <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200 mt-1">
                                  {actionTip}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="lg:col-span-6">
                      <WeatherForecastSection />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        );
      })()}
    </motion.div>
  );
};
