import { DynamicDialogConfig } from 'primeng/dynamicdialog';

/**
 * The one style for the site's form dialogs (#408): register golfer, pay league dues and pay
 * tournament entry fees. A titled, modal dialog about 36rem wide that fills the screen on a
 * phone, where its content puts the buttons at the bottom (see `formDialogBody`).
 *
 * ```ts
 * this.dialogService.open(GolferCreateComponent, formDialogConfig('Register golfer'));
 * ```
 */
export function formDialogConfig<T>(header: string, width = '36rem'): DynamicDialogConfig<T> {
  return {
    header,
    modal: true,
    closable: true,
    closeOnEscape: true,
    draggable: false,
    resizable: false,
    focusOnShow: true,
    width,
    breakpoints: { '640px': '100vw' },
    styleClass: 'max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none',
  };
}

/**
 * Classes for a form dialog's content: a column that fills the dialog on a phone, so the
 * actions (`formDialogActions`) sit at the bottom of the screen.
 */
export const formDialogBody = 'flex min-h-full flex-col gap-4';

/** Classes for a form dialog's buttons: right-aligned, and at the bottom on a phone. */
export const formDialogActions =
  'mt-auto flex justify-end gap-2 border-t border-surface pt-4 max-sm:sticky max-sm:bottom-0 max-sm:bg-surface-0 max-sm:pb-1 max-sm:dark:bg-surface-900';
