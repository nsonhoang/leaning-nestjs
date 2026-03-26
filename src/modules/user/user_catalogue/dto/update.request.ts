/* eslint-disable @typescript-eslint/no-unsafe-call */
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class UpdateRequest {
  @IsString({ message: 'Name phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Name không được để trống' })
  name!: string;
}
