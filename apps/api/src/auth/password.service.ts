import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  /** argon2id; the library generates a random salt per hash and embeds it in the string. */
  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  verify(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, password).catch(() => false);
  }

  /** Spend the same time as a real check, so an unknown email can't be told apart by response time. */
  async verifyDummy(password: string): Promise<void> {
    this.dummyHash ??= this.hash('stepzero-timing-dummy');
    await this.verify(await this.dummyHash, password);
  }
}
