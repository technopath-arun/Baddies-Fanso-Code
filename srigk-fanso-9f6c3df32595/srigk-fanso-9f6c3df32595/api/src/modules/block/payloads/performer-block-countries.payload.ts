import {
  IsArray, IsISO31661Alpha2, IsNotEmpty
} from 'class-validator';

export class PerformerBlockCountriesPayload {
  @IsArray()
  @IsNotEmpty()
  @IsISO31661Alpha2({ each: true })
  countryCodes: string[];
}
