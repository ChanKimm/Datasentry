"use client";

import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  ChevronRight,
  CircleAlert,
  Code2,
  Columns3,
  Database,
  Download,
  ExternalLink,
  FileSearch,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HardDrive,
  Info,
  LayoutDashboard,
  Languages,
  LoaderCircle,
  Menu,
  Plus,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ChangeEvent, createContext, DragEvent, useContext, useEffect, useRef, useState } from "react";

type Severity = "high" | "medium" | "low";
type Tab = "overview" | "issues" | "columns" | "preview";
type WorkspaceMode = "scan" | "reports" | "sources" | "about";
type Language = "en" | "ko";

type Issue = {
  severity: Severity;
  category: string;
  column: string | null;
  title: string;
  description: string;
  affected_count: number;
  recommendation: string;
};

type ColumnProfile = {
  name: string;
  source_type: string;
  inferred_type: string;
  missing_count: number;
  missing_rate: number;
  unique_count: number;
  unique_rate: number;
  outlier_count: number;
  sample_values: Array<string | number | boolean | null>;
  top_values: Array<{ value: string | number | boolean | null; count: number }>;
  numeric_summary: null | {
    min: number;
    max: number;
    mean: number;
    median: number;
  };
};

type Report = {
  file: {
    name: string;
    format: "CSV" | "XLSX";
    size_bytes: number;
    encoding: string | null;
    sheet_name: string | null;
    rows: number;
    columns: number;
    analyzed_at: string;
  };
  quality: {
    overall: number;
    status: string;
    dimensions: Record<string, number>;
  };
  summary: {
    missing_cells: number;
    duplicate_rows: number;
    issue_count: number;
    severity_counts: Record<Severity, number>;
  };
  issues: Issue[];
  columns: ColumnProfile[];
  preview: Array<Record<string, string | number | boolean | null>>;
  recommendations: string[];
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const translations: Record<Language, Record<string, string>> = {
  en: {
    workspace: "Workspace", newScan: "New scan", reports: "Reports", dataSources: "Data sources",
    localProcessing: "Secure processing", noFileStorage: "Source files are never stored", portfolioMvp: "Designed & built by Chanhyung Kim",
    qualityReport: "Quality report", status: "DataSentry status", export: "Export", openNavigation: "Open navigation", closeNavigation: "Close navigation", rows: "rows",
    uploadKicker: "AUTOMATED DATA QUALITY CONTROL", uploadTitle: "Start every analysis with data you can trust.",
    uploadSubtitle: "Inspect missing values, duplicates, format inconsistencies, outliers, and privacy risks across CSV and Excel files, then turn the findings into a prioritized quality report.",
    analyzing: "Analyzing your dataset", analyzingDetail: "Running schema and quality checks...",
    dropFile: "Drop a CSV or XLSX file here", limits: "Up to 10 MB and 100,000 rows", chooseFile: "Choose file",
    fileTypeError: "Choose a CSV or XLSX file to continue.", fileSizeError: "This file is larger than the 10 MB limit.",
    serviceError: "Could not reach the analysis service.", sampleError: "Could not load the sample dataset.",
    responseError: "The dataset could not be analyzed.", privateTitle: "Private by design.",
    privateText: "Files are processed in memory and never stored.", trySample: "Try a sample dataset",
    checkMissing: "Missing values", checkDuplicates: "Duplicate rows", checkFormats: "Mixed formats",
    checkOutliers: "Outliers", checkPrivacy: "Personal data", includedChecks: "Included checks",
    qualityScore: "Quality score", totalIssues: "Total issues", highPriority: "high priority",
    missingCells: "Missing cells", across: "Across", columnsLower: "columns", duplicateRows: "Duplicate rows",
    ofRecords: "of records", overview: "Overview", issues: "Issues", columns: "Columns", preview: "Preview",
    qualityIndex: "QUALITY INDEX", datasetHealth: "Dataset health", nextActions: "NEXT ACTIONS",
    recommendedFixes: "Recommended fixes", top: "Top", priorityQueue: "PRIORITY QUEUE",
    issuesToReview: "Issues to review", viewAllIssues: "View all issues", noMaterialIssues: "No material issues detected.",
    completeness: "Completeness", completenessDesc: "Non-null cells", uniqueness: "Uniqueness",
    uniquenessDesc: "Distinct records", validity: "Validity", validityDesc: "Format conformity",
    consistency: "Consistency", consistencyDesc: "Schema stability", ready: "Ready", review: "Review", atRisk: "At risk",
    detectedIssues: "Detected issues", sortedIssues: "Sorted by severity and affected records.",
    filterSeverity: "Filter by severity", all: "All", high: "High", medium: "Medium", low: "Low", affected: "affected",
    noSeverityIssues: "No {severity} severity issues.", columnProfiles: "Column profiles",
    columnProfilesDesc: "Inferred types, coverage, cardinality, and representative values.", columnCount: "columns",
    column: "Column", type: "Type", missing: "Missing", unique: "Unique", outliers: "Outliers", sampleValues: "Sample values",
    cells: "cells", dataPreview: "Data preview", firstRows: "The first {count} rows after parsing.",
    previewNotStored: "Row previews are not stored in report history.",
    analysisHistory: "ANALYSIS HISTORY", reportsSubtitle: "Recent quality results saved without source rows or sample values.",
    savedReports: "Saved reports", averageScore: "Average score", highPriorityIssues: "High priority issues",
    recentReports: "Recent reports", reportsKept: "Up to 12 reports are kept in this browser.",
    dataset: "Dataset", analyzed: "Analyzed", quality: "Quality", schema: "Schema", actions: "Actions", open: "Open",
    deleteReport: "Delete {name} report", noSavedReports: "No saved reports",
    noSavedReportsDesc: "Run a CSV or XLSX scan to create the first report.", startScan: "Start a scan",
    sourceInventory: "SOURCE INVENTORY", sourcesSubtitle: "File metadata from local uploads. Original files are never retained.",
    uploadFile: "Upload file", firstWorksheet: "First worksheet", localFileSources: "Local file sources",
    sourceListDesc: "One entry per filename, showing its most recent scan.", sources: "sources", localUpload: "Local upload",
    format: "Format", lastScanned: "Last scanned", analyzedState: "Analyzed", noSources: "No data sources yet",
    noSourcesDesc: "Upload a CSV or XLSX file to add its metadata here.", language: "Language",
    developer: "Developer", developerKicker: "MEET THE BUILDER", developerTitle: "Data thinking, built into a working product.",
    developerSubtitle: "DataSentry was designed and developed as an end-to-end data product, from profiling logic to the bilingual interface and cloud deployment.",
    developerName: "Chanhyung Kim", developerRole: "Data & Software Developer", education: "Education",
    educationValue: "Pennsylvania State University", disciplineValue: "Computational Data Science",
    contribution: "Project ownership", contributionValue: "Product design · Data analysis · Full-stack development · Deployment",
    projectStory: "Why I built it", projectStoryValue: "I wanted to turn data-quality checks that often remain in notebooks into a clear workflow that anyone can use before analysis.",
    stack: "Technology", githubProfile: "View GitHub profile", principles: "PRODUCT PRINCIPLES",
    privacyFirst: "Privacy first", privacyFirstDesc: "Analyze uploads in memory without retaining source files.",
    usefulResults: "Actionable results", usefulResultsDesc: "Prioritize issues and suggest a concrete next step.",
    bilingualProduct: "Bilingual experience", bilingualProductDesc: "Deliver the complete workflow naturally in English and Korean.",
    signalChecks: "5 quality checks", signalPrivacy: "No source-file storage", signalReport: "Instant quality report",
  },
  ko: {
    workspace: "작업공간", newScan: "새 검사", reports: "보고서", dataSources: "데이터 소스",
    localProcessing: "안전한 데이터 처리", noFileStorage: "원본 파일은 저장하지 않습니다", portfolioMvp: "기획·개발 김찬형",
    qualityReport: "품질 보고서", status: "DataSentry 상태", export: "내보내기", openNavigation: "메뉴 열기", closeNavigation: "메뉴 닫기", rows: "행",
    uploadKicker: "자동화 데이터 품질 관리", uploadTitle: "데이터 품질을 진단하고, 신뢰할 수 있는 분석을 시작하세요.",
    uploadSubtitle: "CSV와 Excel 파일의 결측값, 중복, 형식 오류, 이상치와 개인정보 위험을 한 번에 점검하고, 우선순위가 정리된 품질 보고서로 전환합니다.",
    analyzing: "데이터를 분석하고 있습니다", analyzingDetail: "구조와 품질 항목을 차례로 확인하는 중입니다...",
    dropFile: "CSV 또는 XLSX 파일을 여기에 놓아주세요", limits: "최대 10MB · 100,000행", chooseFile: "파일 불러오기",
    fileTypeError: "CSV 또는 XLSX 파일을 선택해 주세요.", fileSizeError: "파일 크기가 10MB 제한을 초과했습니다.",
    serviceError: "분석 서비스에 연결할 수 없습니다.", sampleError: "샘플 데이터셋을 불러올 수 없습니다.",
    responseError: "데이터셋을 분석할 수 없습니다.", privateTitle: "원본 파일은 저장하지 않습니다.",
    privateText: "업로드한 데이터는 메모리에서만 분석됩니다.", trySample: "샘플 데이터로 먼저 보기",
    checkMissing: "결측값", checkDuplicates: "중복 행", checkFormats: "혼합 형식",
    checkOutliers: "이상치", checkPrivacy: "개인정보", includedChecks: "포함된 검사 항목",
    qualityScore: "품질 점수", totalIssues: "전체 이슈", highPriority: "개 높은 우선순위",
    missingCells: "결측 셀", across: "전체", columnsLower: "개 컬럼", duplicateRows: "중복 행",
    ofRecords: "의 레코드", overview: "개요", issues: "이슈", columns: "컬럼", preview: "미리보기",
    qualityIndex: "품질 지표", datasetHealth: "데이터셋 상태", nextActions: "다음 조치",
    recommendedFixes: "권장 개선사항", top: "상위", priorityQueue: "우선순위 목록",
    issuesToReview: "검토할 이슈", viewAllIssues: "모든 이슈 보기", noMaterialIssues: "중요한 이슈가 발견되지 않았습니다.",
    completeness: "완전성", completenessDesc: "비결측 셀", uniqueness: "고유성",
    uniquenessDesc: "고유 레코드", validity: "유효성", validityDesc: "형식 일치도",
    consistency: "일관성", consistencyDesc: "스키마 안정성", ready: "사용 가능", review: "검토 필요", atRisk: "위험",
    detectedIssues: "탐지된 이슈", sortedIssues: "심각도와 영향받은 레코드 수 기준으로 정렬됩니다.",
    filterSeverity: "심각도 필터", all: "전체", high: "높음", medium: "보통", low: "낮음", affected: "영향받은 레코드",
    noSeverityIssues: "{severity} 심각도 이슈가 없습니다.", columnProfiles: "컬럼 프로필",
    columnProfilesDesc: "추론된 형식, 데이터 채움률, 고유값과 대표값을 확인합니다.", columnCount: "개 컬럼",
    column: "컬럼", type: "형식", missing: "결측", unique: "고유값", outliers: "이상치", sampleValues: "샘플 값",
    cells: "개 셀", dataPreview: "데이터 미리보기", firstRows: "파싱된 데이터의 첫 {count}개 행입니다.",
    previewNotStored: "보고서 기록에는 원본 행 미리보기를 저장하지 않습니다.",
    analysisHistory: "분석 기록", reportsSubtitle: "원본 행과 샘플 값을 제외한 최근 품질 결과입니다.",
    savedReports: "저장된 보고서", averageScore: "평균 점수", highPriorityIssues: "높은 우선순위 이슈",
    recentReports: "최근 보고서", reportsKept: "이 브라우저에 최대 12개의 보고서를 보관합니다.",
    dataset: "데이터셋", analyzed: "분석 일시", quality: "품질", schema: "스키마", actions: "작업", open: "열기",
    deleteReport: "{name} 보고서 삭제", noSavedReports: "저장된 보고서가 없습니다",
    noSavedReportsDesc: "CSV 또는 XLSX 검사를 실행해 첫 보고서를 만드세요.", startScan: "검사 시작",
    sourceInventory: "데이터 소스", sourcesSubtitle: "분석한 파일의 기본 정보만 표시하며 원본 데이터는 보관하지 않습니다.",
    uploadFile: "파일 업로드", firstWorksheet: "첫 번째 워크시트", localFileSources: "로컬 파일 소스",
    sourceListDesc: "파일명별 가장 최근 검사 정보를 표시합니다.", sources: "개 소스", localUpload: "로컬 업로드",
    format: "형식", lastScanned: "최근 검사", analyzedState: "분석 완료", noSources: "데이터 소스가 없습니다",
    noSourcesDesc: "CSV 또는 XLSX 파일을 분석하면 파일 정보가 여기에 표시됩니다.", language: "언어",
    developer: "개발자 소개", developerKicker: "만든 사람", developerTitle: "데이터를 읽고, 실제로 작동하는 제품까지 만듭니다.",
    developerSubtitle: "DataSentry의 분석 로직부터 한·영 인터페이스와 클라우드 배포까지 전 과정을 직접 설계하고 개발했습니다.",
    developerName: "김찬형", developerRole: "데이터·소프트웨어 개발자", education: "학력",
    educationValue: "Pennsylvania State University", disciplineValue: "Computational Data Science",
    contribution: "프로젝트 담당", contributionValue: "제품 기획 · 데이터 분석 · 풀스택 개발 · 배포",
    projectStory: "개발 배경", projectStoryValue: "노트북 안에 머물기 쉬운 데이터 품질 검사를 누구나 분석 전에 활용할 수 있는 명확한 업무 흐름으로 만들고 싶었습니다.",
    stack: "기술 스택", githubProfile: "GitHub 프로필 보기", principles: "제품 설계 원칙",
    privacyFirst: "개인정보 우선", privacyFirstDesc: "원본 파일을 보관하지 않고 메모리에서 분석합니다.",
    usefulResults: "실행 가능한 결과", usefulResultsDesc: "문제의 우선순위를 정하고 구체적인 다음 조치를 제안합니다.",
    bilingualProduct: "한·영 완전 지원", bilingualProductDesc: "분석의 전 과정을 한국어와 영어로 자연스럽게 제공합니다.",
    signalChecks: "5가지 품질 검사", signalPrivacy: "원본 파일 미저장", signalReport: "즉시 생성되는 품질 보고서",
  },
};

const LanguageContext = createContext({ language: "en" as Language, text: translations.en });

function useLanguage() {
  return useContext(LanguageContext);
}

const navItems = [
  { id: "scan" as const, label: "New scan", icon: ScanSearch },
  { id: "reports" as const, label: "Reports", icon: FileSearch },
  { id: "sources" as const, label: "Data sources", icon: Database },
  { id: "about" as const, label: "Developer", icon: GraduationCap },
];

const tabItems: Array<{ id: Tab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "issues", label: "Issues", icon: CircleAlert },
  { id: "columns", label: "Columns", icon: Columns3 },
  { id: "preview", label: "Preview", icon: Table2 },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function sentenceCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDate(value: string, language: Language) {
  return new Intl.DateTimeFormat(language === "ko" ? "ko-KR" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusLabel(status: string, text: Record<string, string>) {
  if (status === "Ready") return text.ready;
  if (status === "At risk") return text.atRisk;
  return text.review;
}

function severityLabel(severity: Severity, text: Record<string, string>) {
  return text[severity];
}

function typeLabel(type: string, language: Language) {
  if (language === "en") return type;
  return ({ numeric: "숫자", text: "텍스트", datetime: "날짜/시간", boolean: "참/거짓", empty: "비어 있음" } as Record<string, string>)[type] ?? type;
}

function categoryLabel(category: string, language: Language) {
  if (language === "en") return category;
  return ({ completeness: "완전성", uniqueness: "고유성", validity: "유효성", consistency: "일관성", privacy: "개인정보" } as Record<string, string>)[category] ?? category;
}

function issueTitle(issue: Issue, language: Language) {
  if (language === "en") return issue.title;
  if (issue.category === "privacy") return `${issue.column} 컬럼에 개인정보 가능성`;
  if (issue.title === "Duplicate rows detected") return "중복 행이 발견되었습니다";
  if (issue.title === "Unnamed columns detected") return "이름 없는 컬럼이 발견되었습니다";
  if (issue.title.startsWith("Missing values in")) return `${issue.column} 컬럼에 결측값 존재`;
  if (issue.title.endsWith("is mostly missing")) return `${issue.column} 컬럼의 대부분이 결측값`;
  if (issue.title.startsWith("Mixed formats in")) return `${issue.column} 컬럼의 형식이 일치하지 않음`;
  if (issue.title.startsWith("Potential outliers in")) return `${issue.column} 컬럼에 잠재적 이상치 존재`;
  if (issue.title.endsWith("has one value")) return `${issue.column} 컬럼의 값이 하나뿐임`;
  return issue.title;
}

function issueDescription(issue: Issue, language: Language) {
  if (language === "en") return issue.description;
  if (issue.category === "privacy") return `${issue.affected_count.toLocaleString("ko-KR")}개 값에서 개인정보 가능성이 감지되었습니다.`;
  if (issue.title === "Duplicate rows detected") return `${issue.affected_count.toLocaleString("ko-KR")}개 행이 완전히 중복됩니다.`;
  if (issue.title === "Unnamed columns detected") return "내보내기 과정에서 생성된 인덱스 컬럼일 수 있습니다.";
  if (issue.category === "completeness") return `${issue.affected_count.toLocaleString("ko-KR")}개 값이 비어 있습니다.`;
  if (issue.title.startsWith("Mixed formats in")) return `${issue.affected_count.toLocaleString("ko-KR")}개 값이 주된 데이터 형식과 일치하지 않습니다.`;
  if (issue.title.startsWith("Potential outliers in")) return `${issue.affected_count.toLocaleString("ko-KR")}개 값이 사분위 범위 기준을 벗어납니다.`;
  if (issue.title.endsWith("has one value")) return "모든 유효 레코드가 같은 값을 가져 분석적 가치가 낮을 수 있습니다.";
  return issue.description;
}

const koreanRecommendations: Record<string, string> = {
  "Confirm whether this field is required or remove it before downstream analysis.": "필수 필드인지 확인하고, 불필요하다면 후속 분석 전에 제거하세요.",
  "Define an imputation or exclusion rule and document it.": "결측값 대체 또는 제외 기준을 정의하고 문서화하세요.",
  "Verify that the source export did not collapse this field.": "원본 내보내기 과정에서 값이 하나로 고정되지 않았는지 확인하세요.",
  "Mask, hash, or remove this field before sharing the dataset.": "데이터 공유 전에 해당 필드를 마스킹, 해시 처리 또는 제거하세요.",
  "Review these records against domain limits before removing them.": "삭제하기 전에 업무 기준과 비교해 해당 레코드를 검토하세요.",
  "Confirm the record key, then deduplicate before calculating metrics.": "레코드 키를 확인한 뒤 지표 계산 전에 중복을 제거하세요.",
  "Remove export indexes or give each field a descriptive name.": "내보내기 인덱스를 제거하거나 각 필드에 명확한 이름을 지정하세요.",
  "No material issues were detected. Document the schema before production use.": "중요한 이슈가 발견되지 않았습니다. 운영에 사용하기 전에 스키마를 문서화하세요.",
};

function recommendationLabel(value: string, language: Language) {
  if (language === "en") return value;
  if (value.startsWith("Standardize this column as ")) {
    const type = value.replace("Standardize this column as ", "").replace(" before loading it downstream.", "");
    return `후속 적재 전에 컬럼 형식을 ${typeLabel(type, language)} 형식으로 통일하세요.`;
  }
  return koreanRecommendations[value] ?? value;
}

function sanitizeReport(report: Report): Report {
  return {
    ...report,
    preview: [],
    columns: report.columns.map((column) => ({
      ...column,
      sample_values: [],
      top_values: [],
    })),
  };
}

function ScoreRing({ score }: { score: number }) {
  const { text } = useLanguage();
  const degrees = Math.max(0, Math.min(100, score)) * 3.6;
  return (
    <div
      className="score-ring"
      style={{ background: `conic-gradient(var(--green) ${degrees}deg, var(--line) ${degrees}deg)` }}
      aria-label={`${text.qualityScore} ${score} / 100`}
    >
      <div className="score-ring-inner">
        <strong>{score}</strong>
        <span>/ 100</span>
      </div>
    </div>
  );
}

function SeverityBadge({ severity }: { severity: Severity }) {
  const { text } = useLanguage();
  return <span className={`severity severity-${severity}`}>{severityLabel(severity, text)}</span>;
}

function UploadView({
  loading,
  error,
  dragging,
  setDragging,
  onFile,
  onDemo,
}: {
  loading: boolean;
  error: string;
  dragging: boolean;
  setDragging: (value: boolean) => void;
  onFile: (file: File) => void;
  onDemo: () => void;
}) {
  const { text } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) onFile(file);
    event.target.value = "";
  }

  return (
    <div className="empty-workspace">
      <div className="workspace-heading">
        <p className="eyebrow">{text.uploadKicker}</p>
        <h1>{text.uploadTitle}</h1>
        <p>{text.uploadSubtitle}</p>
        <div className="workspace-signals" aria-label={text.includedChecks}>
          <span><BarChart3 size={17} /><strong>{text.signalChecks}</strong></span>
          <span><ShieldCheck size={17} /><strong>{text.signalPrivacy}</strong></span>
          <span><FileText size={17} /><strong>{text.signalReport}</strong></span>
        </div>
      </div>

      <div
        className={`upload-zone ${dragging ? "is-dragging" : ""}`}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={handleDrop}
      >
        <div className="upload-accent" aria-hidden="true"><span /><span /><span /></div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleInput}
          hidden
        />
        <div className="upload-icon" aria-hidden="true">
          {loading ? <LoaderCircle className="spin" size={28} /> : <Upload size={28} />}
        </div>
        <div>
          <h2>{loading ? text.analyzing : text.dropFile}</h2>
          <p>{loading ? text.analyzingDetail : text.limits}</p>
        </div>
        <button className="button button-primary" onClick={() => inputRef.current?.click()} disabled={loading}>
          <Plus size={17} /> {text.chooseFile}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="upload-footer">
        <div className="privacy-note">
          <ShieldCheck size={18} />
          <span><strong>{text.privateTitle}</strong> {text.privateText}</span>
        </div>
        <button className="text-button" onClick={onDemo} disabled={loading}>
          {text.trySample} <ArrowRight size={16} />
        </button>
      </div>

      <div className="check-strip" aria-label={text.includedChecks}>
        {[
          text.checkMissing,
          text.checkDuplicates,
          text.checkFormats,
          text.checkOutliers,
          text.checkPrivacy,
        ].map((label) => (
          <span key={label}><Check size={15} /> {label}</span>
        ))}
      </div>
    </div>
  );
}

