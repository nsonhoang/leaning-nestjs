import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { ValidationPipe } from 'src/pipes/validation.pipe';
import { AuthRequest } from './dto/auth.request.dto';
import * as apiResponse from 'src/common/bases/api-response';
import { ILoginResponse } from './auth.interface';
import type { Request, Response } from 'express';

import { UserWithoutPassword } from '../user/user/user.interface';
import { UserService } from '../user/user/user.service';
import { common } from 'src/config/constant';
import { GuardType, JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { ForgotPasswordRequest } from './dto/forgot-password.request.dto';
import { ResetPasswordRequest } from './dto/reset-password.request.dto';
import { User } from 'generated/prisma/browser';
import { UserResponseDto } from '../user/user/dto/user.response.dto';

const GUARD = common.admin;

@Controller('/v1/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
  ) {}

  // @UseGuards(AuthGuard('local')) khong can nua

  @Post('/login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ValidationPipe()) authRequest: AuthRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
  ): Promise<apiResponse.TApiResponse<ILoginResponse | unknown>> {
    const dataResponse = await this.authService.authenticate(
      authRequest,
      request,
      GUARD,
      response,
    );

    return apiResponse.ApiResponse.ok(
      dataResponse,
      'Đăng nhập thành công',
      HttpStatus.OK,
    );
  }

  @Get('/me')
  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  async me(
    @Req() request: Request,
  ): Promise<apiResponse.TApiResponse<UserResponseDto>> {
    // JwtStrategy.validate phải return { userId: payload.sub }
    const auth = request.user as { userId: number | string };

    // lấy thông tin user theo id
    const user = await this.userService.show(auth.userId);

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    return apiResponse.ApiResponse.ok(
      user as UserResponseDto,
      'Lấy thông tin người dùng thành công',
      HttpStatus.OK,
    );
  }

  @Post('/refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
  ): Promise<apiResponse.TApiResponse<ILoginResponse>> {
    // console.log('refresh token request body', authRequest);
    const res = await this.authService.refreshToken(request, GUARD, response);
    return apiResponse.ApiResponse.ok(
      res,
      'Đăng nhập thành công',
      HttpStatus.OK,
    );
  }
  @Post('/logout')
  @HttpCode(HttpStatus.OK)
  @GuardType(GUARD)
  @UseGuards(JwtAuthGuard)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<apiResponse.TApiResponse<unknown>> {
    await this.authService.logout(request, GUARD, response);
    return apiResponse.ApiResponse.ok(
      null,
      'Đăng xuất thành công',
      HttpStatus.OK,
    );
  }

  @Post('/forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ValidationPipe()) forgotPasswordRequest: ForgotPasswordRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<apiResponse.TApiResponse<unknown>> {
    const res = await this.authService.forgotPassword(
      forgotPasswordRequest,
      request,
      response,
    );
    return apiResponse.ApiResponse.ok(
      res.message,
      'Email đặt lại mật khẩu đã được gửi đến hệ thống',
      HttpStatus.OK,
    );
  }
  @Get('/verify-reset-token/:token')
  @HttpCode(HttpStatus.OK)
  async verifyResetToken(
    @Param('token') token: string,
  ): Promise<apiResponse.TApiResponse<string>> {
    const res = await this.authService.verifyResetToken(token);
    return apiResponse.ApiResponse.ok(
      res.message,
      'Xác thực token đặt lại mật khẩu thành công',
      HttpStatus.OK,
    );
  }
  @Post('/reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ValidationPipe()) resetPasswordRequest: ResetPasswordRequest,
  ): Promise<apiResponse.TApiResponse<unknown>> {
    const res = await this.authService.resetPassword(
      resetPasswordRequest.token,
      resetPasswordRequest.newPassword,
    );
    return apiResponse.ApiResponse.ok(
      res.message,
      'Đặt lại mật khẩu thành công',
      HttpStatus.OK,
    );
  }
}
