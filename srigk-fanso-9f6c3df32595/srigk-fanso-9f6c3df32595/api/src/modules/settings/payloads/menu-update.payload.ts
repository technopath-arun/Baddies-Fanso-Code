import {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsBoolean,
  IsIn,
  IsNumber
} from 'class-validator';

import { MENU_SECTION } from '../constants';

export class MenuUpdatePayload {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  path: string;

  @IsString()
  @IsNotEmpty()
  @IsIn([MENU_SECTION.MAIN, MENU_SECTION.HEADER, MENU_SECTION.FOOTER])
  section: string;

  @IsBoolean()
  @IsNotEmpty()
  internal: boolean;

  //
  // @IsBoolean()
  // @IsNotEmpty()
  // public: boolean;

  //
  // @IsBoolean()
  // isPage: boolean;

  @IsString()
  @IsOptional()
  parentId: string;

  @IsString()
  @IsOptional()
  help: string;

  @IsNumber()
  @IsOptional()
  ordering: number;

  @IsBoolean()
  isNewTab: boolean;
}
