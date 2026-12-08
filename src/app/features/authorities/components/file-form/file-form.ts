import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateFileRequest } from '../../models/file';

type FileField = 'title' | 'versionLabel' | 'publicationDate' | 'sourceUrl';

@Component({
  selector: 'app-file-form',
  imports: [ReactiveFormsModule],
  templateUrl: './file-form.html',
  styleUrl: './file-form.scss',
})
export class FileForm {
  readonly frameworkName = input('');
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<Omit<CreateFileRequest, 'frameworkId'>>();
  readonly cancelled = output<void>();

  private readonly titleInput = viewChild.required<ElementRef<HTMLInputElement>>('titleInput');

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    versionLabel: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    publicationDate: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)] }),
    sourceUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\s*https?:\/\/\S+\s*$/)] }),
  });

  constructor() {
    effect(() => {
      for (const [field, message] of Object.entries(this.serverErrors() ?? {})) {
        const control = this.form.get(field);
        control?.setErrors({ server: message });
        control?.markAsTouched();
      }
    });
  }

  reset(): void {
    this.form.reset();
  }

  focus(): void {
    this.titleInput().nativeElement.focus();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { title, versionLabel, publicationDate, sourceUrl } = this.form.getRawValue();
    this.create.emit({
      title: title.trim(),
      versionLabel: versionLabel.trim() || null,
      publicationDate: publicationDate || null,
      sourceUrl: sourceUrl.trim() || null,
    });
  }

  protected fieldError(field: FileField): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['server']) {
      return control.errors['server'];
    }
    if (control.errors['required']) {
      return "Enter the file's title.";
    }
    if (control.errors['maxlength']) {
      return 'Use at most 255 characters.';
    }
    if (control.errors['pattern']) {
      return field === 'sourceUrl' ? 'Enter a web address that starts with http:// or https://.' : 'Enter a date.';
    }
    return null;
  }
}
