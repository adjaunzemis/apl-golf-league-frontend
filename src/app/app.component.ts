import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';

import { AuthService } from './auth/auth.service';
import { Bind } from 'primeng/bind';
import { Toast } from 'primeng/toast';
import { HeaderComponent } from './header/header.component';
import { RouterOutlet } from '@angular/router';
import { FooterComponent } from './footer/footer.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bind, Toast, HeaderComponent, RouterOutlet, FooterComponent],
})
export class AppComponent implements OnInit {
  title = 'APL Golf League';

  private authService = inject(AuthService);

  ngOnInit(): void {
    this.authService.autoLogin();
  }
}
