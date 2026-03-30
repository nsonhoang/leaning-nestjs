/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdatePatchRequest {
  @IsOptional()
  @IsString({ message: 'Name phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Name không được để trống' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'Canonical phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Canonical không được để trống' })
  canonical?: string;

  @IsNumber({}, { message: 'Publish phải là một số' })
  @IsIn([1, 2], { message: 'Publish phải là 1 hoặc 2' })
  @IsNotEmpty({ message: 'Publish không được để trống' })
  @IsOptional()
  publish?: number;
}
