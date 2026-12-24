import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { RulesDialogComponent } from './rules-dialog.component';
import { RulesSectionComponent } from './rules-section.component';
import { RULES_SECTIONS, rulesSection } from './rules';

describe('rules sections', () => {
  it('has unique ids', () => {
    const ids = RULES_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has text for every section', () => {
    for (const section of RULES_SECTIONS) {
      const fixture = TestBed.createComponent(RulesSectionComponent);
      fixture.componentRef.setInput('section', section.id);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent.trim().length, section.id).toBeGreaterThan(50);
    }
  });

  it('falls back to the first section for an unknown or empty link', () => {
    expect(rulesSection('league-wide-rules').title).toBe('League-Wide Rules');
    expect(rulesSection('nonsense')).toBe(RULES_SECTIONS[0]);
    expect(rulesSection('')).toBe(RULES_SECTIONS[0]);
  });
});

describe('RulesDialogComponent', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    router = TestBed.inject(Router);
  });

  async function open(url: string) {
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(RulesDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('opens to the section in the URL', async () => {
    await open('/?rules=bylaws-awards');
    const dialog = document.querySelector('[role="dialog"]');
    const labelId = dialog?.getAttribute('aria-labelledby') ?? '';
    expect(document.getElementById(labelId)?.textContent).toBe('Rules and bylaws');
    const article = document.querySelector('article');
    expect(article?.querySelector('h3')?.textContent?.trim()).toBe('Article VII - Awards');
    // The list shows the bylaws, with the open one marked
    const current = document.querySelector('nav [aria-current="location"]');
    expect(current?.textContent?.trim()).toBe('Article VII - Awards');
  });

  it('stays closed without ?rules', async () => {
    await open('/');
    expect(document.querySelector('article')).toBeNull();
  });

  it('takes rules off the URL when it closes', async () => {
    const fixture = await open('/?rules=overview&tab=info');
    const close = document.querySelector<HTMLButtonElement>('.p-dialog-close-button');
    close?.click();
    await fixture.whenStable();
    expect(router.url).toBe('/?tab=info');
  });
});
