import { Body, Controller, HttpStatus, Post, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ValidationPipe } from 'src/pipes/validation.pipe';
import { AuthRequest } from './auth.request.dto';
import { ApiResponse, TApiResponse } from 'src/common/bases/api-response';
import { ILoginResponse } from './auth.interface';
import type { Request } from 'express';

@Controller('/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // @UseGuards(AuthGuard('local')) khong can nua

  @Post('/login')
  async login(
    @Body(new ValidationPipe()) authRequest: AuthRequest,
    @Req() request: Request,
    // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
  ): Promise<TApiResponse<ILoginResponse | unknown>> {
    try {
      const response = await this.authService.authenticate(
        authRequest,
        request,
      );

      return ApiResponse.ok(response, 'Đăng nhập thành công', HttpStatus.OK);
    } catch (error) {
      return ApiResponse.error(error, 'có lỗi xảy ra', HttpStatus.BAD_REQUEST);
    }
  }
}
