/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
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
  canonical!: string;

  @IsNumber({}, { message: 'Publish phải là một số' })
  @IsIn([1, 2], { message: 'Publish phải là 1 hoặc 2' })
  @IsNotEmpty({ message: 'Publish không được để trống' })
  publish!: number;
}
