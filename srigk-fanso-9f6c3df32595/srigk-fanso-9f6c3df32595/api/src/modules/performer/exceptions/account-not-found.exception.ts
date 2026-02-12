import { HttpException } from '@nestjs/common';

export class AccountNotFoundException extends HttpException {
  constructor() {
    super('Account is not found', 404);
  }
}
