import { Controller, Logger } from '@nestjs/common';

import { StoreRequest } from './dto/store.request';
import { response } from 'express';
import { UserCatalogueService } from './user.catalogue.service';
import { BaseController } from 'src/common/bases/base.controller';
import { UpdateRequest } from './dto/update.request';
import { UserCatalogue } from 'generated/prisma/client';
import { UserCatalogueResponseDto } from './dto/user.catologue.response.dto';
import { common } from 'src/config/constant';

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

  // @UseGuards(AuthGuard('local')) khong can nua

  // @UseGuards(JwtAuthGuard)
  // @GuardType(GUARD)
  // @Post()
  // store(
  //   @Body(new ValidationPipe()) storeRequest: StoreRequest,
  //   @Req() request: Request,
  // ): Promise<TApiResponse<string>> {

  //   const  response=this.userCatalogueService.save<C>(storeRequest)

  //   return Promise.resolve(
  //     ApiResponse.ok(
  //       'Test....',
  //       'Lấy thông tin người dùng thành công',
  //       HttpStatus.OK,
  //     ),
  //   );
  // }
}
