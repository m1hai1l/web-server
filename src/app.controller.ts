import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AppService } from './app.service';
import { PayDto } from './dto/pay.dto';

@Controller('pay')
export class AppController {
    constructor(private readonly appService: AppService) { }

    @Post()
    @HttpCode(HttpStatus.OK)
    async UserPay(@Body() dto: PayDto): Promise<{ id: number; balance: number }> {
        return await this.appService.UserTransactionPay(dto)
    }

}
