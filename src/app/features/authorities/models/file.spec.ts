import { HttpErrorResponse } from '@angular/common/http';
import { fileOf } from '../../../../testing/file-input';
import { DashboardFile } from '../../../core/dashboard/dashboard';
import { MAX_UPLOAD_BYTES, awaitsContent, contentUrl, formatBytes, statusLabel, statusTone, uploadErrorMessage, uploadProblem } from './file';

describe('file model', () => {
  const file: DashboardFile = {
    id: '5e4d3c2b-0000-4000-8000-000000000001',
    title: 'DORA (EUR-Lex)',
    sourceUrl: null,
    versionLabel: null,
    publicationDate: null,
    ingestionStatus: 'AWAITING_CONTENT',
    contentType: null,
    sizeBytes: null,
    originalFileName: null,
    storedAt: null,
    createdAt: '2026-10-03T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    requirements: [],
  };

  it('labels and tones every ingestion status', () => {
    expect(statusLabel('AWAITING_CONTENT')).toBe('Awaiting content');
    expect(statusLabel('STORED')).toBe('Stored');
    expect(statusLabel('INGESTED')).toBe('Ingested');
    expect(statusLabel('UNKNOWN')).toBe('Unknown');
    expect(statusTone('AWAITING_CONTENT')).toBe('warn');
    expect(statusTone('STORED')).toBe('info');
    expect(statusTone('INGESTED')).toBe('ok');
    expect(statusTone('UNKNOWN')).toBe('off');
  });

  it('treats a status it does not know as unknown', () => {
    const later = 'PARSED' as DashboardFile['ingestionStatus'];

    expect(statusLabel(later)).toBe('Unknown');
    expect(statusTone(later)).toBe('off');
  });

  it('accepts an upload only while the file awaits content', () => {
    expect(awaitsContent(file)).toBe(true);
    expect(awaitsContent({ ...file, ingestionStatus: 'STORED' })).toBe(false);
    expect(awaitsContent({ ...file, ingestionStatus: 'UNKNOWN' })).toBe(false);
  });

  it('builds the download address of the original', () => {
    expect(contentUrl(file)).toBe('/api/dashboard/files/5e4d3c2b-0000-4000-8000-000000000001/content');
    expect(contentUrl({ ...file, id: 'a b' })).toBe('/api/dashboard/files/a%20b/content');
  });

  it('formats sizes for people', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1023)).toBe('1023 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(250 * 1024)).toBe('250 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(MAX_UPLOAD_BYTES)).toBe('50 MB');
    expect(formatBytes(3 * 1024 * 1024 * 1024)).toBe('3.0 GB');
    expect(formatBytes(4096 * 1024 * 1024 * 1024)).toBe('4096 GB');
  });

  it('accepts a PDF up to 50 MB, also when the browser reports no type', () => {
    expect(uploadProblem(fileOf('dora.pdf', 'application/pdf'))).toBeNull();
    expect(uploadProblem(fileOf('DORA.PDF', ''))).toBeNull();
    expect(uploadProblem(fileOf('dora.pdf', 'application/pdf', MAX_UPLOAD_BYTES))).toBeNull();
  });

  it('rejects a file that is not a PDF', () => {
    expect(uploadProblem(fileOf('dora.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).toBe(
      'Choose a PDF file (.pdf).',
    );
    expect(uploadProblem(fileOf('dora.pdf', 'text/plain'))).toBe('Choose a PDF file (.pdf).');
    expect(uploadProblem(fileOf('dora', 'application/pdf'))).toBe('Choose a PDF file (.pdf).');
  });

  it('rejects an empty file and one over 50 MB', () => {
    expect(uploadProblem(fileOf('dora.pdf', 'application/pdf', 0))).toBe('The file is empty. Choose another PDF.');
    expect(uploadProblem(fileOf('dora.pdf', 'application/pdf', MAX_UPLOAD_BYTES + 1))).toBe('The file is larger than 50 MB. Choose a smaller PDF.');
    expect(uploadProblem(fileOf('dora.pdf', 'application/pdf', 60 * 1024 * 1024))).toBe('The file is larger than 50 MB. Choose a smaller PDF.');
  });

  describe('upload errors', () => {
    function message(status: number, error: unknown = null): string {
      return uploadErrorMessage(new HttpErrorResponse({ status, error }));
    }

    it('shows the field error, the detail or a fallback for 400', () => {
      expect(message(400, { errors: { file: 'must not be null' } })).toBe('must not be null');
      expect(message(400, { detail: 'The file is empty.' })).toBe('The file is empty.');
      expect(message(400)).toBe('The file could not be uploaded. Choose another PDF.');
    });

    it('explains a file that no longer exists', () => {
      expect(message(404, { detail: 'File x not found' })).toBe('This file no longer exists. The page has been refreshed.');
    });

    it('shows the conflict detail for a file that already has other content', () => {
      const detail = 'File x already has content. Create a new file for a new version.';
      expect(message(409, { detail })).toBe(detail);
      expect(message(409)).toBe('This file already has other content. Create a new file for a new version.');
    });

    it('explains a file that is too large, also when a proxy answers with HTML', () => {
      expect(message(413, { detail: 'The file is larger than 50 MB.' })).toBe('The file is larger than 50 MB.');
      expect(message(413, '<html><body>413 Request Entity Too Large</body></html>')).toBe('The file is larger than 50 MB.');
    });

    it('explains a file that is not a PDF', () => {
      expect(message(415, { detail: 'Only PDF files are accepted.' })).toBe('Only PDF files are accepted.');
      expect(message(415)).toBe('Only PDF files are accepted.');
    });

    it('asks to try again for other failures', () => {
      expect(message(502, { detail: 'Bad gateway' })).toBe('The file could not be uploaded. Try again later.');
      expect(message(0)).toBe('The file could not be uploaded. Try again later.');
    });
  });
});
