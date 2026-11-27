import { useCallback, useEffect, useState, type FormEvent } from "react";
import { App as AntdApp } from "antd";
import { FiCheckCircle, FiPlus, FiRefreshCw } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import AdminPortalShell from "../../components/AdminPortalShell";
import {
  formatLkr,
  type First20CustomerRecord,
  type First20SummaryMetrics,
} from "../../../../shared/affariDomain";

interface FounderOverviewPayload {
  first20: First20CustomerRecord[];
  first20Metrics: First20SummaryMetrics;
  founderTasks: Array<{
    id: string;
    title: string;
    stream: string;
    status: "BACKLOG" | "IN_PROGRESS" | "REVIEW" | "DONE";
    priority: string;
    owner: string;
    dueDate: string;
    linkedBusinessOutcome: string;
  }>;
  opportunities: Array<{
    id: string;
    title: string;
    category: string;
    district: string;
    compositeScore: number;
    status: string;
    notes: string;
  }>;
  researchEntries: Array<{
    id: string;
    title: string;
    domain: string;
    horizon: string;
    source: string;
    evidenceQuality: string;
    findingSummary: string;
    recommendedAction: string;
  }>;
  campaigns: Array<{
    id: string;
    name: string;
    channel: string;
    spendLkr: number;
    leadsGenerated: number;
    qualifiedLeads: number;
    payingCustomers: number;
    attributedRevenueLkr: number;
    status: string;
  }>;
  workflows: Array<{
    id: string;
    name: string;
    intentionId: string;
    version: number;
    steps: Array<{ id: string; title: string; mode: string; qaCheckpoint: boolean; slaDays: number }>;
  }>;
  nodes: Array<{
    id: string;
    nodeCode: string;
    name: string;
    organisationType: string;
    verified: boolean;
    complianceCleared: boolean;
    suspended: boolean;
    activeCaseCount: number;
    maxCapacity: number;
  }>;
  biSummary: {
    totalProperties: number;
    verifiedProperties: number;
    openReverseDemands: number;
    activeCases: number;
    verifiedNodes: number;
    pendingNodes: number;
    avgCacLkr: number;
    totalLeads: number;
    openComplaints: number;
  };
}

type FounderTab = "first20" | "execution" | "nodes" | "opportunities" | "research" | "bi";

