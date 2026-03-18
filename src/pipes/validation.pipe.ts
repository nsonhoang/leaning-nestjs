/* eslint-disable @typescript-eslint/no-unsafe-function-type */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  ArgumentMetadata,
  HttpException,
  HttpStatus,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { ApiResponse } from 'src/common/bases/api-response';

@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }
    const object = plainToInstance(metatype, value);
    const errors = await validate(object);
    // console.log('Validation errors:', errors);
    const formatErrors = this.formatErrors(errors);
    if (errors.length > 0) {
      const response = ApiResponse.error(
        formatErrors,
        'Failed',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
      throw new HttpException(response, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    return value;
  }
  private toValidate(metatype: Function): boolean {
    const types: Function[] = [String, Number, Boolean, Array, Object];
    return !types.includes(metatype);
  }
  private formatErrors(errors: ValidationError[]): Record<string, unknown> {
    const result = {};
    errors.forEach((error) => {
      result[error.property] = error.constraints;
    });
    return result;
  }
}
