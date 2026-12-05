import { emailList } from './email-list';

describe('emailList', () => {
  it('joins addresses with semicolons', () => {
    expect(emailList(['a@x.org', 'b@x.org'])).toBe('a@x.org;b@x.org');
  });

  it('skips missing and blank addresses', () => {
    expect(emailList(['a@x.org', null, undefined, '', '  ', 'b@x.org'])).toBe('a@x.org;b@x.org');
  });

  it('keeps the first of repeated addresses, ignoring case and surrounding spaces', () => {
    expect(emailList(['A@x.org', 'b@x.org', ' a@X.org ', 'b@x.org'])).toBe('A@x.org;b@x.org');
  });

  it('is empty when there are no addresses', () => {
    expect(emailList([])).toBe('');
  });
});
