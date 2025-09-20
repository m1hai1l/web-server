import { Module } from '@nestjs/common';
import { PayService } from './pay.service';
import { PayRepository } from './pay.repository';
import { PayController } from './pay.controller';
import { DatabaseModule } from '../database/database.module';

@Module({
    imports: [DatabaseModule],
    controllers: [PayController],
    providers: [PayService, PayRepository],
})
export class PayModule { }
