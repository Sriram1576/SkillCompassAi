import type {
  AddStudentRequest,
  AddStudentResponse,
  AnalysisResponse,
  ArchitectureResponse,
  BatchAuditSummary,
  CSVUploadRequest,
  CSVUploadResponse,
  DatasetsResponse,
  LearningPathway,
  PathwayRequest,
  StudentProfileInput,
} from '../types/api';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(typeof err.detail === 'string' ? err.detail : 'API request failed');
  }
  return resp.json() as Promise<T>;
}

export const api = {
  getDatasets: () => requestJson<DatasetsResponse>('/api/datasets'),
  analyze: (payload: StudentProfileInput) =>
    requestJson<AnalysisResponse>('/api/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  computePathway: (payload: PathwayRequest) =>
    requestJson<LearningPathway>('/api/pathway', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  evaluateAll: () =>
    requestJson<BatchAuditSummary>('/api/evaluate-all', {
      method: 'POST',
    }),
  getArchitecture: () => requestJson<ArchitectureResponse>('/api/architecture'),
  reloadDatasets: () =>
    requestJson<{ status: string; counts: Record<string, number> }>('/api/reload', {
      method: 'POST',
    }),
  uploadCsv: (payload: CSVUploadRequest) =>
    requestJson<CSVUploadResponse>('/api/datasets/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addStudent: (payload: AddStudentRequest) =>
    requestJson<AddStudentResponse>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export interface BioPreset {
  id: 'sparse' | 'negation' | 'genai' | 'ambiguous';
  label: string;
  hint: string;
  text: string;
}

export const BIO_PRESETS: BioPreset[] = [
  {
    id: 'sparse',
    label: '2nd-Yr Beginner',
    hint: 'Tests uncertainty floor',
    text: 'I am a B.Tech CSE 2nd year student. Just started learning programming, built a simple command-line calculator in C for my college lab. Not sure which tech track suits me yet.',
  },
  {
    id: 'negation',
    label: 'Has Negations',
    hint: 'Separates explicit vs unmentioned',
    text: 'Final year engineering student. I know Python and SQL well, built Flask APIs with unit tests, but I have never worked with Kubernetes or Terraform and have zero frontend React experience.',
  },
  {
    id: 'genai',
    label: 'GenAI Builder',
    hint: 'Project-grounded extraction',
    text: 'MCA student passionate about AI engineering. Built a campus FAQ chatbot using Python, FastAPI, vector embeddings in FAISS, and structured LLM prompt grounding.',
  },
  {
    id: 'ambiguous',
    label: 'Ambiguous Profile',
    hint: 'Multi-track clarifying questions',
    text: 'Good with Python and spreadsheets; enjoy solving logic puzzles and helping classmates debug code. Looking for a role in data or software engineering.',
  },
];
