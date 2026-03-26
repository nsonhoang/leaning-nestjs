import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse, TApiResponse } from 'src/common/bases/api-response';
import { GuardType, JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { common } from 'src/config/constant';

import { ValidationPipe } from 'src/pipes/validation.pipe';

import { response } from 'express';
import { BaseServiceInterface, TResult } from './base.service';
import { UserCatalogue } from 'generated/prisma/client';

const GUARD = common.admin;

export class BaseController<
  T,
  S extends BaseServiceInterface<C, U, T, R>,
  C,
  U,
  R,
> {
  private readonly logger = new Logger(BaseController.name);
  constructor(private readonly service: S) {}

  // @UseGuards(AuthGuard('local')) khong can nua

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async store(
    @Body(new ValidationPipe()) storeRequest: C,
    @Req() request: Request,
  ): Promise<TApiResponse<TResult<T, R>>> {
    const response = await this.service.save<C>(storeRequest);

    return ApiResponse.ok(response, 'Success', HttpStatus.CREATED);
  }
}
