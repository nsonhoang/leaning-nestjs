import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiResponse } from 'src/common/bases/api-response';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status: HttpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string = 'NetWork Error';
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as { message?: string };
        message = responseObj.message || 'Network Error';
      }
      switch (status) {
        // case HttpStatus.BAD_REQUEST: //400
        // message=message ||"Dữ liệu không hợp lệ";
        //     break;
        case HttpStatus.UNAUTHORIZED: //401
          message = message || 'Không có quyền truy cập';
          break;
        default:
          message = message || 'Internal Server Error';
      }
    } else {
      message = 'Lỗi hệ thống';
    }

    const apiResponse = ApiResponse.message(message, '', status);
    response.status(status).json(apiResponse);
  }
}
