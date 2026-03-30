/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateRequest {
  @IsString({ message: 'Name phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Name không được để trống' })
  name!: string;

  @IsString({ message: 'Canonical phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Canonical không được để trống' })
  canonical!: string;

  @IsNumber({}, { message: 'Publish phải là một số' })
  @IsIn([1, 2], { message: 'Publish phải là 1 hoặc 2' })
  @IsNotEmpty({ message: 'Publish không được để trống' })
  publish!: number;
}
