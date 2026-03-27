/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  ValidatorConstraint,
} from 'class-validator';
import { IsUnique } from 'validator/is-unique.validator';

@ValidatorConstraint({ name: 'IsCanonicalUniqueConstraint', async: false })
export class StoreRequest {
  @IsString({ message: 'Tên nhóm thành viên phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Tên nhóm thành viên không được để trống' })
  name!: string;

  @IsString({ message: 'Canonical phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Canonical không được để trống' })
  @IsUnique('userCatalogue', 'canonical')
  canonical!: string;
}
