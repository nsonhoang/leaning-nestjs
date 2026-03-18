import { HttpStatus } from '@nestjs/common';
import { ApiResponseKey } from 'src/enums/api-response-key.enum';

interface ApiResponseData<T, E = unknown> {
  [ApiResponseKey.STATUS]: boolean;
  [ApiResponseKey.CODE]: HttpStatus;
  [ApiResponseKey.MESSAGE]?: string;
  [ApiResponseKey.DATA]?: T;
  [ApiResponseKey.TIMESTAMP]: string;
  [ApiResponseKey.ERROR]?: E;
}
export type TApiResponse<T, E = unknown> = ApiResponseData<T, E>;

export class ApiResponse {
  private static getTimestamp(): string {
    return new Date().toISOString();
  }

  static ok<T>(
    data: T,
    message: string = '',
    httpStatus: HttpStatus = HttpStatus.OK,
  ): ApiResponseData<T> {
    return {
      [ApiResponseKey.STATUS]: true,
      [ApiResponseKey.CODE]: httpStatus,
      [ApiResponseKey.MESSAGE]: message,
      [ApiResponseKey.DATA]: data,
      [ApiResponseKey.TIMESTAMP]: this.getTimestamp(),
    };
  }
  static error<E>(
    error: E,
    message: string = '',
    httpStatus: HttpStatus = HttpStatus.INTERNAL_SERVER_ERROR,
  ): ApiResponseData<E> {
    return {
      [ApiResponseKey.STATUS]: false,
      [ApiResponseKey.CODE]: httpStatus,
      [ApiResponseKey.MESSAGE]: message,
      [ApiResponseKey.ERROR]: error,
      [ApiResponseKey.TIMESTAMP]: this.getTimestamp(),
    };
  }
  static message(
    message: string = '',
    // p0: string ,
    httpStatus: HttpStatus = HttpStatus.INTERNAL_SERVER_ERROR,
  ): ApiResponseData<string, unknown> {
    return {
      [ApiResponseKey.STATUS]:
        httpStatus === HttpStatus.OK || httpStatus === HttpStatus.CREATED,
      [ApiResponseKey.CODE]: httpStatus,
      [ApiResponseKey.MESSAGE]: message,
      [ApiResponseKey.TIMESTAMP]: this.getTimestamp(),
    };
  }
}
