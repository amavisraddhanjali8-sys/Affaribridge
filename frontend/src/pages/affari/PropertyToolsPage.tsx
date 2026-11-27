import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiArrowRight, FiCheckCircle, FiInfo } from "react-icons/fi";
import PageMetadata from "../../components/PageMetadata";
import {
  calculateAffordability,
  calculateMortgage,
  calculateRenovationEstimate,
  calculateRentalYield,
  calculateRentVsBuy,
  formatLkr,
} from "../../../../shared/affariDomain";

type ToolKey =
  | "mortgage"
  | "affordability"
  | "yield"
  | "rent_vs_buy"
  | "renovation"
  | "readiness"
  | "challenge";

const DOCUMENT_CHECKLIST = [
  { id: "deed", label: "Original Title Deed & 30-Year Pedigree Extracts", weight: 25 },
  { id: "survey", label: "Licensed Surveyor Plan (Approved within last 10 years)", weight: 20 },
  { id: "street", label: "Municipal Street Line & Non-Vesting Certificate", weight: 15 },
  { id: "coc", label: "Certificate of Conformity (COC) & Approved Building Plan", weight: 20 },
  { id: "rates", label: "Up-to-Date Assessment Tax Receipts & Utility Clearances", weight: 10 },
  { id: "encumbrance", label: "Recent Land Registry Encumbrance Folio Check", weight: 10 },
];

const QUIZ_QUESTIONS = [
  {
    q: "How many years of title pedigree do Sri Lankan banks and Attorneys-at-Law typically examine before approving a residential property transfer?",
    options: ["5 years", "10 years", "30 years", "2 years"],
    correctIndex: 2,
    explanation:
      "A 30-year title pedigree investigation at the relevant Land Registry is the standard benchmark in Sri Lanka to verify uninterrupted ownership and clear encumbrances.",
  },
  {
    q: "Can a platform's Digital Property Passport replace an official Land Registry extract or Attorney-at-Law title report?",
    options: [
      "Yes, digital copies are legally identical",
      "No, it is an organisational record and never replaces independent legal title verification",
      "Only for apartments",
      "Only for properties under LKR 20M",
    ],
    correctIndex: 1,
    explanation:
      "Digital Property Passports organise inspection logs, warranties, and copies of plans, but formal title verification must always be conducted by an independent Attorney-at-Law.",
  },
  {
    q: "Which document confirms that a newly constructed or extended residence complies with local municipal building approvals?",
    options: [
      "Electricity bill",
      "Certificate of Conformity (COC)",
      "Valuation invoice",
      "Estate agent brochure",
    ],
    correctIndex: 1,
    explanation:
      "A Certificate of Conformity (COC) issued by the local authority confirms building completion in accordance with approved architectural plans.",
  },
];

