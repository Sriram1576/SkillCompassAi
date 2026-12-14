import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArchitecturePanel } from './components/ArchitecturePanel';
import { AuditExplorerPanel, type DataPanelMode } from './components/AuditExplorerPanel';
import { EpistemicMatrix } from './components/EpistemicMatrix';
import { ExtractedEvidenceCard } from './components/ExtractedEvidenceCard';
import { type MainTabId, Navbar } from './components/Navbar';
import { PathwayRoadmap } from './components/PathwayRoadmap';
import {
  type ComposerMode,
  ProfileComposer,
  type StructuredFormValues,
} from './components/ProfileComposer';
import { QuickJumpModal } from './components/QuickJumpModal';
import { VerdictSpotlight } from './components/VerdictSpotlight';
import { api } from './lib/api';
import type {
  AddStudentRequest,
  AnalysisResponse,
  ArchitectureResponse,
  BatchAuditSummary,
  CSVUploadRequest,
  DatasetsResponse,
  StudentProfileInput,
} from './types/api';

interface ToastState {
  id: number;
  message: string;
  kind: 'info' | 'error';
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('skillcompass_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [activeTab, setActiveTab] = useState<MainTabId>('studio');
  const [datasets, setDatasets] = useState<DatasetsResponse>({
    students: [],
    roles: [],
    resources: [],
    canonical_skills: [],
  });

  const [composerMode, setComposerMode] = useState<ComposerMode>('csv');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [freeText, setFreeText] = useState<string>('');
  const [structured, setStructured] = useState<StructuredFormValues>({
    name: '',
    education: '',
    skills: '',
    certifications: '',
    projects: '',
    careerInterests: '',
  });
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<string>('');
  const [maxHours, setMaxHours] = useState<string>('');
  const [useLlm, setUseLlm] = useState<boolean>(false);

  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [lastPayload, setLastPayload] = useState<StudentProfileInput | null>(null);
  const [analyzing, setAnalyzing] = useState<boolean>(false);

  const [architecture, setArchitecture] = useState<ArchitectureResponse | null>(null);
  const [loadingArch, setLoadingArch] = useState<boolean>(false);

  const [auditSummary, setAuditSummary] = useState<BatchAuditSummary | null>(null);
  const [auditing, setAuditing] = useState<boolean>(false);
  const [dataPanelMode, setDataPanelMode] = useState<DataPanelMode>('closed');
  const [savingStudent, setSavingStudent] = useState<boolean>(false);

  const [quickJumpOpen, setQuickJumpOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, kind });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('skillcompass_theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refreshArchitecture = useCallback(async () => {
    setLoadingArch(true);
    try {
      const arch = await api.getArchitecture();
      setArchitecture(arch);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Architecture fetch failed', 'error');
    } finally {
      setLoadingArch(false);
    }
  }, [notify]);

  const executeAnalyze = useCallback(
    async (payload: StudentProfileInput) => {
      setAnalyzing(true);
      setLastPayload(payload);
      try {
        const res = await api.analyze(payload);
        setAnalysis(res);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Analysis failed', 'error');
      } finally {
        setAnalyzing(false);
      }
    },
    [notify],
  );

  // Initial load
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [ds, arch] = await Promise.all([api.getDatasets(), api.getArchitecture()]);
        if (!active) return;
        setDatasets(ds);
        setArchitecture(arch);
        const firstId = ds.students[0]?.student_id ?? '';
        setSelectedStudentId(firstId);
        if (firstId) {
          await executeAnalyze({ student_id: firstId });
        }
      } catch (err) {
        if (active) notify(err instanceof Error ? err.message : 'Init failed', 'error');
      }
    })();
    return () => {
      active = false;
    };
  }, [executeAnalyze, notify]);

  const buildCurrentPayload = (
    overrideFreeText?: string,
    overrideBudget?: string,
    overrideHours?: string,
    extraClarification?: string,
  ): StudentProfileInput => {
    const budgetStr = overrideBudget !== undefined ? overrideBudget : maxBudgetUsd;
    const hoursStr = overrideHours !== undefined ? overrideHours : maxHours;

    const base: StudentProfileInput = {
      target_role_id: analysis?.selected_role_id ?? null,
      max_budget_usd: budgetStr !== '' ? Number(budgetStr) : null,
      max_hours: hoursStr !== '' ? Number(hoursStr) : null,
      use_llm_if_configured: useLlm,
    };

    if (overrideFreeText !== undefined) {
      return {
        ...base,
        target_role_id: null,
        name: 'Custom Bio',
        raw_profile_text: overrideFreeText,
      };
    }

    if (composerMode === 'csv' && selectedStudentId) {
      const stu = datasets.students.find((s) => s.student_id === selectedStudentId);
      const baseNotes = stu?.raw_profile_notes ?? '';
      return {
        ...base,
        student_id: selectedStudentId,
        raw_profile_text: extraClarification
          ? `${baseNotes} ${extraClarification}`.trim()
          : undefined,
      };
    }

    if (composerMode === 'structured') {
      return {
        ...base,
        name: structured.name.trim() || 'Custom Student',
        education: structured.education,
        skills: extraClarification
          ? `${structured.skills}, ${extraClarification}`
          : structured.skills,
        projects: structured.projects,
        certifications: structured.certifications,
        career_interests: structured.careerInterests,
      };
    }

    return {
      ...base,
      name: 'Your Profile',
      raw_profile_text: extraClarification
        ? `${freeText} ${extraClarification}`.trim()
        : freeText,
    };
  };

  const handleAnalyzeClick = (overrideText?: string) => {
    const payload = buildCurrentPayload(overrideText);
    if (overrideText === undefined) {
      payload.target_role_id = null;
    }
    void executeAnalyze(payload);
  };

  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    void executeAnalyze({
      student_id: studentId,
      max_budget_usd: maxBudgetUsd !== '' ? Number(maxBudgetUsd) : null,
      max_hours: maxHours !== '' ? Number(maxHours) : null,
      use_llm_if_configured: useLlm,
    });
  };

  const handleSelectRole = async (roleId: string) => {
    if (!analysis || !lastPayload) return;
    setAnalysis({ ...analysis, selected_role_id: roleId });
    try {
      const nextPathway = await api.computePathway({
        profile: lastPayload,
        target_role_id: roleId,
        max_budget_usd: maxBudgetUsd !== '' ? Number(maxBudgetUsd) : null,
        max_hours: maxHours !== '' ? Number(maxHours) : null,
      });
      setAnalysis((prev) =>
        prev ? { ...prev, selected_role_id: roleId, learning_pathway: nextPathway } : prev,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Pathway update failed', 'error');
    }
  };

  const handleQuickConstraint = async (budgetStr: string, hoursStr: string) => {
    setMaxBudgetUsd(budgetStr);
    setMaxHours(hoursStr);
    if (!analysis || !lastPayload) return;
    try {
      const nextPathway = await api.computePathway({
        profile: lastPayload,
        target_role_id: analysis.selected_role_id,
        max_budget_usd: budgetStr !== '' ? Number(budgetStr) : null,
        max_hours: hoursStr !== '' ? Number(hoursStr) : null,
      });
      setAnalysis((prev) => (prev ? { ...prev, learning_pathway: nextPathway } : prev));
      notify('Learning roadmap updated for constraints');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Pathway recompute failed', 'error');
    }
  };

  const handleClarificationOrVerify = (phrase: string, feedbackMessage: string) => {
    const payload = buildCurrentPayload(undefined, undefined, undefined, phrase);
    if (composerMode === 'freetext') {
      setFreeText((prev) => `${prev} ${phrase}`.trim());
    } else if (composerMode === 'structured') {
      setStructured((prev) => ({
        ...prev,
        skills: prev.skills ? `${prev.skills}, ${phrase}` : phrase,
      }));
    }
    void executeAnalyze(payload);
    notify(feedbackMessage);
  };

  const handleRunAudit = async () => {
    setAuditing(true);
    try {
      const summary = await api.evaluateAll();
      setAuditSummary(summary);
      notify(`Audit complete: ${summary.passed_count}/${summary.applicable_profiles_tested} passed`);
      void refreshArchitecture();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Batch audit failed', 'error');
    } finally {
      setAuditing(false);
    }
  };

  const handleReloadCsv = async () => {
    try {
      await api.reloadDatasets();
      const ds = await api.getDatasets();
      setDatasets(ds);
      notify('CSV datasets reloaded cleanly');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV reload failed', 'error');
    }
  };

  const handleUploadCsv = async (payload: CSVUploadRequest) => {
    try {
      const res = await api.uploadCsv(payload);
      const ds = await api.getDatasets();
      setDatasets(ds);
      setAuditSummary(null);
      if (payload.dataset_type === 'students' && ds.students.length > 0) {
        const newestId = ds.students[ds.students.length - 1].student_id;
        setSelectedStudentId(newestId);
      }
      notify(`Uploaded ${res.rows_processed} row(s) into ${res.dataset_type}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV upload failed', 'error');
      throw err;
    }
  };

  const handleAddStudent = async (payload: AddStudentRequest) => {
    try {
      const res = await api.addStudent(payload);
      const ds = await api.getDatasets();
      setDatasets(ds);
      setAuditSummary(null);
      setComposerMode('csv');
      setActiveTab('studio');
      handleSelectStudent(res.student.student_id);
      notify(`Saved ${res.student.name} (${res.student.student_id}) to dataset`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save student', 'error');
      throw err;
    }
  };

  const handleSaveComposerToCsv = async () => {
    setSavingStudent(true);
    try {
      if (composerMode === 'structured') {
        await handleAddStudent({
          name: structured.name.trim() || 'Custom Student',
          education: structured.education,
          skills: structured.skills,
          projects: structured.projects,
          certifications: structured.certifications,
          career_interests: structured.careerInterests,
          profile_archetype: 'structured_saved',
        });
      } else if (composerMode === 'freetext') {
        if (!freeText.trim()) {
          notify('Write a student bio first before saving', 'error');
          return;
        }
        await handleAddStudent({
          name: 'Custom Bio Student',
          raw_profile_notes: freeText,
          profile_archetype: 'freetext_saved',
        });
      }
    } finally {
      setSavingStudent(false);
    }
  };

  const handleInspectStudent = (studentId: string) => {
    setComposerMode('csv');
    setActiveTab('studio');
    handleSelectStudent(studentId);
  };

  const selectedRole =
    analysis?.recommended_roles.find((r) => r.role_id === analysis.selected_role_id) ??
    analysis?.recommended_roles[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--bg-canvas)] bg-studio-dots text-[var(--text-primary)] flex flex-col">
        <Navbar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'architecture') void refreshArchitecture();
          }}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          avgLatencyMs={architecture?.telemetry.avg_latency_ms}
          onOpenCommandPalette={() => setQuickJumpOpen(true)}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6"
        >
          <AnimatePresence mode="wait">
            {activeTab === 'studio' && (
              <motion.div
                key="tab-studio"
                id="tab-studio"
                role="tabpanel"
                aria-labelledby="tab-btn-studio"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <ProfileComposer
                  mode={composerMode}
                  onModeChange={setComposerMode}
                  students={datasets.students}
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={handleSelectStudent}
                  freeText={freeText}
                  onFreeTextChange={setFreeText}
                  structured={structured}
                  onStructuredChange={setStructured}
                  maxBudgetUsd={maxBudgetUsd}
                  onMaxBudgetChange={setMaxBudgetUsd}
                  maxHours={maxHours}
                  onMaxHoursChange={setMaxHours}
                  useLlm={useLlm}
                  onUseLlmChange={setUseLlm}
                  onAnalyze={handleAnalyzeClick}
                  onSaveToCsv={() => void handleSaveComposerToCsv()}
                  onOpenUpload={() => {
                    setDataPanelMode('upload');
                    setActiveTab('audit');
                  }}
                  savingStudent={savingStudent}
                  loading={analyzing}
                />

                {analyzing && !analysis ? (
                  <div className="grid gap-6 lg:grid-cols-12" aria-busy="true">
                    <div className="lg:col-span-7 h-96 animate-pulse rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
                    <div className="lg:col-span-5 h-96 animate-pulse rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
                  </div>
                ) : analysis && selectedRole ? (
                  <>
                    <div className="grid gap-6 lg:grid-cols-12">
                      <div className="min-w-0 lg:col-span-7">
                        <VerdictSpotlight
                          studentName={analysis.student_name}
                          selectedRole={selectedRole}
                          roles={analysis.recommended_roles}
                          onSelectRole={handleSelectRole}
                          inferenceMs={analysis.inference_ms}
                          costUsd={analysis.estimated_api_cost_usd}
                        />
                      </div>

                      <div className="min-w-0 lg:col-span-5">
                        <ExtractedEvidenceCard
                          extractedSkills={analysis.extracted_skills}
                          explicitNegations={analysis.explicit_negations}
                          diagnostics={analysis.diagnostics}
                          inferenceMs={analysis.inference_ms}
                          costUsd={analysis.estimated_api_cost_usd}
                          onSubmitClarification={(ans) =>
                            handleClarificationOrVerify(
                              ans,
                              'Clarification applied — matches & roadmap updated',
                            )
                          }
                        />
                      </div>
                    </div>

                    <EpistemicMatrix
                      role={selectedRole}
                      onConfirmSkill={(skill) =>
                        handleClarificationOrVerify(
                          `I have experience with ${skill}.`,
                          `Verified "${skill}" — readiness & ceiling recalculated`,
                        )
                      }
                    />

                    <PathwayRoadmap
                      pathway={analysis.learning_pathway}
                      activeBudgetCap={maxBudgetUsd}
                      activeHoursCap={maxHours}
                      onQuickConstraint={handleQuickConstraint}
                    />
                  </>
                ) : null}
              </motion.div>
            )}

            {activeTab === 'architecture' && (
              <motion.div
                key="tab-architecture"
                id="tab-architecture"
                role="tabpanel"
                aria-labelledby="tab-btn-architecture"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <ArchitecturePanel
                  architecture={architecture}
                  loading={loadingArch}
                  onRefresh={() => void refreshArchitecture()}
                />
              </motion.div>
            )}

            {activeTab === 'audit' && (
              <motion.div
                key="tab-audit"
                id="tab-audit"
                role="tabpanel"
                aria-labelledby="tab-btn-audit"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <AuditExplorerPanel
                  datasets={datasets}
                  auditSummary={auditSummary}
                  auditing={auditing}
                  dataPanelMode={dataPanelMode}
                  onDataPanelModeChange={setDataPanelMode}
                  onRunAudit={() => void handleRunAudit()}
                  onReloadCsv={() => void handleReloadCsv()}
                  onUploadCsv={handleUploadCsv}
                  onAddStudent={handleAddStudent}
                  onInspectStudent={handleInspectStudent}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Quick Jump Command Palette */}
        <AnimatePresence>
          {quickJumpOpen && (
            <QuickJumpModal
              key="quick-jump-dialog"
              open={quickJumpOpen}
              onClose={() => setQuickJumpOpen(false)}
              students={datasets.students}
              theme={theme}
              onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              onSwitchTab={(tab) => {
                setActiveTab(tab);
                if (tab === 'architecture') void refreshArchitecture();
              }}
              onInspectStudent={handleInspectStudent}
            />
          )}
        </AnimatePresence>

        {/* Accessible Toast Status */}
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 right-5 z-50"
        >
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] shadow-xl"
              >
                {toast.kind === 'error' ? (
                  <WarningCircle
                    className="h-4 w-4 text-[var(--ep-gap-solid)]"
                    weight="fill"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle
                    className="h-4 w-4 text-[var(--ep-verified-solid)]"
                    weight="fill"
                    aria-hidden="true"
                  />
                )}
                <span>{toast.message}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
