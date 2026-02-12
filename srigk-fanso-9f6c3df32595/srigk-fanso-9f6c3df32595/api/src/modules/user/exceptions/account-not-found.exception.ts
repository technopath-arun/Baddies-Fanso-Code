import { HttpException } from '@nestjs/common';

export class AccountNotFoundException extends HttpException {
  constructor() {
    super('Account not found', 400);
  }
}
