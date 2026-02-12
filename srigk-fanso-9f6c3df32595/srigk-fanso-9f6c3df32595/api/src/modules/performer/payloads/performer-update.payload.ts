import {
  IsString,
  IsOptional,
  Validate,
  IsEmail,
  IsIn,
  IsArray,
  Min,
  IsNumber,
  IsBoolean,
  IsDateString,
  IsISO31661Alpha2
} from 'class-validator';
import { Username } from 'src/modules/user/validators/username.validator';
import { GENDERS } from 'src/modules/user/constants';
import { PERFORMER_STATUSES } from '../constants';

export class SelfUpdatePayload {
  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @Validate(Username)
  @IsOptional()
  username: string;

  @IsEmail()
  @IsOptional()
  email: string;

  @IsString()
  @IsOptional()
  firstName: string;

  @IsString()
  @IsOptional()
  lastName: string;

  @IsString()
  @IsOptional()
  password: string;

  @IsString()
  @IsIn([PERFORMER_STATUSES.ACTIVE, PERFORMER_STATUSES.INACTIVE])
  @IsOptional()
  status = PERFORMER_STATUSES.ACTIVE;

  @IsString()
  @IsOptional()
  phone: string;

  @IsString()
  @IsOptional()
  phoneCode: string; // international code prefix

  @IsString()
  @IsOptional()
  avatarId: string;

  @IsString()
  @IsOptional()
  avatarPath: string;

  @IsString()
  @IsOptional()
  coverId: string;

  @IsString()
  @IsOptional()
  coverPath: string;

  @IsBoolean()
  @IsOptional()
  verifiedEmail: boolean;

  @IsBoolean()
  @IsOptional()
  verifiedAccount: boolean;

  @IsBoolean()
  @IsOptional()
  isFeatured: boolean;

  @IsBoolean()
  @IsOptional()
  isFeaturedPerformer: boolean;

  @IsBoolean()
  @IsOptional()
  verifiedDocument: boolean;

  @IsString()
  @IsOptional()
  @IsIn(GENDERS)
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

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  languages: string[];

  @IsString()
  @IsOptional()
  studioId: string;

  @IsString({ each: true })
  @IsOptional()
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
  bodyType: string;

  @IsString()
  @IsOptional()
  sexualOrientation: string;

  @IsBoolean()
  @IsOptional()
  isFreeSubscription: boolean;

  @IsNumber()
  @Min(1)
  @IsOptional()
  durationFreeSubscriptionDays: number;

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

  @IsNumber()
  @Min(1)
  @IsOptional()
  privateChatPrice: number;

  @IsOptional()
  activateWelcomeVideos: boolean;

  @IsString()
  @IsOptional()
  idVerificationId: string;

  @IsString()
  @IsOptional()
  documentVerificationId: string;

  @IsDateString()
  @IsOptional()
  dateOfBirth: string;

  @IsBoolean()
  @IsOptional()
  activateWelcomeVideo: boolean;
}

export class PerformerUpdatePayload extends SelfUpdatePayload {
  @IsString()
  @IsOptional()
  status: string;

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
