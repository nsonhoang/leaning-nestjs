import {
  IsNotEmpty,
  IsString,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'MatchesPassword', async: false })
export class MatchesPassword implements ValidatorConstraintInterface {
  validate(
    confirmPassword: any,
    validationArguments?: ValidationArguments,
  ): Promise<boolean> | boolean {
    const obj = validationArguments?.object as { newPassword: string };
    return obj.newPassword === confirmPassword;
  }
  defaultMessage(validationArguments?: ValidationArguments): string {
    console.log(validationArguments);
    return 'Xác nhận mật khẩu không khớp';
  }
}
export class ResetPasswordRequest {
  @IsString({ message: 'Token phải là một chuỗi' })
  @IsNotEmpty({ message: 'Token không được để trống' })
  token!: string;

  @IsString({ message: 'Mật khẩu mới phải là một chuỗi' })
  @IsNotEmpty({ message: 'Mật khẩu mới không được để trống' })
  newPassword!: string;

  @IsString({ message: 'Xác nhận mật khẩu phải là một chuỗi' })
  @IsNotEmpty({ message: 'Xác nhận mật khẩu không được để trống' })
  @Validate(MatchesPassword, { message: 'Xác nhận mật khẩu không khớp' })
  confirmPassword!: string;
}
