import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class ForgotPasswordRequest {
  @IsString({ message: 'Email phải là chuỗi kí tự' })
  @IsNotEmpty({ message: 'Email không được để trống' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email!: string;
}
