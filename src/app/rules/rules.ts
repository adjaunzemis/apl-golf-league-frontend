/** The rules and bylaws, by section (#392). Their text is in `rules-section.component.html`. */
export type RulesGroup = 'rules' | 'bylaws';

export interface RulesSection {
  /** Also the `?rules=` value that links to it. */
  id: string;
  group: RulesGroup;
  title: string;
}

export const RULES_UPDATED = 'March 25, 2025';

export const PARTICIPATION_AGREEMENT = 'assets/apl_blank_participation_agreement.pdf';

export const RULES_GROUPS: { value: RulesGroup; label: string }[] = [
  { value: 'rules', label: 'Rules' },
  { value: 'bylaws', label: 'Bylaws' },
];

export const RULES_SECTIONS: RulesSection[] = [
  { id: 'overview', group: 'rules', title: 'Overview' },
  { id: 'rule-disputes', group: 'rules', title: 'Rule Disputes' },
  {
    id: 'league-approved-local-course-rules',
    group: 'rules',
    title: 'League-Approved Local Course Rules',
  },
  { id: 'league-wide-rules', group: 'rules', title: 'League-Wide Rules' },
  {
    id: 'bylaws-purpose-membership-organization-and-dues',
    group: 'bylaws',
    title: 'Article I - Purpose, Membership, Organization, and Dues',
  },
  { id: 'bylaws-officers-and-duties', group: 'bylaws', title: 'Article II - Officers and Duties' },
  {
    id: 'bylaws-election-of-officers',
    group: 'bylaws',
    title: 'Article III - Election of Officers',
  },
  {
    id: 'bylaws-committees-and-duties',
    group: 'bylaws',
    title: 'Article IV - Committees and Duties',
  },
  { id: 'bylaws-rules-of-play', group: 'bylaws', title: 'Article V - Rules of Play' },
  { id: 'bylaws-substitute-golfers', group: 'bylaws', title: 'Article VI - Substitute Golfers' },
  { id: 'bylaws-awards', group: 'bylaws', title: 'Article VII - Awards' },
  { id: 'bylaws-annual-meeting', group: 'bylaws', title: 'Article VIII - Annual Meeting' },
];

/** The section a `?rules=` value names, or the first one. */
export function rulesSection(id: string | null | undefined): RulesSection {
  return RULES_SECTIONS.find((section) => section.id === id) ?? RULES_SECTIONS[0];
}
