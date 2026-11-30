import { Component, OnInit, inject, ChangeDetectionStrategy, computed } from '@angular/core';

import { environment } from 'src/environments/environment';
import { APIService } from 'src/app/api/api.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent implements OnInit {
  private apiService = inject(APIService);

  websiteVersion: string = environment.version;
  readonly apiVersion = computed(() => this.apiService.info()?.version ?? '--');

  ngOnInit(): void {
    this.apiService.getInfo();
  }
}
