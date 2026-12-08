import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-library-delete-dialog',
  templateUrl: './library-delete-dialog.html',
  styleUrl: './library-delete-dialog.scss',
})
export class LibraryDeleteDialog {
  readonly heading = input('');
  readonly name = input<string | null>(null);
  readonly blocked = input<string | null>(null);
  readonly deleting = input(false);
  readonly error = input<string | null>(null);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
