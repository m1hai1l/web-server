import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { PayService } from './pay.service';
import { PayDto } from './dto/pay.dto';
import { PayResult } from '../common/interface/result.pay.interface';


@Controller('pay')
export class PayController {
    constructor(private readonly payService: PayService) { }

    @Post()
    @HttpCode(HttpStatus.OK)
    async userPay(@Body() dto: PayDto): Promise<PayResult> {
        return await this.payService.userTransactionPay(dto)
    }

}
