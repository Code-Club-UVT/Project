/** The account rules identity enforces, checked here too so a typo is caught before the request. */
export const PASSWORD_MIN_LENGTH = 10;
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 50;

export const isValidUsername = (value: string) =>
  value.length >= USERNAME_MIN_LENGTH &&
  value.length <= USERNAME_MAX_LENGTH &&
  /^[A-Za-z0-9_.-]+$/.test(value);

export const isValidPassword = (value: string) => value.length >= PASSWORD_MIN_LENGTH;

export const isPlausibleEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);