export default function AffariFounderAdmin() {
  const { message } = AntdApp.useApp();
  const [data, setData] = useState<FounderOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<FounderTab>("first20");

  // Add First 20 record form
  const [fName, setFName] = useState("");
  const [fObjective, setFObjective] = useState("");
  const [fSource, setFSource] = useState("Mortgage Tool");
  const [fRevenue, setFRevenue] = useState("250000");

  // Add Task form
  const [tTitle, setTTitle] = useState("");
  const [tStream, setTStream] = useState("Acquisition");
  const [tOutcome, setTOutcome] = useState("");

  // Add Opportunity form
  const [oTitle, setOTitle] = useState("");
  const [oDistrict, setODistrict] = useState("Colombo");
  const [oNotes, setONotes] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get<FounderOverviewPayload>("/api/affari/founder/overview");
      setData(res.data);
    } catch {
      message.error("Could not load Founder Executive Command Center.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddFirst20 = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await AxiosConfig.post("/api/affari/founder/first20", {
        customerName: fName,
        objective: fObjective,
        acquisitionSource: fSource,
        revenueLkr: Number(fRevenue) || 0,
        estimatedValueLkr: Number(fRevenue) || 0,
      });
      message.success("Customer added to First 20 Execution Tracker.");
      setFName("");
      setFObjective("");
      loadData();
    } catch {
      message.error("Could not add customer record.");
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await AxiosConfig.post("/api/affari/founder/tasks", {
        title: tTitle,
        stream: tStream,
        linkedBusinessOutcome: tOutcome,
      });
      message.success("Founder execution task added.");
      setTTitle("");
      setTOutcome("");
      loadData();
    } catch {
      message.error("Could not create task.");
    }
  };

  const handleMoveTask = async (id: string, status: "BACKLOG" | "IN_PROGRESS" | "REVIEW" | "DONE") => {
    try {
      await AxiosConfig.patch(`/api/affari/founder/tasks/${id}`, { status });
      loadData();
    } catch {
      message.error("Could not update task status.");
    }
  };

  const handleToggleNodeVerify = async (node: FounderOverviewPayload["nodes"][number]) => {
    try {
      await AxiosConfig.patch(`/api/affari/nodes/${node.id}/status`, {
        verified: !node.verified,
        complianceCleared: !node.verified,
      });
      message.success(`Updated verification for ${node.name}.`);
      loadData();
    } catch {
      message.error("Could not update node status.");
    }
  };

  const handleAddOpportunity = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await AxiosConfig.post("/api/affari/founder/opportunities", {
        title: oTitle,
        district: oDistrict,
        notes: oNotes,
        demandScore: 8,
        feasibilityScore: 8,
        marginScore: 8,
        customerValueScore: 9,
        complexityPenalty: 4,
        riskPenalty: 3,
      });
      message.success("Opportunity scored and added to register.");
      setOTitle("");
      setONotes("");
      loadData();
    } catch {
      message.error("Could not add opportunity.");
    }
  };

  const metrics = data?.first20Metrics;

  return (
    <AdminPortalShell
      sectionTitle="Affari Founder & Ecosystem Command"
      primaryAction={{
        label: "Refresh Live DB",
        icon: <FiRefreshCw />,
        onClick: loadData,
        loading,
      }}
      stats={
        metrics && data
          ? [
              {
                label: "First 20 Paying",
                value: `${metrics.payingCustomers} / ${metrics.targetPayingCustomers}`,
                tone: "navy",
              },
              {
                label: "Closed Cases",
                value: `${metrics.closedCases} / ${metrics.targetClosedCases}`,
                tone: "green",
              },
              {
                label: "Avg CSAT (Honest)",
                value: metrics.averageCsat !== null ? `${metrics.averageCsat} / 5.0` : "No ratings",
                tone:
                  metrics.averageCsat !== null && metrics.averageCsat >= metrics.targetCsat
                    ? "green"
                    : "default",
              },
              {
                label: "Unresolved Complaints",
                value: metrics.unresolvedMaterialComplaints,
                tone: metrics.unresolvedMaterialComplaints > 0 ? "red" : "green",
              },
              {
                label: "Contribution Margin",
                value: `${formatLkr(metrics.totalContributionMarginLkr)} (${metrics.marginPct}%)`,
                tone: "navy",
              },
            ]
          : undefined
      }
    >
      <div className="space-y-6">
        {/* Sub-Navigation */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { key: "first20", label: "First 20 Customers" },
              { key: "execution", label: "Founder Kanban" },
              { key: "nodes", label: "Node Governance" },
              { key: "opportunities", label: "Opportunity Engine" },
              { key: "research", label: "2026–2076 Research" },
              { key: "bi", label: "Confidential BI & Workflows" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer border-0 whitespace-nowrap ${
                tab === item.key ? "bg-white text-[#0F1E3D] shadow-xs" : "bg-transparent text-slate-600"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading || !data ? (
          <div className="h-48 rounded-xl bg-slate-100 animate-pulse" />
        ) : (
          <>
            {tab === "first20" && (
              <div className="space-y-5">
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-6 gap-y-1">
                  <span>
                    Survey Respondents: <strong className="font-mono tabular-nums">{data.first20Metrics.surveyRespondents}</strong>
                  </span>
                  <span>
                    Non-Respondents (Reported Honestly):{" "}
                    <strong className="font-mono tabular-nums">{data.first20Metrics.surveyNonRespondents}</strong>
                  </span>
                  <span>
                    Total Revenue: <strong className="font-mono tabular-nums">{formatLkr(data.first20Metrics.totalRevenueLkr)}</strong>
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Code</th>
                        <th className="py-2 pr-3">Customer &amp; Objective</th>
                        <th className="py-2 pr-3">Source</th>
                        <th className="py-2 pr-3">Stage</th>
                        <th className="py-2 pr-3 text-right">Revenue</th>
                        <th className="py-2 pr-3 text-right">Margin</th>
                        <th className="py-2 text-right">CSAT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.first20.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold text-[#1D4ED8] whitespace-nowrap">
                            {row.customerCode}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-slate-900">{row.customerName}</div>
                            <div className="text-slate-500">{row.objective}</div>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">{row.acquisitionSource}</td>
                          <td className="py-2.5 pr-3 font-mono text-[11px]">{row.stage}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                            {formatLkr(row.revenueLkr)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#16A34A]">
                            {formatLkr(row.revenueLkr - row.directCostsLkr)}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">
                            {row.csatScore !== null && row.csatScore !== undefined
                              ? `${row.csatScore.toFixed(1)}`
                              : "No response"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <form
                  onSubmit={handleAddFirst20}
                  className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Objective
                    </label>
                    <input
                      type="text"
                      required
                      value={fObjective}
                      onChange={(e) => setFObjective(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Source
                    </label>
                    <input
                      type="text"
                      value={fSource}
                      onChange={(e) => setFSource(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Revenue (LKR)
                    </label>
                    <input
                      type="number"
                      value={fRevenue}
                      onChange={(e) => setFRevenue(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold cursor-pointer border-0 inline-flex items-center justify-center"
                    >
                      <FiPlus />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {tab === "execution" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {(["BACKLOG", "IN_PROGRESS", "REVIEW", "DONE"] as const).map((col) => (
                    <div key={col} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                      <div className="text-xs font-bold text-slate-700">{col.replace("_", " ")}</div>
                      {data.founderTasks
                        .filter((t) => t.status === col)
                        .map((task) => (
                          <div key={task.id} className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
                            <div className="text-xs font-bold text-slate-900">{task.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {task.stream} · Due {task.dueDate}
                            </div>
                            <div className="text-[11px] text-[#0D9488]">{task.linkedBusinessOutcome}</div>
                            <div className="flex flex-wrap gap-1 pt-1">
                              {col !== "DONE" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleMoveTask(
                                      task.id,
                                      col === "BACKLOG"
                                        ? "IN_PROGRESS"
                                        : col === "IN_PROGRESS"
                                          ? "REVIEW"
                                          : "DONE"
                                    )
                                  }
                                  className="px-2 py-1 rounded bg-slate-100 hover:bg-[#1D4ED8] hover:text-white text-[11px] font-semibold cursor-pointer border-0"
                                >
                                  Advance
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
                    <input
                      type="text"
                      required
                      value={tTitle}
                      onChange={(e) => setTTitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Stream</label>
                    <select
                      value={tStream}
                      onChange={(e) => setTStream(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="Acquisition">Acquisition</option>
                      <option value="Partner Network">Partner Network</option>
                      <option value="Operations">Operations</option>
                      <option value="Compliance">Compliance</option>
                      <option value="Finance">Finance</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Linked Business Outcome
                    </label>
                    <input
                      type="text"
                      required
                      value={tOutcome}
                      onChange={(e) => setTOutcome(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold cursor-pointer border-0"
                    >
                      Add
                    </button>
                  </div>
                </form>
              </div>
            )}

            {tab === "nodes" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Node Code</th>
                      <th className="py-2 pr-3">Organisation</th>
                      <th className="py-2 pr-3">Capacity</th>
                      <th className="py-2 pr-3">Verification</th>
                      <th className="py-2 text-right">Governance Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.nodes.map((node) => (
                      <tr key={node.id}>
                        <td className="py-2.5 pr-3 font-mono font-semibold">{node.nodeCode}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">{node.name}</div>
                          <div className="text-slate-500">{node.organisationType}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums">
                          {node.activeCaseCount} / {node.maxCapacity}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className={node.verified ? "text-[#16A34A] font-semibold" : "text-amber-700 font-semibold"}>
                            {node.verified ? "Verified & Active" : "Pending Verification"}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleNodeVerify(node)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#1D4ED8] text-xs font-semibold cursor-pointer"
                          >
                            {node.verified ? "Revoke Verification" : "Approve & Verify"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "opportunities" && (
              <div className="space-y-4">
                <div className="divide-y divide-slate-100">
                  {data.opportunities.map((opp) => (
                    <div key={opp.id} className="py-3 flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-bold text-[#0F1E3D]">{opp.title}</div>
                        <div className="text-xs text-slate-500">
                          {opp.category} · {opp.district} · {opp.status}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 mb-0">{opp.notes}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-slate-500">Opportunity Score</div>
                        <div className="font-mono text-lg font-extrabold text-[#16A34A] tabular-nums">
                          {opp.compositeScore} / 10
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddOpportunity} className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Opportunity Title</label>
                    <input
                      type="text"
                      required
                      value={oTitle}
                      onChange={(e) => setOTitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                    <input
                      type="text"
                      value={oDistrict}
                      onChange={(e) => setODistrict(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Evidence Notes</label>
                    <input
                      type="text"
                      value={oNotes}
                      onChange={(e) => setONotes(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <button type="submit" className="w-full h-9 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold cursor-pointer border-0">
                      Log
                    </button>
                  </div>
                </form>
              </div>
            )}

            {tab === "research" && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 m-0">
                  Strategic horizons (2026–2076) are treated as structured scenarios rather than guaranteed predictions.
                </p>
                {data.researchEntries.map((entry) => (
                  <div key={entry.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="text-xs font-mono text-[#0D9488] font-semibold">
                      Horizon {entry.horizon} · {entry.domain} · Evidence: {entry.evidenceQuality}
                    </div>
                    <div className="text-sm font-bold text-[#0F1E3D]">{entry.title}</div>
                    <p className="text-xs text-slate-600 m-0">{entry.findingSummary}</p>
                    <div className="text-xs text-slate-800 pt-1">
                      <strong>Recommended Enhancement:</strong> {entry.recommendedAction}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "bi" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-[#0F1E3D] mb-2 mt-0">
                    Confidential Marketing Attribution &amp; Unit Economics
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Campaign</th>
                          <th className="py-2 pr-3">Channel</th>
                          <th className="py-2 pr-3 text-right">Spend</th>
                          <th className="py-2 pr-3 text-right">Leads / Qualified</th>
                          <th className="py-2 pr-3 text-right">Paying</th>
                          <th className="py-2 text-right">Attributed Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.campaigns.map((c) => (
                          <tr key={c.id}>
                            <td className="py-2.5 pr-3 font-semibold text-slate-900">{c.name}</td>
                            <td className="py-2.5 pr-3 text-slate-600">{c.channel}</td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatLkr(c.spendLkr)}</td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                              {c.leadsGenerated} / {c.qualifiedLeads}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{c.payingCustomers}</td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-[#16A34A] font-semibold">
                              {formatLkr(c.attributedRevenueLkr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#0F1E3D] mb-2 mt-0">
                    Active Dynamic Workflow Templates ({data.workflows.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.workflows.map((wf) => (
                      <div key={wf.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                        <div className="text-sm font-bold text-slate-900">
                          {wf.name} (v{wf.version})
                        </div>
                        <div className="space-y-1">
                          {wf.steps.map((s) => (
                            <div key={s.id} className="text-xs text-slate-600 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5">
                                <FiCheckCircle className="text-[#0D9488] shrink-0" />
                                <span>{s.title}</span>
                              </span>
                              <span className="font-mono text-[11px] text-slate-400">
                                {s.mode} · {s.slaDays}d
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminPortalShell>
  );
}
