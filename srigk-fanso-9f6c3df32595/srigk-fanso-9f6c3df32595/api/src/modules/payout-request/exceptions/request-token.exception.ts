import { HttpException } from '@nestjs/common';

export class InvalidRequestTokenException extends HttpException {
  constructor() {
    super('Requested value is greater than your balance, please check again', 422);
  }
}
