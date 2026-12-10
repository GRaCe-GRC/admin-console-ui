import { HttpErrorResponse } from '@angular/common/http';
import { DashboardFile, DashboardRequirement, IngestionStatus } from '../../../core/dashboard/dashboard';
import { detailOf, problemDetailOf } from '../../../core/http/problem-detail';

export interface CreateFileRequest {
  frameworkId: string;
  title: string;
  versionLabel: string | null;
  publicationDate: string | null;
  sourceUrl: string | null;
}

export interface UpdateFileRequest {
  title: string;
  sourceUrl: string | null;
  versionLabel: string | null;
  publicationDate: string | null;
}

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export type StatusTone = 'warn' | 'info' | 'ok' | 'off';

const STATUS_TONES: Record<IngestionStatus, StatusTone> = {
  AWAITING_CONTENT: 'warn',
  STORED: 'info',
  INGESTED: 'ok',
  UNKNOWN: 'off',
};

const STATUS_LABELS: Record<IngestionStatus, string> = {
  AWAITING_CONTENT: 'Awaiting content',
  STORED: 'Stored',
  INGESTED: 'Ingested',
  UNKNOWN: 'Unknown',
};

export function requirementCount(file: DashboardFile): number {
  const count = (requirements: DashboardRequirement[]): number =>
    requirements.reduce((total, requirement) => total + 1 + count(requirement.children), 0);
  return count(file.requirements);
}

export function statusLabel(status: IngestionStatus): string {
  return STATUS_LABELS[status] ?? STATUS_LABELS.UNKNOWN;
}

export function statusTone(status: IngestionStatus): StatusTone {
  return STATUS_TONES[status] ?? STATUS_TONES.UNKNOWN;
}

export function awaitsContent(file: DashboardFile): boolean {
  return file.ingestionStatus === 'AWAITING_CONTENT';
}

export function contentUrl(file: DashboardFile): string {
  return `/api/dashboard/files/${encodeURIComponent(file.id)}/content`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  for (; value >= 1024 && unit < units.length - 1; unit++) {
    value /= 1024;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

export function uploadProblem(file: File): string | null {
  const named = file.name.toLowerCase().endsWith('.pdf');
  if (!named || (file.type !== '' && file.type !== 'application/pdf')) {
    return 'Choose a PDF file (.pdf).';
  }
  if (file.size === 0) {
    return 'The file is empty. Choose another PDF.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'The file is larger than 50 MB. Choose a smaller PDF.';
  }
  return null;
}

export function uploadErrorMessage(error: HttpErrorResponse): string {
  switch (error.status) {
    case 400:
      return problemDetailOf(error).errors?.['file'] ?? detailOf(error) ?? 'The file could not be uploaded. Choose another PDF.';
    case 404:
      return 'This file no longer exists. The page has been refreshed.';
    case 409:
      return detailOf(error) ?? 'This file already has other content. Create a new file for a new version.';
    case 413:
      return detailOf(error) ?? 'The file is larger than 50 MB.';
    case 415:
      return detailOf(error) ?? 'Only PDF files are accepted.';
    default:
      return 'The file could not be uploaded. Try again later.';
  }
}
