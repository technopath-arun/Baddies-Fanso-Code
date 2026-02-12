import {
  IsString,
  IsNotEmpty,
  IsNumber,
  Min
} from 'class-validator';

export class SetDurationPayload {
  @IsString()
  @IsNotEmpty()
  streamId: string;

  @IsNumber()
  @Min(1)
  @IsNotEmpty()
  duration: number;
}