export default function PropertyToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTool = (searchParams.get("tool") as ToolKey | null) || "mortgage";
  const [activeTool, setActiveTool] = useState<ToolKey>(
    ["mortgage", "affordability", "yield", "rent_vs_buy", "renovation", "readiness", "challenge"].includes(
      initialTool
    )
      ? initialTool
      : "mortgage"
  );

  // Mortgage inputs
  const [propPrice, setPropPrice] = useState(45_000_000);
  const [downPayment, setDownPayment] = useState(9_000_000);
  const [interestRate, setInterestRate] = useState(11.5);
  const [tenureYears, setTenureYears] = useState(20);

  // Affordability inputs
  const [monthlyIncome, setMonthlyIncome] = useState(750_000);
  const [existingDebts, setExistingDebts] = useState(60_000);
  const [availableDeposit, setAvailableDeposit] = useState(8_000_000);

  // Rental Yield inputs
  const [yieldPrice, setYieldPrice] = useState(38_000_000);
  const [monthlyRent, setMonthlyRent] = useState(230_000);
  const [annualMaint, setAnnualMaint] = useState(180_000);
  const [vacancyPct, setVacancyPct] = useState(5);

  // Rent vs Buy inputs
  const [rvbRent, setRvbRent] = useState(195_000);
  const [rvbAppreciation, setRvbAppreciation] = useState(6.5);

  // Renovation inputs
  const [renoSqFt, setRenoSqFt] = useState(1800);
  const [renoTier, setRenoTier] = useState<"essential" | "architectural" | "luxury">("architectural");
  const [includeAlu, setIncludeAlu] = useState(true);
  const [includeMep, setIncludeMep] = useState(true);

  // Document Readiness inputs
  const [checkedDocs, setCheckedDocs] = useState<string[]>(["deed", "survey"]);

  // Educational Challenge state
  const [guessPriceMillions, setGuessPriceMillions] = useState(85);
  const [guessRevealed, setGuessRevealed] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const mortgage = useMemo(
    () =>
      calculateMortgage({
        propertyPriceLkr: propPrice,
        downPaymentLkr: downPayment,
        annualInterestRatePct: interestRate,
        tenureYears,
      }),
    [propPrice, downPayment, interestRate, tenureYears]
  );

  const affordability = useMemo(
    () =>
      calculateAffordability({
        monthlyNetIncomeLkr: monthlyIncome,
        existingMonthlyDebtsLkr: existingDebts,
        availableDepositLkr: availableDeposit,
        annualInterestRatePct: interestRate,
        tenureYears,
      }),
    [monthlyIncome, existingDebts, availableDeposit, interestRate, tenureYears]
  );

  const rentalYield = useMemo(
    () =>
      calculateRentalYield({
        propertyPriceLkr: yieldPrice,
        monthlyRentLkr: monthlyRent,
        annualMaintenanceLkr: annualMaint,
        annualRatesAndInsuranceLkr: 65_000,
        vacancyRatePct: vacancyPct,
      }),
    [yieldPrice, monthlyRent, annualMaint, vacancyPct]
  );

  const rentVsBuy = useMemo(
    () =>
      calculateRentVsBuy({
        propertyPriceLkr: propPrice,
        downPaymentLkr: downPayment,
        monthlyRentLkr: rvbRent,
        annualRentEscalationPct: 5,
        annualInterestRatePct: interestRate,
        annualAppreciationPct: rvbAppreciation,
      }),
    [propPrice, downPayment, rvbRent, interestRate, rvbAppreciation]
  );

  const renovation = useMemo(
    () =>
      calculateRenovationEstimate({
        areaSqFt: renoSqFt,
        finishTier: renoTier,
        includeAluminiumGlazing: includeAlu,
        includeMepUpgrade: includeMep,
      }),
    [renoSqFt, renoTier, includeAlu, includeMep]
  );

  const readinessScore = DOCUMENT_CHECKLIST.reduce(
    (sum, item) => sum + (checkedDocs.includes(item.id) ? item.weight : 0),
    0
  );

  const selectTab = (key: ToolKey) => {
    setActiveTool(key);
    setSearchParams({ tool: key });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PageMetadata
        title="Property Calculators & Interactive Tools | Affari Bridge Realtors"
        description="Free Sri Lankan mortgage repayment, affordability, rental yield, rent-vs-buy, renovation cost estimators, document readiness checker, and property literacy challenges."
        canonicalPath="/tools"
      />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="pb-5 border-b border-slate-200">
          <p className="text-xs font-semibold text-[#0D9488] m-0">
            Free Decision-Support &amp; Property Literacy Studio · No Sign-Up Required
          </p>
          <h1
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F1E3D] mt-1 mb-0 text-balance"
          >
            Real Estate Calculators, Readiness Checks &amp; Challenges
          </h1>
          <p className="text-sm text-slate-600 mt-2 mb-0 max-w-3xl">
            Get transparent, immediate calculations before speaking to anyone. Every estimate displays its assumptions clearly and is never presented as a certified valuation or financial advice.
          </p>
        </div>

        {/* Interactive Segmented Tool Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-xl">
          {(
            [
              { key: "mortgage", label: "Mortgage Repayment" },
              { key: "affordability", label: "Affordability" },
              { key: "yield", label: "Rental Yield" },
              { key: "rent_vs_buy", label: "Rent vs Buy" },
              { key: "renovation", label: "Renovation & Glazing" },
              { key: "readiness", label: "Document Readiness" },
              { key: "challenge", label: "Price & Quiz Challenges" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              data-testid={`tool-tab-${tab.key}`}
              onClick={() => selectTab(tab.key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 transition-colors whitespace-nowrap ${
                activeTool === tab.key
                  ? "bg-white text-[#0F1E3D] shadow-xs"
                  : "bg-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Tool Panel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          {activeTool === "mortgage" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                  Sri Lanka Home Loan &amp; Mortgage Repayment Calculator
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="m-price" className="block text-xs font-semibold text-slate-700 mb-1">
                      Property Price (LKR)
                    </label>
                    <input
                      id="m-price"
                      type="number"
                      value={propPrice}
                      onChange={(e) => setPropPrice(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-down" className="block text-xs font-semibold text-slate-700 mb-1">
                      Down Payment (LKR)
                    </label>
                    <input
                      id="m-down"
                      type="number"
                      value={downPayment}
                      onChange={(e) => setDownPayment(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-rate" className="block text-xs font-semibold text-slate-700 mb-1">
                      Annual Interest Rate (%)
                    </label>
                    <input
                      id="m-rate"
                      type="number"
                      step="0.25"
                      value={interestRate}
                      onChange={(e) => setInterestRate(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-years" className="block text-xs font-semibold text-slate-700 mb-1">
                      Tenure (Years)
                    </label>
                    <input
                      id="m-years"
                      type="number"
                      min="1"
                      max="30"
                      value={tenureYears}
                      onChange={(e) => setTenureYears(Number(e.target.value) || 1)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div
                data-testid="mortgage-result-panel"
                className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="text-xs font-semibold text-slate-500">Estimated Monthly Instalment</div>
                <div className="font-mono text-3xl sm:text-4xl font-extrabold text-[#1D4ED8] tabular-nums">
                  {formatLkr(mortgage.monthlyPaymentLkr)}
                  <span className="text-sm font-sans font-medium text-slate-500"> / month</span>
                </div>
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Loan Principal</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(mortgage.loanAmountLkr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Loan-to-Value</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {mortgage.ltvPercent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Total Interest</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(mortgage.totalInterestLkr)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTool === "affordability" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                  Property Affordability Estimator (40% DSR Benchmark)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="a-inc" className="block text-xs font-semibold text-slate-700 mb-1">
                      Net Monthly Household Income (LKR)
                    </label>
                    <input
                      id="a-inc"
                      type="number"
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="a-debt" className="block text-xs font-semibold text-slate-700 mb-1">
                      Existing Monthly Loan Obligations (LKR)
                    </label>
                    <input
                      id="a-debt"
                      type="number"
                      value={existingDebts}
                      onChange={(e) => setExistingDebts(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="a-dep" className="block text-xs font-semibold text-slate-700 mb-1">
                      Available Deposit (LKR)
                    </label>
                    <input
                      id="a-dep"
                      type="number"
                      value={availableDeposit}
                      onChange={(e) => setAvailableDeposit(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="text-xs font-semibold text-slate-500">
                  Indicative Maximum Property Budget
                </div>
                <div className="font-mono text-3xl sm:text-4xl font-extrabold text-[#0D9488] tabular-nums">
                  {formatLkr(affordability.recommendedMaxPropertyPriceLkr)}
                </div>
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Max Monthly Instalment</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(affordability.maxMonthlyInstalmentLkr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Estimated Loan Capacity</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(affordability.estimatedMaxLoanLkr)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTool === "yield" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                  Rental Yield &amp; Net Cash-Flow Simulator
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="y-price" className="block text-xs font-semibold text-slate-700 mb-1">
                      Acquisition Cost (LKR)
                    </label>
                    <input
                      id="y-price"
                      type="number"
                      value={yieldPrice}
                      onChange={(e) => setYieldPrice(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="y-rent" className="block text-xs font-semibold text-slate-700 mb-1">
                      Expected Monthly Rent (LKR)
                    </label>
                    <input
                      id="y-rent"
                      type="number"
                      value={monthlyRent}
                      onChange={(e) => setMonthlyRent(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="y-maint" className="block text-xs font-semibold text-slate-700 mb-1">
                      Annual Maintenance &amp; Mgmt (LKR)
                    </label>
                    <input
                      id="y-maint"
                      type="number"
                      value={annualMaint}
                      onChange={(e) => setAnnualMaint(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="y-vac" className="block text-xs font-semibold text-slate-700 mb-1">
                      Vacancy Allowance (%)
                    </label>
                    <input
                      id="y-vac"
                      type="number"
                      value={vacancyPct}
                      onChange={(e) => setVacancyPct(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">Net Rental Yield</div>
                    <div className="font-mono text-4xl font-extrabold text-[#16A34A] tabular-nums">
                      {rentalYield.netYieldPct}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-500">Gross Yield</div>
                    <div className="font-mono text-2xl font-bold text-slate-800 tabular-nums">
                      {rentalYield.grossYieldPct}%
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Annual Net Operating Income</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(rentalYield.annualNetIncomeLkr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Simple Payback Horizon</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {rentalYield.paybackYears} years
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTool === "rent_vs_buy" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                  5-Year Rent vs Buy Comparison
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="rvb-rent" className="block text-xs font-semibold text-slate-700 mb-1">
                      Comparable Monthly Rent (LKR)
                    </label>
                    <input
                      id="rvb-rent"
                      type="number"
                      value={rvbRent}
                      onChange={(e) => setRvbRent(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="rvb-app" className="block text-xs font-semibold text-slate-700 mb-1">
                      Assumed Annual Appreciation (%)
                    </label>
                    <input
                      id="rvb-app"
                      type="number"
                      step="0.5"
                      value={rvbAppreciation}
                      onChange={(e) => setRvbAppreciation(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
              <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-3">
                <p className="text-sm font-bold text-[#0F1E3D] m-0">
                  {rentVsBuy.recommendationSummary}
                </p>
                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">5-Year Cumulative Rent</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(rentVsBuy.fiveYearRentCostLkr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Est. 5-Year Net Equity (Buy)</div>
                    <div className="font-mono font-bold text-[#16A34A] mt-1 tabular-nums">
                      {formatLkr(rentVsBuy.estimatedEquityAfter5YearsLkr)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTool === "renovation" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                  Renovation &amp; Architectural Aluminium Glazing Estimator
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="r-sqft" className="block text-xs font-semibold text-slate-700 mb-1">
                      Floor Area to Renovate (Sq.Ft)
                    </label>
                    <input
                      id="r-sqft"
                      type="number"
                      min="100"
                      value={renoSqFt}
                      onChange={(e) => setRenoSqFt(Number(e.target.value) || 100)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="r-tier" className="block text-xs font-semibold text-slate-700 mb-1">
                      Specification Tier
                    </label>
                    <select
                      id="r-tier"
                      value={renoTier}
                      onChange={(e) =>
                        setRenoTier(e.target.value as "essential" | "architectural" | "luxury")
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="essential">Essential Refresh</option>
                      <option value="architectural">Architectural Grade</option>
                      <option value="luxury">Bespoke Luxury Finish</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAlu}
                      onChange={(e) => setIncludeAlu(e.target.checked)}
                    />
                    <span>Include Slim-Line Aluminium Doors &amp; Windows</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeMep}
                      onChange={(e) => setIncludeMep(e.target.checked)}
                    />
                    <span>Include Plumbing, Electrical &amp; Waterproofing</span>
                  </label>
                </div>
              </div>

              <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="text-xs font-semibold text-slate-500">
                  Indicative Turnkey Budget (incl. 10% Contingency)
                </div>
                <div className="font-mono text-3xl sm:text-4xl font-extrabold text-[#1D4ED8] tabular-nums">
                  {formatLkr(renovation.totalEstimatedLkr)}
                </div>
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Aluminium &amp; Glazing</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(renovation.glazingAndAluminiumLkr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Cost / Sq.Ft</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {formatLkr(renovation.costPerSqFtLkr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Est. Schedule</div>
                    <div className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                      {renovation.estimatedWeeks} weeks
                    </div>
                  </div>
                </div>
                <Link
                  to="/products"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] no-underline"
                >
                  <span>Browse Architectural Aluminium &amp; Glazing Systems</span>
                  <FiArrowRight />
                </Link>
              </div>
            </div>
          )}

          {activeTool === "readiness" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-3">
                <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                  Sri Lankan Property Sale &amp; Mortgage Document Readiness Checker
                </h2>
                <p className="text-sm text-slate-600 m-0">
                  Tick the documents you currently have available to identify missing items before listing or applying for bank financing.
                </p>
                <div className="space-y-2 pt-2">
                  {DOCUMENT_CHECKLIST.map((doc) => {
                    const checked = checkedDocs.includes(doc.id);
                    return (
                      <label
                        key={doc.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? "border-[#16A34A] bg-emerald-50/40"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedDocs((prev) =>
                                prev.includes(doc.id)
                                  ? prev.filter((x) => x !== doc.id)
                                  : [...prev, doc.id]
                              )
                            }
                          />
                          <span>{doc.label}</span>
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          +{doc.weight}%
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="text-xs font-semibold text-slate-500">Transaction Readiness</div>
                <div className="font-mono text-4xl font-extrabold text-[#0F1E3D] tabular-nums">
                  {readinessScore}%
                </div>
                <p className="text-xs text-slate-600 m-0 leading-relaxed">
                  {readinessScore >= 85
                    ? "Your core file is transaction-ready. Proceed directly to an independent Attorney-at-Law title review or listing authorisation."
                    : "Gaps detected. Our coordinated Licensed Surveyor and independent Attorney nodes can help assemble missing clearances before marketing."}
                </p>
                <Link
                  to="/services?category=legal_services"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] no-underline"
                >
                  <span>Connect with Independent Legal &amp; Survey Nodes</span>
                  <FiArrowRight />
                </Link>
              </div>
            </div>
          )}

          {activeTool === "challenge" && (
            <div className="space-y-8">
              {/* Ethical Challenge 1: Guess the Property Price */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8 border-b border-slate-200">
                <div className="lg:col-span-5">
                  <img
                    src="/assets/reference/reference_villa_main.jpg"
                    alt="Colombo 05 courtyard house challenge"
                    referrerPolicy="no-referrer"
                    className="w-full h-56 object-cover rounded-xl border border-slate-200"
                  />
                </div>
                <div className="lg:col-span-7 space-y-3">
                  <div className="text-xs font-semibold text-[#0D9488]">
                    Interactive Market Literacy Challenge
                  </div>
                  <h2 className="text-xl font-bold text-[#0F1E3D] m-0">
                    Guess the Property Price: 4BR Courtyard Home, Nawala (12.5 Perches · 3,450 sq.ft)
                  </h2>
                  <p className="text-xs text-slate-600 m-0">
                    Clear 30-year title, 20ft access road, slim-line architectural glazing, engineer inspected. Slide your estimate in LKR Millions:
                  </p>
                  <div className="flex items-center gap-4 pt-1">
                    <input
                      type="range"
                      min="40"
                      max="150"
                      value={guessPriceMillions}
                      onChange={(e) => setGuessPriceMillions(Number(e.target.value))}
                      aria-label="Estimated price in LKR millions"
                      className="flex-1"
                    />
                    <span className="font-mono text-base font-bold text-[#1D4ED8] tabular-nums w-32 text-right">
                      LKR {guessPriceMillions}M
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuessRevealed(true)}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold cursor-pointer border-0"
                  >
                    Reveal Listed Benchmark
                  </button>
                  {guessRevealed && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      <strong>Listed Benchmark: LKR 98.5M</strong> (Difference:{" "}
                      <span className="font-mono font-semibold tabular-nums">
                        {Math.abs(98.5 - guessPriceMillions).toFixed(1)}M
                      </span>
                      ). Key drivers: land value per perch in Nawala, verified 30-year title, and architectural glazing finish.
                    </div>
                  )}
                </div>
              </div>

              {/* Ethical Challenge 2: Property Knowledge Quiz */}
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-[#0F1E3D] m-0">
                  Sri Lanka Property Buyer &amp; Owner Knowledge Quiz
                </h2>
                <div className="space-y-4">
                  {QUIZ_QUESTIONS.map((item, qIdx) => {
                    const picked = quizAnswers[qIdx];
                    return (
                      <div key={item.q} className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                        <div className="text-sm font-semibold text-slate-900">
                          0{qIdx + 1}. {item.q}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {item.options.map((opt, optIdx) => {
                            const selected = picked === optIdx;
                            const isCorrect = optIdx === item.correctIndex;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                                }
                                className={`text-left px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                                  selected
                                    ? isCorrect
                                      ? "bg-emerald-50 border-[#16A34A] text-emerald-900"
                                      : "bg-red-50 border-red-400 text-red-900"
                                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {picked !== undefined && (
                          <div className="text-xs text-slate-600 flex items-start gap-2 pt-1">
                            <FiCheckCircle className="text-[#16A34A] shrink-0 mt-0.5" />
                            <span>{item.explanation}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Mandatory Transparency Disclaimer */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
            <FiInfo className="shrink-0 mt-0.5 text-slate-400" />
            <span>
              <strong>Estimate &amp; Data Freshness Disclosure (Q4 2026):</strong> All calculator outputs are indicative mathematical simulations based on user-supplied inputs. They are NOT certified IVSL valuations, licensed bank offers, or legal advice.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
