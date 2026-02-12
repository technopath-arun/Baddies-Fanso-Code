import {
  IsString,
  IsOptional,
  Validate,
  IsEmail,
  IsNotEmpty,
  IsIn,
  IsNumber,
  Min,
  IsBoolean,
  IsISO31661Alpha2,
  ValidateIf,
  IsMongoId
} from 'class-validator';
import { Username } from 'src/modules/user/validators/username.validator';

import { IsValidDateString, transformToDate } from 'src/modules/utils/decorators';
import { Transform } from 'class-transformer';
import { PERFORMER_STATUSES } from '../constants';

export class PerformerRegisterPayload {
  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  firstName: string;

  @IsString()
  @IsOptional()
  lastName: string;

  @IsString()
  @IsOptional()
  @Validate(Username)
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  phone: string;

  @IsString()
  @IsOptional()
  phoneCode: string; // international code prefix

  @IsString()
  @IsNotEmpty()
  gender: string;

  @IsString()
  @IsOptional()
  @IsISO31661Alpha2()
  country: string;

  @IsString()
  @IsOptional()
  city: string;

  @IsString()
  @IsOptional()
  state: string;

  @IsString()
  @IsOptional()
  zipcode: string;

  @IsString()
  @IsOptional()
  address: string;

  @IsString({ each: true })
  @IsOptional()
  languages: string[];

  @IsOptional()
  @IsString({ each: true })
  categoryIds: string[];

  @IsString()
  @IsOptional()
  height: string;

  @IsString()
  @IsOptional()
  weight: string;

  @IsString()
  @IsOptional()
  hair: string;

  @IsString()
  @IsOptional()
  pubicHair: string;

  @IsString()
  @IsOptional()
  butt: string;

  @IsString()
  @IsOptional()
  ethnicity: string;

  @IsString()
  @IsOptional()
  bio: string;

  @IsString()
  @IsOptional()
  eyes: string;

  @IsString()
  @IsOptional()
  sexualOrientation: string;

  @IsBoolean()
  @IsOptional()
  isFreeSubscription: boolean;

  @IsNumber()
  @Min(1)
  @IsOptional()
  monthlyPrice: number;

  @IsNumber()
  @Min(1)
  @IsOptional()
  yearlyPrice: number;

  @IsNumber()
  @Min(1)
  @IsOptional()
  publicChatPrice: number;

  @IsOptional()
  @IsValidDateString()
  @ValidateIf((o) => !!o.dateOfBirth)
  @Transform(transformToDate)
  dateOfBirth: Date;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.avatarId)
  avatarId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.idVerificationId)
  idVerificationId: string;

  @IsString()
  @IsOptional()
  @IsMongoId()
  @ValidateIf((o) => !!o.documentVerificationId)
  documentVerificationId: string;
}

export class PerformerCreatePayload extends PerformerRegisterPayload {
  @IsString()
  @IsIn([PERFORMER_STATUSES.ACTIVE, PERFORMER_STATUSES.INACTIVE, PERFORMER_STATUSES.PENDING])
  @IsOptional()
  status = PERFORMER_STATUSES.ACTIVE;

  @IsBoolean()
  @IsOptional()
  verifiedEmail: boolean;

  @IsBoolean()
  @IsOptional()
  verifiedAccount: boolean;

  @IsBoolean()
  @IsOptional()
  verifiedDocument: boolean;

  @IsBoolean()
  @IsOptional()
  isFeatured: boolean;

  @IsBoolean()
  @IsOptional()
  isFeaturedPerformer: boolean;

  @IsNumber()
  @IsOptional()
  commissionPercentage: number;

  @IsNumber()
  @IsOptional()
  balance: number;
}
