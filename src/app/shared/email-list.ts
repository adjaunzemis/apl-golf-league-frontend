/**
 * Joins email addresses into the `a@x;b@y` list a `mailto:` link takes, skipping blanks and
 * repeats (case-insensitive), so a golfer on two teams or an officer with two roles appears once.
 */
export function emailList(emails: Iterable<string | null | undefined>): string {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const email of emails) {
    const address = email?.trim();
    if (address && !seen.has(address.toLowerCase())) {
      seen.add(address.toLowerCase());
      list.push(address);
    }
  }
  return list.join(';');
}
