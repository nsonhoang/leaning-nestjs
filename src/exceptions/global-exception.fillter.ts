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
    let error: unknown = null;
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as Record<string, unknown>;
        if (typeof responseObj.message === 'string') {
          message = responseObj.message || 'Network Error';
        } else {
          message = 'Lỗi Hệ Thống';
        }
        if (responseObj.errors) {
          error = responseObj.errors;
        }
        if (
          responseObj.status !== undefined &&
          responseObj.code !== undefined
        ) {
          response.status(status).json(exceptionResponse);
          return;
        }
      }
      switch (status) {
        // case HttpStatus.BAD_REQUEST: //400
        // message=message ||"Dữ liệu không hợp lệ";
        //     break;
        case HttpStatus.UNAUTHORIZED: //401
          message = message || 'Không có quyền truy cập';
          break;
        case HttpStatus.FORBIDDEN: //403
          message = message || 'Bạn không có quyền thực hiện hành động này';
          break;
        case HttpStatus.NOT_FOUND: //404
          message = message || 'Không tìm thấy tài nguyên';
          break;
        case HttpStatus.BAD_REQUEST: //400
          message = message || 'Dữ liệu không hợp lệ';
          break;
        case HttpStatus.UNPROCESSABLE_ENTITY: //422
          message = message || 'Dữ liệu không hợp lệ';
          break;
        case HttpStatus.INTERNAL_SERVER_ERROR: //500
          message = message || 'Lỗi Hệ Thống';
          break;
        default:
          break;
      }
    } else {
      message = 'Lỗi hệ thống';
    }

    const apiResponse = error
      ? ApiResponse.error(error, message, status)
      : ApiResponse.message(message, status);

    response.status(status).json(apiResponse);
  }
}
