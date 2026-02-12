import {
  IsString, IsOptional, ValidateIf, IsNotEmpty, IsArray,
  IsMongoId,
  IsBoolean,
  IsNumber,
  IsIn
} from 'class-validator';
import { MESSAGE_TYPE, TO_SOURCE } from '../constants';

export class MessageCreatePayload {
  @IsString()
  @IsOptional()
  type: string;

  @ValidateIf((o) => o.type === MESSAGE_TYPE.TEXT)
  @IsNotEmpty()
  @IsString()
    text: string;

  @IsBoolean()
  @IsOptional()
    isSale: boolean;

  @IsNumber()
  @IsOptional()
    price: number;

  @IsArray()
  @IsOptional()
    fileIds: string[];
}

export class CreateMessageToSourcePayload {
  @IsNotEmpty()
  @IsString()
    text: string;

  @IsString()
  @IsIn([
    TO_SOURCE.ALL_SUBSCRIBERS,
    TO_SOURCE.ALL_USERS,
    TO_SOURCE.SELECTED_SUBSCRIBERS,
    TO_SOURCE.SELECTED_USERS
  ])
  @IsNotEmpty()
    toSource: string;

  @IsArray()
  @IsOptional()
    sourceIds: string[];

  @IsBoolean()
  @IsOptional()
    isSale: boolean;

  @IsNumber()
  @IsOptional()
    price: number;

  @IsString()
  @IsOptional()
    type: string;

  @IsArray()
  @IsOptional()
    fileIds: string[];
}
