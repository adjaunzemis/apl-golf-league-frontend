import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

import { AuthService } from './auth/auth.service';
import { Bind } from 'primeng/bind';
import { Toast } from 'primeng/toast';
import { HeaderComponent } from './header/header.component';
import { RouterOutlet } from '@angular/router';
import { FooterComponent } from './footer/footer.component';
import { RulesDialogComponent } from './rules/rules-dialog.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bind, Toast, HeaderComponent, RouterOutlet, FooterComponent, RulesDialogComponent],
})
export class AppComponent implements OnInit {
  title = 'APL Golf League';

  private authService = inject(AuthService);

  /** `?rules=` on any page opens the rules dialog; its code loads the first time. */
  protected readonly rulesRequested = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.has('rules'))),
  );

  ngOnInit(): void {
    this.authService.autoLogin();
  }
}
