import { TokenAccess } from '../constants/config';

export class JwtFactory {
  readonly aud: string;
  readonly sub: string;
  iat?: number;
  readonly iss: string;
  exp?: number;
  readonly key: string;
  readonly access: TokenAccess;
  /**
   *
   * @param issuer — Software organization who issues the token.
   * @param audience — Intended user of the token.
   * @param subject — Basically identity of the intended recipient of the token.
   * @param validity — Expiration time after which the token will be invalid in milliseconds.
   */
  constructor(
    issuer: string,
    audience: string,
    subject: string,
    key: string,
    validity?: number,
    access: TokenAccess = TokenAccess.LOGIN,
  ) {
    this.iss = issuer;
    this.aud = audience;
    this.sub = subject;
    this.iat = Math.floor(Date.now() / 1000);
    this.exp = validity ? this.iat + validity / 1000 : undefined;
    this.key = key;
    this.access = access;
    if (!this.exp) {
      delete this.exp;
      delete this.iat;
    }
  }
}
