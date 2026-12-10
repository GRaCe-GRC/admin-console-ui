export function fileOf(name: string, type: string, size?: number): File {
  const file = new File(['%PDF-1.7'], name, { type });
  if (size !== undefined) {
    Object.defineProperty(file, 'size', { value: size });
  }
  return file;
}

export function chooseFile(input: HTMLInputElement, file: File): void {
  const files = { 0: file, length: 1, item: (index: number) => (index === 0 ? file : null) };
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change'));
}
