import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';

import { StoreRequest } from './dto/store.request';
import { response } from 'express';
import { UserCatalogueService } from './user.catalogue.service';
import { BaseController } from 'src/common/bases/base.controller';
import { UpdateRequest } from './dto/update.request';
import { UserCatalogue } from 'generated/prisma/client';
import { UserCatalogueResponseDto } from './dto/user.catologue.response.dto';
import { common } from 'src/config/constant';
import { GuardType, JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { ValidationPipe } from 'src/pipes/validation.pipe';
import { ApiResponse, TApiResponse } from 'src/common/bases/api-response';
import { User } from 'generated/prisma/browser';
import { TResult } from 'src/common/bases/base.service';

const GUARD = common.admin;

@Controller('/v1/user-catalogues')
export class UserCatalogueController extends BaseController<
  UserCatalogue,
  UserCatalogueService,
  StoreRequest,
  UpdateRequest,
  UserCatalogueResponseDto
> {
  private readonly controllerLogger = new Logger(UserCatalogueController.name);

  constructor(private readonly userCatalogueService: UserCatalogueService) {
    super(userCatalogueService);
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async store(
    @Body(new ValidationPipe()) storeRequest: StoreRequest,
  ): Promise<TApiResponse<TResult<UserCatalogue, UserCatalogueResponseDto>>> {
    const response =
      await this.userCatalogueService.save<StoreRequest>(storeRequest);

    return ApiResponse.ok(response, 'Success', HttpStatus.CREATED);
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async update(
    @Body(new ValidationPipe()) updateRequest: UpdateRequest,
    @Param('id') id: string, // ⬅ nhận string
  ): Promise<TApiResponse<TResult<UserCatalogue, UserCatalogueResponseDto>>> {
    const numericId = Number(id);
    if (Number.isNaN(numericId)) {
      throw new BadRequestException('ID không hợp lệ');
    }

    const data: TResult<UserCatalogue, UserCatalogueResponseDto> =
      await this.userCatalogueService.save<UpdateRequest>(
        updateRequest,
        numericId,
      );

    return ApiResponse.ok(data, 'Success', HttpStatus.OK);
  }
}
