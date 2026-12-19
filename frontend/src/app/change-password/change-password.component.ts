import { Component, OnDestroy, signal, ChangeDetectionStrategy, inject } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { TimedPasswordVisibility } from '../core/timed-password-visibility';

function matchingPasswords(control: AbstractControl): ValidationErrors | null {
  const newPassword: unknown = control.get('newPassword')?.value;
  const confirmation: unknown = control.get('newPasswordConfirmation')?.value;
  return newPassword === confirmation ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule],
  templateUrl: './change-password.component.html',
  // Kept Eager by the v22 migration (.claude/rules/frontend.md); OnPush would change rendering.
  // eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './change-password.component.scss',
})
export class ChangePasswordComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly currentPasswordVisibility = new TimedPasswordVisibility();
  private readonly newPasswordVisibility = new TimedPasswordVisibility();
  private readonly newPasswordConfirmationVisibility = new TimedPasswordVisibility();

  readonly submitting = signal(false);
  readonly error = signal('');
  readonly showCurrentPassword = this.currentPasswordVisibility.visible;
  readonly showNewPassword = this.newPasswordVisibility.visible;
  readonly showNewPasswordConfirmation = this.newPasswordConfirmationVisibility.visible;

  readonly form = new FormGroup(
    {
      currentPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      newPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(10), Validators.maxLength(64)],
      }),
      newPasswordConfirmation: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: matchingPasswords },
  );

  toggleCurrentPasswordVisibility(): void {
    this.currentPasswordVisibility.toggle();
  }

  toggleNewPasswordVisibility(): void {
    this.newPasswordVisibility.toggle();
  }

  toggleNewPasswordConfirmationVisibility(): void {
    this.newPasswordConfirmationVisibility.toggle();
  }

  ngOnDestroy(): void {
    this.currentPasswordVisibility.destroy();
    this.newPasswordVisibility.destroy();
    this.newPasswordConfirmationVisibility.destroy();
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.submitting.set(true);
    const { currentPassword, newPassword, newPasswordConfirmation } = this.form.getRawValue();

    this.auth
      .changePassword(currentPassword, newPassword, newPasswordConfirmation)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () =>
          void this.router.navigate(['/login'], {
            queryParams: { passwordChanged: 'true' },
            replaceUrl: true,
          }),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }
}
