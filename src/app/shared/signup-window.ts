/** A flight or tournament's sign-up window, as the API sends it. */
export interface SignupWindow {
  signup_start_date: Date;
  signup_stop_date: Date;
}

/** Whether golfers can sign up at `now`: from the start date to the stop date, both included. */
export function isSignupOpen(event: SignupWindow, now: Date): boolean {
  return now >= event.signup_start_date && now <= event.signup_stop_date;
}
