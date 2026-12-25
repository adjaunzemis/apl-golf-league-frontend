import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DynamicDialogRef } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { SelectModule } from 'primeng/select';
import { formDialogActions, formDialogBody } from '../../shared/form-dialog/form-dialog';

@Component({
  templateUrl: './golfer-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, SelectModule],
})
export class GolferCreateComponent {
  protected readonly formDialogBody = formDialogBody;
  protected readonly formDialogActions = formDialogActions;

  newGolferFormGroup = new FormGroup({
    nameControl: new FormControl('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(25),
      Validators.pattern(/^[a-zA-Z0-9\s\-']+$/),
    ]),
    affiliationControl: new FormControl(GolferAffiliation.APL_EMPLOYEE, Validators.required),
    emailControl: new FormControl('', [Validators.required, Validators.email]),
    phoneControl: new FormControl(''),
  });

  affiliationOptions = [
    GolferAffiliation.APL_EMPLOYEE,
    GolferAffiliation.APL_RETIREE,
    GolferAffiliation.APL_FAMILY,
    GolferAffiliation.NON_APL_EMPLOYEE,
  ];

  public dialogRef: DynamicDialogRef<GolferCreateComponent> = inject(DynamicDialogRef);

  onSubmit(): void {
    if (!this.newGolferFormGroup.valid) {
      return;
    }
    let golferName: string = this.newGolferFormGroup.value.nameControl as string;
    golferName = golferName
      .split(' ')
      .map((namePart) => namePart.charAt(0).toUpperCase() + namePart.slice(1))
      .join(' ')
      .trim();

    const golferData: Golfer = {
      id: -1, // TODO: relax required 'id' value
      name: golferName,
      affiliation: this.newGolferFormGroup.value.affiliationControl as GolferAffiliation,
      email: (this.newGolferFormGroup.value.emailControl as string).trim(),
      phone: (this.newGolferFormGroup.value.phoneControl as string).trim(),
    };

    this.dialogRef.close(golferData);
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}