function Overview({ report, onOpenIssues }: { report: Report; onOpenIssues: () => void }) {
  const { language, text } = useLanguage();
  const dimensionDescriptions: Record<string, string> = {
    completeness: text.completenessDesc,
    uniqueness: text.uniquenessDesc,
    validity: text.validityDesc,
    consistency: text.consistencyDesc,
  };
  const dimensionLabels: Record<string, string> = {
    completeness: text.completeness,
    uniqueness: text.uniqueness,
    validity: text.validity,
    consistency: text.consistency,
  };

  return (
    <div className="overview-grid">
      <section className="quality-panel">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">{text.qualityIndex}</p>
            <h2>{text.datasetHealth}</h2>
          </div>
          <span className={`status status-${report.quality.status.toLowerCase().replace(" ", "-")}`}>
            {statusLabel(report.quality.status, text)}
          </span>
        </div>
        <div className="score-content">
          <ScoreRing score={report.quality.overall} />
          <div className="dimension-list">
            {Object.entries(report.quality.dimensions).map(([name, value]) => (
              <div className="dimension" key={name}>
                <div className="dimension-copy">
                  <span>{dimensionLabels[name] ?? sentenceCase(name)}</span>
                  <small>{dimensionDescriptions[name]}</small>
                </div>
                <div className="bar"><span style={{ width: `${value}%` }} /></div>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="recommendation-panel">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">{text.nextActions}</p>
            <h2>{text.recommendedFixes}</h2>
          </div>
          <span className="count-label">{text.top} {Math.min(report.recommendations.length, 5)}</span>
        </div>
        <ol className="recommendation-list">
          {report.recommendations.map((item, index) => (
            <li key={`${item}-${index}`}>
              <span>{index + 1}</span>
              <p>{recommendationLabel(item, language)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="priority-panel">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">{text.priorityQueue}</p>
            <h2>{text.issuesToReview}</h2>
          </div>
          <button className="icon-button" onClick={onOpenIssues} title={text.viewAllIssues} aria-label={text.viewAllIssues}>
            <ArrowRight size={18} />
          </button>
        </div>
        {report.issues.length ? (
          <div className="compact-issues">
            {report.issues.slice(0, 4).map((issue, index) => (
              <button className="compact-issue" onClick={onOpenIssues} key={`${issue.title}-${index}`}>
                <SeverityBadge severity={issue.severity} />
                <div><strong>{issueTitle(issue, language)}</strong><span>{issueDescription(issue, language)}</span></div>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        ) : (
          <div className="clean-state"><ShieldCheck size={24} /><p>{text.noMaterialIssues}</p></div>
        )}
      </section>
    </div>
  );
}

function IssuesView({ report }: { report: Report }) {
  const { language, text } = useLanguage();
  const [severityFilter, setSeverityFilter] = useState<Severity | "all">("all");
  const filtered = report.issues.filter((issue) => severityFilter === "all" || issue.severity === severityFilter);

  return (
    <section className="data-section">
      <div className="section-title-row section-heading">
        <div><h2>{text.detectedIssues}</h2><p>{text.sortedIssues}</p></div>
        <div className="segmented-control" aria-label={text.filterSeverity}>
          {(["all", "high", "medium", "low"] as const).map((filter) => (
            <button className={severityFilter === filter ? "active" : ""} onClick={() => setSeverityFilter(filter)} key={filter}>
              {text[filter]}
            </button>
          ))}
        </div>
      </div>
      <div className="issue-list">
        {filtered.map((issue, index) => (
          <article className="issue-row" key={`${issue.title}-${index}`}>
            <div className={`issue-marker issue-marker-${issue.severity}`}>
              {issue.severity === "high" ? <AlertCircle size={19} /> : issue.severity === "medium" ? <CircleAlert size={19} /> : <Info size={19} />}
            </div>
            <div className="issue-main">
              <div className="issue-title-line">
                <SeverityBadge severity={issue.severity} />
                <span className="category-label">{categoryLabel(issue.category, language)}</span>
                {issue.column && <code>{issue.column}</code>}
              </div>
              <h3>{issueTitle(issue, language)}</h3>
              <p>{issueDescription(issue, language)}</p>
              <div className="fix-line"><ArrowRight size={15} /><span>{recommendationLabel(issue.recommendation, language)}</span></div>
            </div>
            <div className="affected"><strong>{issue.affected_count.toLocaleString(language === "ko" ? "ko-KR" : "en-US")}</strong><span>{text.affected}</span></div>
          </article>
        ))}
        {!filtered.length && <div className="clean-state"><Check size={22} /><p>{text.noSeverityIssues.replace("{severity}", text[severityFilter])}</p></div>}
      </div>
    </section>
  );
}

function ColumnsView({ report }: { report: Report }) {
  const { language, text } = useLanguage();
  return (
    <section className="data-section">
      <div className="section-title-row section-heading">
        <div><h2>{text.columnProfiles}</h2><p>{text.columnProfilesDesc}</p></div>
        <span className="count-label">{report.columns.length}{language === "ko" ? text.columnCount : ` ${text.columnCount}`}</span>
      </div>
      <div className="table-scroll">
        <table className="profile-table">
          <thead><tr><th>{text.column}</th><th>{text.type}</th><th>{text.missing}</th><th>{text.unique}</th><th>{text.outliers}</th><th>{text.sampleValues}</th></tr></thead>
          <tbody>
            {report.columns.map((column) => (
              <tr key={column.name}>
                <td><strong>{column.name}</strong><small>{column.source_type}</small></td>
                <td><span className="type-badge">{typeLabel(column.inferred_type, language)}</span></td>
                <td><strong>{(column.missing_rate * 100).toFixed(1)}%</strong><small>{column.missing_count.toLocaleString(language === "ko" ? "ko-KR" : "en-US")}{language === "ko" ? text.cells : ` ${text.cells}`}</small></td>
                <td><strong>{column.unique_count.toLocaleString()}</strong><small>{(column.unique_rate * 100).toFixed(1)}%</small></td>
                <td>{column.outlier_count.toLocaleString()}</td>
                <td><div className="samples">{column.sample_values.map((value, index) => <code key={index}>{String(value)}</code>)}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PreviewView({ report }: { report: Report }) {
  const { text } = useLanguage();
  const headers = report.columns.map((column) => column.name);
  return (
    <section className="data-section">
      <div className="section-title-row section-heading">
        <div><h2>{text.dataPreview}</h2><p>{text.firstRows.replace("{count}", String(report.preview.length))}</p></div>
        <span className="count-label">{report.file.sheet_name ?? report.file.encoding ?? report.file.format}</span>
      </div>
      {report.preview.length ? <div className="table-scroll">
        <table className="preview-table">
          <thead><tr><th>#</th>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
          <tbody>
            {report.preview.map((row, rowIndex) => (
              <tr key={rowIndex}><td>{rowIndex + 1}</td>{headers.map((header) => <td key={header}>{row[header] === null ? <span className="null-value">NULL</span> : String(row[header])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div> : <div className="history-notice"><ShieldCheck size={22} /><p>{text.previewNotStored}</p></div>}
    </section>
  );
}

function ReportsView({
  reports,
  onOpen,
  onDelete,
  onNew,
}: {
  reports: Report[];
  onOpen: (report: Report) => void;
  onDelete: (analyzedAt: string) => void;
  onNew: () => void;
}) {
  const { language, text } = useLanguage();
  const averageScore = reports.length
    ? Math.round(reports.reduce((total, item) => total + item.quality.overall, 0) / reports.length)
    : 0;
  const highIssues = reports.reduce((total, item) => total + item.summary.severity_counts.high, 0);

  return (
    <div className="library-workspace">
      <div className="library-header">
        <div><p className="eyebrow">{text.analysisHistory}</p><h1>{text.reports}</h1><p>{text.reportsSubtitle}</p></div>
        <button className="button button-primary" onClick={onNew}><Plus size={16} /> {text.newScan}</button>
      </div>
      <div className="library-metrics">
        <div><span>{text.savedReports}</span><strong>{reports.length}</strong></div>
        <div><span>{text.averageScore}</span><strong>{averageScore || "-"}</strong></div>
        <div><span>{text.highPriorityIssues}</span><strong>{highIssues}</strong></div>
      </div>
      <section className="library-section">
        <div className="section-title-row section-heading"><div><h2>{text.recentReports}</h2><p>{text.reportsKept}</p></div></div>
        {reports.length ? (
          <div className="table-scroll">
            <table className="history-table">
              <thead><tr><th>{text.dataset}</th><th>{text.analyzed}</th><th>{text.quality}</th><th>{text.issues}</th><th>{text.schema}</th><th>{text.actions}</th></tr></thead>
              <tbody>{reports.map((item) => (
                <tr key={item.file.analyzed_at}>
                  <td><div className="dataset-cell"><span><FileText size={17} /></span><div><strong>{item.file.name}</strong><small>{item.file.format}{item.file.sheet_name ? ` · ${item.file.sheet_name}` : ""}</small></div></div></td>
                  <td>{formatDate(item.file.analyzed_at, language)}</td>
                  <td><span className={`score-pill score-pill-${item.quality.status.toLowerCase().replace(" ", "-")}`} title={statusLabel(item.quality.status, text)}>{item.quality.overall}</span></td>
                  <td>{item.summary.issue_count}<small className="cell-subtext">{item.summary.severity_counts.high} {text.high}</small></td>
                  <td>{item.file.rows.toLocaleString()} × {item.file.columns}</td>
                  <td><div className="row-actions"><button className="small-button" onClick={() => onOpen(item)}>{text.open}</button><button className="icon-button" title={text.deleteReport.replace("{name}", item.file.name)} aria-label={text.deleteReport.replace("{name}", item.file.name)} onClick={() => onDelete(item.file.analyzed_at)}><Trash2 size={15} /></button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className="library-empty"><FileSearch size={28} /><h3>{text.noSavedReports}</h3><p>{text.noSavedReportsDesc}</p><button className="button button-secondary" onClick={onNew}>{text.startScan}</button></div>
        )}
      </section>
    </div>
  );
}

function SourcesView({ reports, onNew }: { reports: Report[]; onNew: () => void }) {
  const { language, text } = useLanguage();
  const sourceMap = new Map<string, Report>();
  reports.forEach((item) => {
    const existing = sourceMap.get(item.file.name);
    if (!existing || existing.file.analyzed_at < item.file.analyzed_at) sourceMap.set(item.file.name, item);
  });
  const sources = Array.from(sourceMap.values());

  return (
    <div className="library-workspace">
      <div className="library-header">
        <div><p className="eyebrow">{text.sourceInventory}</p><h1>{text.dataSources}</h1><p>{text.sourcesSubtitle}</p></div>
        <button className="button button-primary" onClick={onNew}><Upload size={16} /> {text.uploadFile}</button>
      </div>
      <div className="source-format-strip">
        <div><span className="format-icon format-csv"><FileText size={20} /></span><div><strong>CSV</strong><small>UTF-8 and CP949</small></div><Check size={17} /></div>
        <div><span className="format-icon format-xlsx"><FileSpreadsheet size={20} /></span><div><strong>XLSX</strong><small>{text.firstWorksheet}</small></div><Check size={17} /></div>
      </div>
      <section className="library-section">
        <div className="section-title-row section-heading"><div><h2>{text.localFileSources}</h2><p>{text.sourceListDesc}</p></div><span className="count-label">{sources.length}{language === "ko" ? text.sources : ` ${text.sources}`}</span></div>
        {sources.length ? (
          <div className="source-list">{sources.map((item) => (
            <article className="source-row" key={item.file.name}>
              <span className="source-icon"><HardDrive size={19} /></span>
              <div className="source-name"><strong>{item.file.name}</strong><small>{text.localUpload} · {formatBytes(item.file.size_bytes)}</small></div>
              <div><span>{text.format}</span><strong>{item.file.format}</strong></div>
              <div><span>{text.schema}</span><strong>{item.file.rows.toLocaleString(language === "ko" ? "ko-KR" : "en-US")} × {item.file.columns}</strong></div>
              <div><span>{text.lastScanned}</span><strong>{formatDate(item.file.analyzed_at, language)}</strong></div>
              <span className="source-state"><Check size={13} /> {text.analyzedState}</span>
            </article>
          ))}</div>
        ) : (
          <div className="library-empty"><Database size={28} /><h3>{text.noSources}</h3><p>{text.noSourcesDesc}</p><button className="button button-secondary" onClick={onNew}>{text.uploadFile}</button></div>
        )}
      </section>
    </div>
  );
}

function AboutView() {
  const { text } = useLanguage();
  const principles = [
    { icon: ShieldCheck, title: text.privacyFirst, description: text.privacyFirstDesc },
    { icon: Sparkles, title: text.usefulResults, description: text.usefulResultsDesc },
    { icon: Languages, title: text.bilingualProduct, description: text.bilingualProductDesc },
  ];

  return (
    <div className="about-workspace">
      <div className="about-hero">
        <div className="about-heading">
          <p className="eyebrow">{text.developerKicker}</p>
          <h1>{text.developerTitle}</h1>
          <p>{text.developerSubtitle}</p>
        </div>
        <a className="button button-dark" href="https://github.com/ChanKimm" target="_blank" rel="noreferrer">
          <Code2 size={17} /> {text.githubProfile} <ExternalLink size={14} />
        </a>
      </div>

      <div className="developer-grid">
        <section className="developer-profile">
          <div className="developer-identity">
            <span className="developer-avatar" aria-hidden="true">CK</span>
            <div><h2>{text.developerName}</h2><p>{text.developerRole}</p></div>
          </div>
          <dl className="developer-facts">
            <div><dt>{text.education}</dt><dd><strong>{text.educationValue}</strong><span>{text.disciplineValue}</span></dd></div>
            <div><dt>{text.contribution}</dt><dd><strong>{text.contributionValue}</strong></dd></div>
            <div><dt>{text.projectStory}</dt><dd><span>{text.projectStoryValue}</span></dd></div>
          </dl>
        </section>

        <section className="technology-panel">
          <p className="section-kicker">{text.stack}</p>
          <div className="technology-list">
            {["Next.js", "TypeScript", "FastAPI", "Python", "Pandas", "DuckDB", "Render", "Vercel"].map((item) => <span key={item}>{item}</span>)}
          </div>
          <div className="project-signature">
            <span><Code2 size={18} /></span>
            <div><strong>ChanKimm / Datasentry</strong><small>Open-source portfolio project</small></div>
            <a href="https://github.com/ChanKimm/Datasentry" target="_blank" rel="noreferrer" aria-label="DataSentry GitHub repository"><ExternalLink size={17} /></a>
          </div>
        </section>
      </div>

      <section className="principles-section">
        <p className="section-kicker">{text.principles}</p>
        <div className="principle-grid">
          {principles.map(({ icon: Icon, title, description }) => (
            <article key={title}><span><Icon size={20} /></span><div><h3>{title}</h3><p>{description}</p></div></article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DataWorkspace() {
  const languageReady = useRef(false);
  const [language, setLanguage] = useState<Language>("en");
  const [mode, setMode] = useState<WorkspaceMode>("scan");
  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<Report[]>([]);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem("datasentry:reports");
        if (saved) setHistory(JSON.parse(saved) as Report[]);
        const savedLanguage = window.localStorage.getItem("datasentry:language");
        if (savedLanguage === "en" || savedLanguage === "ko") setLanguage(savedLanguage);
        else if (window.navigator.language.toLowerCase().startsWith("ko")) setLanguage("ko");
      } catch {
        window.localStorage.removeItem("datasentry:reports");
      } finally {
        languageReady.current = true;
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!languageReady.current) return;
    document.documentElement.lang = language;
    window.localStorage.setItem("datasentry:language", language);
  }, [language]);

  const text = translations[language];

  function persistHistory(next: Report[]) {
    setHistory(next);
    window.localStorage.setItem("datasentry:reports", JSON.stringify(next));
  }

  function rememberReport(nextReport: Report) {
    const stored = sanitizeReport(nextReport);
    setHistory((current) => {
      const next = [stored, ...current.filter((item) => item.file.analyzed_at !== stored.file.analyzed_at)].slice(0, 12);
      window.localStorage.setItem("datasentry:reports", JSON.stringify(next));
      return next;
    });
  }

  async function parseResponse(response: Response) {
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail ?? text.responseError);
    const nextReport = data as Report;
    setReport(nextReport);
    rememberReport(nextReport);
    setMode("scan");
    setTab("overview");
  }

  async function analyzeFile(file: File) {
    setError("");
    if (!file.name.toLowerCase().match(/\.(csv|xlsx)$/)) {
      setError(text.fileTypeError);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError(text.fileSizeError);
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`${API_URL}/api/analyze`, { method: "POST", body: form });
      await parseResponse(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.serviceError);
    } finally {
      setLoading(false);
    }
  }

  async function loadDemo() {
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/demo`);
      await parseResponse(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.sampleError);
    } finally {
      setLoading(false);
    }
  }

  function downloadReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${report.file.name.replace(/\.(csv|xlsx)$/i, "")}-quality-report.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function reset() {
    setMode("scan");
    setReport(null);
    setError("");
    setTab("overview");
  }

  function openSavedReport(savedReport: Report) {
    setReport(savedReport);
    setTab("overview");
    setMode("scan");
  }

  function deleteReport(analyzedAt: string) {
    persistHistory(history.filter((item) => item.file.analyzed_at !== analyzedAt));
  }

  const breadcrumbLabel = mode === "reports" ? text.reports : mode === "sources" ? text.dataSources : mode === "about" ? text.developer : report ? text.qualityReport : text.newScan;
  const navLabel = (id: WorkspaceMode) => id === "scan" ? text.newScan : id === "reports" ? text.reports : id === "sources" ? text.dataSources : text.developer;
  const tabLabel = (id: Tab) => id === "overview" ? text.overview : id === "issues" ? text.issues : id === "columns" ? text.columns : text.preview;

  return (
    <LanguageContext.Provider value={{ language, text }}>
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand"><span className="brand-mark"><ShieldCheck size={20} /></span><span>DataSentry</span></div>
        <button className="close-menu" onClick={() => setMobileMenu(false)} aria-label={text.closeNavigation}><X size={20} /></button>
        <nav>
          <p>{text.workspace}</p>
          {navItems.map((item) => (
            <button
              className={mode === item.id ? "nav-active" : ""}
              key={item.label}
              onClick={() => { if (item.id === "scan") reset(); else setMode(item.id); setMobileMenu(false); }}
              title={navLabel(item.id)}
            >
              <item.icon size={18} /><span>{navLabel(item.id)}</span>{mode === item.id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-mode"><span /><div><strong>{text.localProcessing}</strong><small>{text.noFileStorage}</small></div></div>
          <button className="maker-link" onClick={() => { setMode("about"); setMobileMenu(false); }}>
            <span>CK</span><div><strong>{text.developerName}</strong><small>{text.portfolioMvp}</small></div><ChevronRight size={15} />
          </button>
        </div>
      </aside>

      {mobileMenu && <button className="menu-backdrop" aria-label={text.closeNavigation} onClick={() => setMobileMenu(false)} />}

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label={text.openNavigation}><Menu size={20} /></button>
          <div className="breadcrumb"><span>{text.workspace}</span><ChevronRight size={14} /><strong>{breadcrumbLabel}</strong></div>
          <div className="top-actions">
            <div className="language-switch" aria-label={text.language}>
              <Languages size={15} />
              <button className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")}>EN</button>
              <button className={language === "ko" ? "active" : ""} onClick={() => setLanguage("ko")}>한국어</button>
            </div>
            {mode === "scan" && report && <button className="button button-secondary" onClick={downloadReport}><Download size={16} /> {text.export}</button>}
            <button className="icon-button" title={text.status} aria-label={text.status}><ShieldCheck size={18} /></button>
          </div>
        </header>

        {mode === "reports" ? (
          <ReportsView reports={history} onOpen={openSavedReport} onDelete={deleteReport} onNew={reset} />
        ) : mode === "sources" ? (
          <SourcesView reports={history} onNew={reset} />
        ) : mode === "about" ? (
          <AboutView />
        ) : !report ? (
          <UploadView loading={loading} error={error} dragging={dragging} setDragging={setDragging} onFile={analyzeFile} onDemo={loadDemo} />
        ) : (
          <div className="report-workspace">
            <div className="report-header">
              <div className="file-identity">
                <span className="file-icon"><FileSpreadsheet size={23} /></span>
                <div><div className="title-row"><h1>{report.file.name}</h1><span className="csv-badge">{report.file.format}</span></div><p>{formatBytes(report.file.size_bytes)} · {report.file.rows.toLocaleString(language === "ko" ? "ko-KR" : "en-US")}{language === "ko" ? text.rows : ` ${text.rows}`} · {report.file.columns}{language === "ko" ? text.columnCount : ` ${text.columnCount}`}{report.file.sheet_name ? ` · ${report.file.sheet_name}` : ""}</p></div>
              </div>
              <button className="button button-secondary" onClick={reset}><RefreshCw size={16} /> {text.newScan}</button>
            </div>

            <div className="metric-grid">
              <div className="metric-card metric-score"><span><ShieldCheck size={17} /> {text.qualityScore}</span><strong>{report.quality.overall}<small>/100</small></strong></div>
              <div className="metric-card"><span><CircleAlert size={17} /> {text.totalIssues}</span><strong>{report.summary.issue_count}</strong><small>{report.summary.severity_counts.high}{language === "ko" ? text.highPriority : ` ${text.highPriority}`}</small></div>
              <div className="metric-card"><span><BarChart3 size={17} /> {text.missingCells}</span><strong>{report.summary.missing_cells.toLocaleString(language === "ko" ? "ko-KR" : "en-US")}</strong><small>{text.across} {report.file.columns}{language === "ko" ? text.columnsLower : ` ${text.columnsLower}`}</small></div>
              <div className="metric-card"><span><Table2 size={17} /> {text.duplicateRows}</span><strong>{report.summary.duplicate_rows.toLocaleString(language === "ko" ? "ko-KR" : "en-US")}</strong><small>{language === "ko" ? `전체 레코드의 ${((report.summary.duplicate_rows / report.file.rows) * 100).toFixed(1)}%` : `${((report.summary.duplicate_rows / report.file.rows) * 100).toFixed(1)}% ${text.ofRecords}`}</small></div>
            </div>

            <div className="tabs" role="tablist">
              {tabItems.map((item) => (
                <button role="tab" aria-selected={tab === item.id} className={tab === item.id ? "active" : ""} key={item.id} onClick={() => setTab(item.id)}>
                  <item.icon size={17} /> {tabLabel(item.id)}
                  {item.id === "issues" && report.summary.issue_count > 0 && <span>{report.summary.issue_count}</span>}
                </button>
              ))}
            </div>

            <div className="tab-content">
              {tab === "overview" && <Overview report={report} onOpenIssues={() => setTab("issues")} />}
              {tab === "issues" && <IssuesView report={report} />}
              {tab === "columns" && <ColumnsView report={report} />}
              {tab === "preview" && <PreviewView report={report} />}
            </div>
          </div>
        )}
      </main>
    </div>
    </LanguageContext.Provider>
  );
}
